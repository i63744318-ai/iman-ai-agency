'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const config = require('./src/env');
const db = require('./src/db');
const { scoreLead } = require('./src/ai');
const { sendLeadToTelegram } = require('./src/telegram');
const sec = require('./src/security');

const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_BODY = 32 * 1024; // 32 KB

const leadLimiter = sec.createRateLimiter({ windowMs: 10 * 60 * 1000, max: config.limits.leadRate });
const loginLimiter = sec.createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let tooLarge = false;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY) { tooLarge = true; chunks.length = 0; return; } // drain, discard
      if (!tooLarge) chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) return reject(Object.assign(new Error('too large'), { status: 413 }));
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(Object.assign(new Error('invalid json'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, urlPath) {
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR)) { // path traversal guard
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('یافت نشد'); }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=86400',
    });
    res.end(data);
  });
}

// ---------- Lead validation ----------
const SERVICES = ['website', 'automation', 'training'];
function validateLead(body) {
  const errors = {};
  const name = sec.cleanText(body.name, 80);
  const phone = sec.cleanText(body.phone, 20).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[\s()-]/g, '');
  const email = sec.cleanText(body.email, 120).toLowerCase();
  const service = String(body.service || '');
  const description = sec.cleanText(body.description, 2000);

  if (name.length < 2) errors.name = 'نام را کامل وارد کنید.';
  if (!/^\+?\d{10,15}$/.test(phone)) errors.phone = 'شماره موبایل معتبر نیست.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'ایمیل معتبر نیست.';
  if (!SERVICES.includes(service)) errors.service = 'نوع خدمت را انتخاب کنید.';
  if (description.length < 10) errors.description = 'توضیح پروژه را کمی کامل‌تر بنویسید (حداقل ۱۰ حرف).';

  return { errors, lead: { name, phone, email, service, description } };
}

async function handleCreateLead(req, res) {
  const ip = sec.clientIp(req);
  if (!leadLimiter(ip)) {
    return sendJson(res, 429, { ok: false, error: 'تعداد درخواست‌ها زیاد است؛ چند دقیقه دیگر دوباره تلاش کنید.' });
  }
  if (db.countByIpLastDay(ip) >= config.limits.leadDaily) {
    return sendJson(res, 429, { ok: false, error: 'سقف روزانه ثبت درخواست برای این آی‌پی پر شده است.' });
  }

  const body = await readJsonBody(req);

  // Honeypot: bots fill the hidden "website" field; pretend success, store nothing.
  if (body.website) return sendJson(res, 200, { ok: true });

  const { errors, lead } = validateLead(body);
  if (Object.keys(errors).length) return sendJson(res, 422, { ok: false, errors });

  // AI scoring — gracefully null if provider unset/down.
  const ai = await scoreLead(lead);
  const full = { ...lead, score: ai?.score ?? null, aiSummary: ai?.summary ?? null, ip };
  const id = db.createLead(full);

  // Telegram — awaited (with its own 10s timeout) so a serverless instance
  // is not frozen/killed before the notification is sent; never fails the lead.
  await sendLeadToTelegram(full, id).catch(() => {});

  return sendJson(res, 201, { ok: true, id });
}

// ---------- Admin ----------
function requireAdmin(req, res) {
  const token = sec.parseCookies(req).session;
  if (!sec.isValidSession(token)) {
    sendJson(res, 401, { ok: false, error: 'ابتدا وارد پنل شوید.' });
    return false;
  }
  return true;
}

async function handleLogin(req, res) {
  const ip = sec.clientIp(req);
  if (!loginLimiter(ip)) {
    return sendJson(res, 429, { ok: false, error: 'تلاش‌های ورود زیاد است؛ ۱۵ دقیقه صبر کنید.' });
  }
  const body = await readJsonBody(req);
  if (!sec.checkAdminPassword(body.password)) {
    return sendJson(res, 401, { ok: false, error: 'رمز عبور اشتباه است.' });
  }
  const token = sec.createSession();
  res.setHeader('Set-Cookie', sec.sessionCookie(token));
  return sendJson(res, 200, { ok: true });
}

async function handler(req, res) {
  sec.securityHeaders(res);
  sec.cors(req, res);
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;

  try {
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

    if (p === '/api/leads' && req.method === 'POST') return await handleCreateLead(req, res);
    if (p === '/api/health') return sendJson(res, 200, { ok: true });

    if (p === '/api/admin/login' && req.method === 'POST') return await handleLogin(req, res);
    if (p === '/api/admin/logout' && req.method === 'POST') {
      sec.destroySession(sec.parseCookies(req).session);
      res.setHeader('Set-Cookie', 'session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');
      return sendJson(res, 200, { ok: true });
    }
    if (p === '/api/admin/leads' && req.method === 'GET') {
      if (!requireAdmin(req, res)) return;
      return sendJson(res, 200, { ok: true, leads: db.listLeads(200) });
    }
    const leadMatch = p.match(/^\/api\/admin\/leads\/(\d+)$/);
    if (leadMatch && req.method === 'GET') {
      if (!requireAdmin(req, res)) return;
      const lead = db.getLead(Number(leadMatch[1]));
      if (!lead) return sendJson(res, 404, { ok: false, error: 'لید یافت نشد.' });
      return sendJson(res, 200, { ok: true, lead });
    }
    if (leadMatch && req.method === 'PATCH') {
      if (!requireAdmin(req, res)) return;
      const body = await readJsonBody(req);
      if (!['new', 'contacted', 'customer'].includes(body.status)) {
        return sendJson(res, 422, { ok: false, error: 'وضعیت نامعتبر است.' });
      }
      const changed = db.updateStatus(Number(leadMatch[1]), body.status);
      if (!changed) return sendJson(res, 404, { ok: false, error: 'لید یافت نشد.' });
      return sendJson(res, 200, { ok: true });
    }
    if (p.startsWith('/api/')) return sendJson(res, 404, { ok: false, error: 'یافت نشد.' });

    if (p === '/admin') return serveStatic(req, res, '/admin.html');
    if (req.method === 'GET') return serveStatic(req, res, p);

    res.writeHead(405); res.end('Method Not Allowed');
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) console.error('[server]', err);
    if (!res.headersSent) sendJson(res, status, { ok: false, error: status === 413 ? 'حجم درخواست زیاد است.' : 'خطایی رخ داد.' });
  }
}

// Vercel serverless entry (api/index.js) imports this handler;
// locally / on a VPS, running `node server.js` starts the HTTP server.
module.exports = handler;

if (require.main === module) {
  http.createServer(handler).listen(config.port, () => {
    console.log(`IMAN AI Agency → http://localhost:${config.port}`);
    console.log(`Admin panel   → http://localhost:${config.port}/admin`);
    if (!config.ai.apiKey) console.log('[warn] AI_API_KEY not set — leads saved without score.');
    if (!config.telegram.botToken) console.log('[warn] Telegram not configured — notifications skipped.');
    if (!config.admin.password && !config.admin.passwordHash) console.log('[warn] ADMIN_PASSWORD not set — admin login disabled.');
  });
}
