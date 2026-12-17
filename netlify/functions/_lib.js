'use strict';
const crypto = require('crypto');
const SERVICE_FA = { website:'ساخت وب‌سایت', automation:'ساخت اتومیشن', training:'آموزش هوش مصنوعی' };
const SERVICES = Object.keys(SERVICE_FA);
const env = k => (process.env[k] || '').trim();
const envAny = (...ks) => { for (const k of ks) { const v = env(k); if (v) return v; } return ''; };
// Short aliases Iman used in Netlify UI; canonical names stay primary.
const aiKey = () => envAny('AI_API_KEY', 'ai');
const telegramToken = () => envAny('TELEGRAM_BOT_TOKEN', 'telegrambot');
const adminPassword = () => envAny('ADMIN_PASSWORD', 'adminpass');
const supabaseKey = () => envAny('SUPABASE_SERVICE_ROLE_KEY', 'supabasekey', 'SUPABASE_KEY');
function json(status, body, extra={}) { return { statusCode: status, headers: { 'Content-Type':'application/json; charset=utf-8', 'X-Content-Type-Options':'nosniff', ...extra }, body: JSON.stringify(body) }; }
// best-effort in-memory rate limit (per warm instance)
const buckets = new Map();
function rateOk(key, max, windowMs) { const now=Date.now(); if(buckets.size>5000){for(const [k,v] of buckets){if(!v.length||now-v[v.length-1]>windowMs)buckets.delete(k);}} const a=(buckets.get(key)||[]).filter(t=>now-t<windowMs); if(a.length>=max){buckets.set(key,a);return false;} a.push(now); buckets.set(key,a); return true; }
function clientIp(event){ const h=event.headers||{}; return (h['x-nf-client-connection-ip']||String(h['x-forwarded-for']||'').split(',')[0]||'unknown').trim(); }
function validateLead(body={}) { if(!body||typeof body!=='object'||Array.isArray(body)) body={}; for(const k of ['name','phone','email','service','description']) if(body[k]!=null&&typeof body[k]!=='string') body={...body,[k]:''};
  const name=String(body.name||'').trim().slice(0,80);
  const phone=String(body.phone||'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[\s()-]/g,'').slice(0,20);
  const email=String(body.email||'').trim().toLowerCase().slice(0,120);
  const service=String(body.service||'').trim();
  const description=String(body.description||'').trim().slice(0,2000);
  const errors={};
  if(name.length<2) errors.name='نام را کامل وارد کنید.';
  if(!/^\+?\d{10,15}$/.test(phone)) errors.phone='شماره موبایل معتبر نیست.';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email='ایمیل معتبر نیست.';
  if(!SERVICES.includes(service)) errors.service='نوع خدمت را انتخاب کنید.';
  if(description.length<10) errors.description='توضیح پروژه را کمی کامل‌تر بنویسید (حداقل ۱۰ حرف).';
  return { errors, lead:{name,phone,email,service,description} };
}
async function scoreLead(lead){
  const base=env('AI_BASE_URL').replace(/\/$/,''), key=aiKey(), model=env('AI_MODEL')||'gpt-4o-mini';
  if(!base||!key) return null;
  const prompt=['تو تحلیل‌گر فروش یک آژانس هوش مصنوعی هستی. این لید را ارزیابی کن و فقط JSON برگردان:','{"score": <عدد ۱ تا ۱۰۰>, "summary": "<خلاصه فارسی حداکثر دو جمله>"}','معیار: وضوح نیاز، جدیت/بودجه احتمالی، فوریت، تناسب با خدمات (وب‌سایت، اتومیشن، آموزش هوش مصنوعی).','',`نام: ${lead.name}`,`خدمت: ${SERVICE_FA[lead.service]}`,`توضیح: ${lead.description}`].join('\n');
  try{
    const r=await fetch(`${base}/chat/completions`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${key}`},body:JSON.stringify({model,temperature:0.2,messages:[{role:'system',content:'You output only valid JSON.'},{role:'user',content:prompt}]}),signal:AbortSignal.timeout(20000)});
    if(!r.ok) return null;
    const d=await r.json(); const m=String(d?.choices?.[0]?.message?.content||'').match(/\{[\s\S]*\}/); if(!m) return null;
    const p=JSON.parse(m[0]); const s=Math.round(Number(p.score)); if(!Number.isFinite(s)) return null;
    return { score: Math.min(100,Math.max(1,s)), summary: String(p.summary||'').slice(0,500)||null };
  }catch{ return null; }
}
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
async function sendTelegram(lead,id){
  const token=telegramToken(), chat=env('TELEGRAM_CHAT_ID');
  if(!token||!chat) return false;
  const text=['🔔 <b>لید جدید — آژانس IMAN</b>','',`👤 نام: ${esc(lead.name)}`,`📱 موبایل: ${esc(lead.phone)}`,`✉️ ایمیل: ${esc(lead.email)}`,`🛠 خدمت: ${esc(SERVICE_FA[lead.service]||lead.service)}`,lead.score!=null?`⭐ نمره هوش مصنوعی: <b>${lead.score}/100</b>`:'⭐ نمره: —',lead.ai_summary?`🧠 تحلیل: ${esc(lead.ai_summary)}`:'','',`📝 توضیح پروژه:\n${esc(lead.description)}`,'',id?`#lead_${id}`:''].filter(Boolean).join('\n');
  try{ const r=await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chat,text,parse_mode:'HTML'}),signal:AbortSignal.timeout(10000)}); return r.ok; }catch{ return false; }
}
// Supabase REST (service role, server-side only)
const sbReady=()=>!!(env('SUPABASE_URL')&&supabaseKey());
async function sb(path,opts={}){
  const key=supabaseKey();
  const r=await fetch(`${env('SUPABASE_URL').replace(/\/$/,'')}/rest/v1/${path}`,{...opts,headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json',...(opts.headers||{})},signal:AbortSignal.timeout(15000)});
  const text=await r.text(); let data=null; try{data=text?JSON.parse(text):null;}catch{}
  if(!r.ok) throw new Error(`supabase ${r.status} ${String(data&&data.code||'')} ${String(data&&data.message||'').slice(0,120)}`);
  return data;
}
const insertLead=row=>sb('leads',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(row)}).then(d=>d&&d[0]);
const listLeads=()=>sb('leads?select=*&order=score.desc.nullslast,created_at.desc&limit=200');
const updateLeadStatus=(id,status)=>sb(`leads?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({status})}).then(d=>d&&d[0]);
// Admin session: stateless HMAC-signed cookie
function secret(){ return env('SESSION_SECRET')||adminPassword()||env('ADMIN_PASSWORD_HASH')||''; }
function sign(payload){ return crypto.createHmac('sha256',secret()).update(payload).digest('base64url'); }
function makeSession(){ if(!secret()) return ''; const exp=Date.now()+1000*60*60*12; const p=Buffer.from(JSON.stringify({exp})).toString('base64url'); return `${p}.${sign(p)}`; }
function sessionOk(event){ if(!secret()) return false;
  const cookie=(event.headers&& (event.headers.cookie||event.headers.Cookie))||'';
  const m=cookie.match(/(?:^|;\s*)iman_admin=([^;]+)/); if(!m) return false;
  let raw; try{ raw=decodeURIComponent(m[1]); }catch{ return false; } const [p,s]=raw.split('.'); if(!p||!s) return false;
  const a=Buffer.from(s), b=Buffer.from(sign(p));
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b)) return false;
  try{ return JSON.parse(Buffer.from(p,'base64url').toString()).exp>Date.now(); }catch{ return false; }
}
function passwordOk(pw){
  const hash=env('ADMIN_PASSWORD_HASH'), plain=adminPassword();
  if(hash){ const h=crypto.createHash('sha256').update(String(pw)).digest('hex'); const a=Buffer.from(h),b=Buffer.from(hash.toLowerCase()); return a.length===b.length&&crypto.timingSafeEqual(a,b); }
  if(!plain) return false;
  const a=Buffer.from(String(pw)), b=Buffer.from(plain);
  return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
module.exports={json,rateOk,clientIp,validateLead,scoreLead,sendTelegram,sbReady,insertLead,listLeads,updateLeadStatus,makeSession,sessionOk,passwordOk,SERVICE_FA};
