/* iman — fetch-models Netlify Function.
 * POST {token, apiKey, baseUrl}
 * Verifies the admin token (same HMAC scheme as admin-leads), then fetches
 * the model list from {baseUrl}/models with a fallback to {baseUrl}/v1/models.
 * The AI key is used only for this server-side request, never stored.
 */
const crypto = require('crypto');

function verifyToken(token) {
  try {
    const secret = process.env.ADMIN_PASSWORD || '';
    const raw = Buffer.from(String(token || ''), 'base64').toString('utf8');
    const parts = raw.split('.');
    if (parts.length !== 3 || parts[0] !== 'admin') return false;
    if (Date.now() > Number(parts[1])) return false;
    const sig = crypto.createHmac('sha256', secret).update(parts[0] + '.' + parts[1]).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(parts[2]));
  } catch (e) { return false; }
}

function parseModels(data) {
  if (Array.isArray(data)) return data.map((m) => (typeof m === 'string' ? m : m.id)).filter(Boolean);
  if (data && Array.isArray(data.data)) return data.data.map((m) => (typeof m === 'string' ? m : m.id)).filter(Boolean);
  if (data && Array.isArray(data.models)) return data.models.map((m) => (typeof m === 'string' ? m : m.id)).filter(Boolean);
  return [];
}

exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ ok: false, error: 'method not allowed' }) };
  }
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { body = {}; }
  if (!verifyToken(body.token)) {
    return { statusCode: 401, headers, body: JSON.stringify({ ok: false, error: 'unauthorized' }) };
  }
  const apiKey = String(body.apiKey || process.env.AI_API_KEY || '').trim();
  const base = String(body.baseUrl || process.env.AI_BASE_URL || 'https://api.jarvis.you').replace(/\/$/, '');
  if (!apiKey) {
    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'api key is required' }) };
  }
  const urls = [base + '/models', base + '/v1/models'];
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: { Authorization: 'Bearer ' + apiKey },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const models = parseModels(data);
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, models }) };
    } catch (e) { /* try next url */ }
  }
  return { statusCode: 502, headers, body: JSON.stringify({ ok: false, error: 'could not fetch model list — check key and base URL' }) };
};
