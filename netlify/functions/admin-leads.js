/* iman — admin-leads Netlify Function.
 * POST {action: "login", password} -> {ok, token}
 * POST {action: "list" | "update-status" | "delete", token, ...}
 * Token is an HMAC (ADMIN_PASSWORD as key) over "admin" + expiry, verified
 * server-side. No password is ever sent back to the client.
 */
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

function secret() {
  return process.env.ADMIN_PASSWORD || '';
}

function issueToken() {
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = 'admin.' + exp;
  const sig = crypto.createHmac('sha256', secret()).update(payload).digest('hex');
  return Buffer.from(payload + '.' + sig).toString('base64');
}

function verifyToken(token) {
  try {
    const raw = Buffer.from(String(token || ''), 'base64').toString('utf8');
    const parts = raw.split('.');
    if (parts.length !== 3 || parts[0] !== 'admin') return false;
    const exp = Number(parts[1]);
    if (!Number.isFinite(exp) || Date.now() > exp) return false;
    const sig = crypto.createHmac('sha256', secret()).update(parts[0] + '.' + parts[1]).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(parts[2]));
  } catch (e) { return false; }
}

function hashPassword(pw) {
  return crypto.createHash('sha256').update(String(pw || '')).digest('hex');
}

function supabase() {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
}

exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ ok: false, error: 'method not allowed' }) };
  }
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { body = {}; }

  if (body.action === 'login') {
    const pw = String(body.password || '');
    if (!secret()) {
      return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: 'admin password not configured' }) };
    }
    // Compare hashes (timing-safe), never compare or store plain text.
    const a = hashPassword(pw);
    const b = hashPassword(secret());
    const ok = a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
    if (!ok) return { statusCode: 401, headers, body: JSON.stringify({ ok: false, error: 'wrong password' }) };
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, token: issueToken() }) };
  }

  if (!verifyToken(body.token)) {
    return { statusCode: 401, headers, body: JSON.stringify({ ok: false, error: 'unauthorized' }) };
  }

  const db = supabase();

  if (body.action === 'list') {
    const { data, error } = await db.from('leads').select('*').order('score', { ascending: false }).order('created_at', { ascending: false }).limit(200);
    if (error) return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: error.message }) };
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, leads: data }) };
  }

  if (body.action === 'update-status') {
    const status = ['new', 'contacted', 'done'].includes(body.status) ? body.status : 'new';
    const { error } = await db.from('leads').update({ status }).eq('id', String(body.id || ''));
    if (error) return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: error.message }) };
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
  }

  if (body.action === 'delete') {
    const { error } = await db.from('leads').delete().eq('id', String(body.id || ''));
    if (error) return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: error.message }) };
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
  }

  return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'unknown action' }) };
};
