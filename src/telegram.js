'use strict';
const config = require('./env');
const { SERVICE_FA } = require('./ai');

/** Escape user text for Telegram HTML parse mode. */
function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Send the lead to Telegram. Skips gracefully when not configured.
 * Never throws.
 */
async function sendLeadToTelegram(lead, id) {
  const { botToken, chatId } = config.telegram;
  if (!botToken || !chatId) return false;

  const scoreLine = lead.score != null
    ? `⭐ نمره هوش مصنوعی: <b>${lead.score}/100</b>`
    : '⭐ نمره: — (تحلیل هوش مصنوعی انجام نشد)';
  const text = [
    '🔔 <b>لید جدید — آژانس IMAN</b>',
    '',
    `👤 نام: ${esc(lead.name)}`,
    `📱 موبایل: ${esc(lead.phone)}`,
    `✉️ ایمیل: ${esc(lead.email)}`,
    `🛠 خدمت: ${esc(SERVICE_FA[lead.service] || lead.service)}`,
    scoreLine,
    lead.aiSummary ? `🧠 تحلیل: ${esc(lead.aiSummary)}` : '',
    '',
    `📝 توضیح پروژه:\n${esc(lead.description)}`,
    '',
    `#lead_${id}`,
  ].filter(Boolean).join('\n');

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) console.error('[telegram] responded', res.status);
    return res.ok;
  } catch (err) {
    console.error('[telegram] send failed:', err.message);
    return false;
  }
}

module.exports = { sendLeadToTelegram };
