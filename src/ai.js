'use strict';
const config = require('./env');

const SERVICE_FA = {
  website: 'ساخت وب‌سایت',
  automation: 'ساخت اتومیشن',
  training: 'آموزش هوش مصنوعی',
};

/**
 * Score a lead 1-100 with an OpenAI-compatible chat API.
 * Returns { score, summary } or null on any failure / missing config.
 * Never throws — the lead must be saved even if the AI provider is down.
 */
async function scoreLead(lead) {
  const { baseUrl, apiKey, model } = config.ai;
  if (!baseUrl || !apiKey) return null;

  const prompt = [
    'تو تحلیل‌گر فروش یک آژانس هوش مصنوعی هستی. این لید را ارزیابی کن و فقط JSON برگردان:',
    '{"score": <عدد ۱ تا ۱۰۰>, "summary": "<خلاصه فارسی حداکثر دو جمله: چرا این نمره و چقدر فوری باید تماس گرفت>"}',
    'معیار نمره: وضوح نیاز، بودجه/جدیت احتمالی، فوریت، تناسب با خدمات آژانس (وب‌سایت، اتومیشن، آموزش هوش مصنوعی).',
    '',
    `نام: ${lead.name}`,
    `خدمت درخواستی: ${SERVICE_FA[lead.service] || lead.service}`,
    `توضیح پروژه: ${lead.description}`,
  ].join('\n');

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: 'You output only valid JSON.' },
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      console.error('[ai] provider responded', res.status);
      return null;
    }
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || '';
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]);
    const score = Math.round(Number(parsed.score));
    if (!Number.isFinite(score)) return null;
    return {
      score: Math.min(100, Math.max(1, score)),
      summary: String(parsed.summary || '').slice(0, 500) || null,
    };
  } catch (err) {
    console.error('[ai] scoring failed:', err.message);
    return null;
  }
}

module.exports = { scoreLead, SERVICE_FA };
