/* iman — submit-lead Netlify Function.
 * POST {name, phone, email, message, service, website(honeypot)}
 * Scores the lead with the configured AI API (env AI_API_KEY / AI_BASE_URL /
 * AI_MODEL), falls back to a local heuristic, saves to Supabase, sends Telegram.
 * No secrets in the frontend; all secrets are Netlify env vars.
 */
const { createClient } = require('@supabase/supabase-js');

// In-memory rate limit: max 5 leads per IP per 15 minutes.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map(); // ip -> [timestamps]

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) return true;
  list.push(now);
  hits.set(ip, list);
  return false;
}

function clean(v, max) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function heuristicScore(lead) {
  // Local fallback only: 0-100, based on completeness + intent signals.
  let s = 40;
  if (lead.message && lead.message.length > 80) s += 15;
  if (lead.message && lead.message.length > 200) s += 10;
  if (lead.email) s += 10;
  if (lead.phone) s += 10;
  const text = ((lead.message || '') + ' ' + (lead.service || '')).toLowerCase();
  if (/urgent|asap|فوری|سریع|شروع|می‌خوام|میخوام|قیمت|هزینه/.test(text)) s += 10;
  if (/فقط|شاید|maybe|later|بعدا|بعداً/.test(text)) s -= 10;
  return Math.max(5, Math.min(98, s));
}

function heuristicSummary(lead) {
  const s = heuristicScore(lead);
  if (s >= 75) return 'لید آماده و جدی است؛ اول با او تماس بگیرید.';
  if (s >= 50) return 'لید علاقه‌مند است؛ در نوبت بعدی تماس بگیرید.';
  return 'لید هنوز قطعی نیست؛ پیام پیگیری بفرستید.';
}

async function aiScore(lead) {
  const key = process.env.AI_API_KEY;
  const base = (process.env.AI_BASE_URL || 'https://api.jarvis.you').replace(/\/$/, '');
  const model = process.env.AI_MODEL || '';
  if (!key) return null;
  const prompt =
    'You score sales leads 0-100. Reply with JSON only: {"score": number, "summary": "1-2 short Persian sentences, no extra words"}. ' +
    'Lead: name=' + lead.name + ', phone=' + lead.phone + ', email=' + (lead.email || '') +
    ', service=' + lead.service + ', message=' + lead.message;
  const urls = [base + '/v1/chat/completions', base + '/chat/completions'];
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({
          model: model || 'default',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.2,
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const text = data && data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content : '';
      const m = String(text).match(/\{[\s\S]*\}/);
      if (!m) continue;
      const parsed = JSON.parse(m[0]);
      const score = Number(parsed.score);
      if (!Number.isFinite(score)) continue;
      return {
        score: Math.max(0, Math.min(100, Math.round(score))),
        summary: String(parsed.summary || '').slice(0, 300),
        source: 'ai',
      };
    } catch (e) { /* try next url, then fall back */ }
  }
  return null;
}

async function sendTelegram(lead, score, summary) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return false;
  try {
    const text = 'لید جدید — iman\n' +
      'نام: ' + lead.name + '\nشماره: ' + lead.phone + '\nایمیل: ' + (lead.email || '-') +
      '\nخدمت: ' + lead.service + '\nنمره: ' + score + '/100\nخلاصه: ' + summary +
      '\nپیام: ' + lead.message;
    const res = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(10000),
    });
    return res.ok;
  } catch (e) { return false; }
}

exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ ok: false, error: 'method not allowed' }) };
  }
  const ip = (event.headers['x-forwarded-for'] || event.headers['client-ip'] || 'unknown').split(',')[0].trim();
  if (rateLimited(ip)) {
    return { statusCode: 429, headers, body: JSON.stringify({ ok: false, error: 'too many requests, try later' }) };
  }
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { body = {}; }
  if (body.website) { // honeypot filled -> bot
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
  }
  const lead = {
    name: clean(body.name, 100),
    phone: clean(body.phone, 30),
    email: clean(body.email, 120),
    message: clean(body.message, 2000),
    service: ['website', 'automation', 'training', 'other'].includes(body.service) ? body.service : 'other',
  };
  if (!lead.name || !lead.phone || !lead.message) {
    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'name, phone and message are required' }) };
  }
  if (lead.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) {
    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'invalid email' }) };
  }

  const scored = await aiScore(lead);
  const score = scored ? scored.score : heuristicScore(lead);
  const summary = scored && scored.summary ? scored.summary : heuristicSummary(lead);
  const source = scored ? 'ai' : 'heuristic';

  let saved = null;
  try {
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const { data, error } = await supabase
      .from('leads')
      .insert([{ name: lead.name, phone: lead.phone, email: lead.email || null, message: lead.message, service: lead.service, score, summary, status: 'new' }])
      .select('id')
      .single();
    if (error) throw error;
    saved = data;
  } catch (e) {
    console.error('supabase insert failed:', e.message);
  }

  await sendTelegram(lead, score, summary);

  return {
    statusCode: 200, headers,
    body: JSON.stringify({ ok: true, score, summary, source, id: saved ? saved.id : null }),
  };
};
