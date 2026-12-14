'use strict';
const crypto = require('crypto');
const config = require('./env');

/** Helmet-style security headers on every response. */
function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; '));
  if (config.isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

/** CORS: same-origin by default; only the configured origin is allowed. */
function cors(req, res) {
  const origin = req.headers.origin;
  if (config.allowedOrigin && origin === config.allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
}

/** Client IP, honoring a single trusted proxy hop (X-Forwarded-For first entry). */
function clientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (xff) return String(xff).split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

/** Sliding-window rate limiter keyed by IP. */
function createRateLimiter({ windowMs, max }) {
  const hits = new Map(); // ip -> [timestamps]
  return function allow(ip) {
    const now = Date.now();
    const arr = (hits.get(ip) || []).filter(t => now - t < windowMs);
    if (arr.length >= max) {
      hits.set(ip, arr);
      return false;
    }
    arr.push(now);
    hits.set(ip, arr);
    if (hits.size > 10000) { // bound memory
      for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
    }
    return true;
  };
}

/** Timing-safe string compare (hash both sides first to equalize length). */
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function checkAdminPassword(candidate) {
  if (!candidate) return false;
  if (config.admin.passwordHash) {
    const hash = crypto.createHash('sha256').update(String(candidate)).digest('hex');
    return safeEqual(hash, config.admin.passwordHash);
  }
  if (!config.admin.password) return false;
  return safeEqual(candidate, config.admin.password);
}

// --- Admin sessions (in-memory; restart = everyone logs in again) ---
const sessions = new Map(); // token -> expiresAt
const SESSION_TTL = 8 * 60 * 60 * 1000;

function createSession() {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_TTL);
  return token;
}
function isValidSession(token) {
  if (!token) return false;
  const exp = sessions.get(token);
  if (!exp) return false;
  if (Date.now() > exp) { sessions.delete(token); return false; }
  return true;
}
function destroySession(token) { sessions.delete(token); }

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    out[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim());
  }
  return out;
}

function sessionCookie(token) {
  const parts = [
    `session=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${SESSION_TTL / 1000}`,
  ];
  if (config.isProd) parts.push('Secure');
  return parts.join('; ');
}

/** Strip control chars / angle brackets, collapse whitespace, cap length. */
function cleanText(value, maxLen) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

module.exports = {
  securityHeaders, cors, clientIp, createRateLimiter,
  checkAdminPassword, createSession, isValidSession, destroySession,
  parseCookies, sessionCookie, cleanText,
};
