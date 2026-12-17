'use strict';
const L = require('./_lib');
const parse = e => { try { return JSON.parse(e.body || '{}'); } catch { return null; } };

const handle = async (event) => {
  const path = (event.path || '').replace(/^\/\.netlify\/functions\/api/, '').replace(/^\/api/, '') || '/';
  const method = event.httpMethod;
  const ip = L.clientIp(event);

  // POST /api/leads
  if (path === '/leads' && method === 'POST') {
    if (!L.rateOk('lead:' + ip, Number(process.env.LEAD_RATE_LIMIT || 5), 10 * 60 * 1000))
      return L.json(429, { ok: false, error: 'درخواست‌های زیادی ارسال شده؛ کمی بعد دوباره تلاش کنید.' });
    if ((event.body || '').length > 32768) return L.json(413, { ok: false, error: 'حجم درخواست زیاد است.' });
    const body = parse(event);
    if (!body) return L.json(400, { ok: false, error: 'درخواست نامعتبر است.' });
    if (body.website) return L.json(201, { ok: true }); // honeypot: silently drop bots
    const { errors, lead } = L.validateLead(body);
    if (Object.keys(errors).length) return L.json(422, { ok: false, errors });
    const ai = await L.scoreLead(lead);
    const row = { ...lead, score: ai ? ai.score : null, ai_summary: ai ? ai.summary : null, status: 'new' };
    let stored = false, id = null;
    if (L.sbReady()) {
      try { const saved = await L.insertLead(row); stored = !!saved; id = saved && saved.id; }
      catch (e) { console.error('[supabase insert]', e.message); }
    }
    const notified = await L.sendTelegram(row, id);
    if (!stored && !notified) return L.json(502, { ok: false, error: 'ثبت درخواست ناموفق بود؛ کمی بعد دوباره تلاش کن.' });
    return L.json(201, { ok: true, stored, notified, score: row.score });
  }

  // POST /api/admin/login
  if (path === '/admin/login' && method === 'POST') {
    if (!L.rateOk('login:' + ip, 5, 15 * 60 * 1000))
      return L.json(429, { ok: false, error: 'تلاش‌های زیادی انجام شده؛ ۱۵ دقیقه بعد دوباره تلاش کنید.' });
    const body = parse(event) || {};
    if (!L.passwordOk(body.password || ''))
      return L.json(401, { ok: false, error: 'رمز اشتباه است.' });
    const sess = L.makeSession();
    if (!sess) return L.json(503, { ok: false, error: 'تنظیمات ورود کامل نیست.' });
    return L.json(200, { ok: true }, { 'Set-Cookie': `iman_admin=${encodeURIComponent(sess)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${12 * 3600}` });
  }

  // POST /api/admin/logout
  if (path === '/admin/logout' && method === 'POST')
    return L.json(200, { ok: true }, { 'Set-Cookie': 'iman_admin=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0' });

  // Admin-only below
  if (path.startsWith('/admin/')) {
    if (!L.sessionOk(event)) return L.json(401, { ok: false, error: 'ابتدا وارد شوید.' });
    if (path === '/admin/leads' && method === 'GET') {
      if (!L.sbReady()) return L.json(200, { ok: true, leads: [], note: 'Supabase تنظیم نشده؛ لیدها فقط به تلگرام ارسال می‌شوند.' });
      try { return L.json(200, { ok: true, leads: await L.listLeads() }); }
      catch (e) { console.error('[supabase list]', e.message); return L.json(502, { ok: false, error: 'خواندن لیدها از دیتابیس ناموفق بود.' }); }
    }
    const m = path.match(/^\/admin\/leads\/([^/]+)$/);
    if (m && method === 'PATCH') {
      const body = parse(event) || {};
      if (!['new', 'contacted', 'customer'].includes(body.status))
        return L.json(422, { ok: false, error: 'وضعیت نامعتبر است.' });
      if (!L.sbReady()) return L.json(503, { ok: false, error: 'Supabase تنظیم نشده است.' });
      try {
        const updated = await L.updateLeadStatus(decodeURIComponent(m[1]), body.status);
        if (!updated) return L.json(404, { ok: false, error: 'لید پیدا نشد.' });
        return L.json(200, { ok: true, lead: updated });
      } catch (e) { console.error('[supabase update]', e.message); return L.json(502, { ok: false, error: 'ذخیره وضعیت ناموفق بود.' }); }
    }
  }

  if (path === '/health') return L.json(200, { ok: true, supabase: L.sbReady() });
  return L.json(404, { ok: false, error: 'پیدا نشد.' });
};

exports.handler = async (event) => { try { return await handle(event); } catch (e) { console.error('[api]', e && e.message); return L.json(500, { ok: false, error: 'خطای سرور؛ کمی بعد دوباره تلاش کن.' }); } };
