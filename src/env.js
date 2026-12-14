'use strict';
const fs = require('fs');
const path = require('path');

/** Minimal .env loader (no dependencies). Real environment wins over file. */
function loadEnv() {
  const file = path.join(__dirname, '..', '.env');
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch { return; }
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnv();

module.exports = {
  port: parseInt(process.env.PORT || '3000', 10),
  isProd: process.env.NODE_ENV === 'production',
  allowedOrigin: (process.env.ALLOWED_ORIGIN || '').trim(),
  ai: {
    baseUrl: (process.env.AI_BASE_URL || '').trim().replace(/\/+$/, ''),
    apiKey: (process.env.AI_API_KEY || process.env.ai || '').trim(),
    model: (process.env.AI_MODEL || 'gpt-4o-mini').trim(),
  },
  telegram: {
    botToken: (process.env.TELEGRAM_BOT_TOKEN || process.env.telegrambot || '').trim(),
    chatId: (process.env.TELEGRAM_CHAT_ID || '').trim(),
  },
  admin: {
    password: process.env.ADMIN_PASSWORD || process.env.adminpass || '',
    passwordHash: (process.env.ADMIN_PASSWORD_HASH || '').trim().toLowerCase(),
  },
  limits: {
    leadRate: parseInt(process.env.LEAD_RATE_LIMIT || '5', 10),
    leadDaily: parseInt(process.env.LEAD_IP_DAILY_LIMIT || '10', 10),
  },
};
