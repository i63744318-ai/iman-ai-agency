# آژانس هوش مصنوعی IMAN 🚀

وب‌سایت فارسی (راست‌چین) مشکی‌طلایی + فرم لید + نمره‌دهی هوش مصنوعی + CRM پنل ادمین + اعلان تلگرام.
بدون هیچ وابستگی خارجی — فقط Node.js نسخه ۲۲.۵ به بالا لازم است.

## بخش‌های سایت
- **نوبار** — لوگو، لینک‌ها، دکمه «شروع پروژه» (در موبایل منوی همبرگری)
- **هیرو** — پس‌زمینه سه‌بعدی متحرک «زمین تخت» (دیسک چرخان مشکی‌طلایی با قاره‌ها و حلقه مداری)
- **خدمات** — ساخت وب‌سایت / ساخت اتومیشن / آموزش هوش مصنوعی
- **درباره ما**
- **تماس با ما** — فرم لید: نام، موبایل، ایمیل، نوع خدمت، توضیح پروژه
- **پنل ادمین** در `/admin` — لیدها به ترتیب نمره هوش مصنوعی، تغییر وضعیت پیگیری

## راه‌اندازی
```bash
# 1) فایل تنظیمات را بساز
cp .env.example .env

# 2) .env را پر کن (پایین توضیح داده شده)
# 3) اجرا
npm start
# سایت: http://localhost:3000   پنل: http://localhost:3000/admin
```

## پر کردن `.env`
| متغیر | توضیح |
|---|---|
| `PORT` | پورت سرور (پیش‌فرض 3000) |
| `AI_BASE_URL` | آدرس پایه API سازگار با OpenAI، بدون اسلش آخر؛ مثل `https://api.openai.com/v1` یا آدرس سرویس غیررسمی |
| `AI_API_KEY` | کلید API — فقط سمت سرور می‌ماند، هرگز وارد مرورگر نمی‌شود |
| `AI_MODEL` | نام مدل، مثل `gpt-4o-mini` |
| `TELEGRAM_BOT_TOKEN` | توکن ربات تلگرام از [@BotFather](https://t.me/BotFather) |
| `TELEGRAM_CHAT_ID` | آی‌دی عددی چت تو (از [@userinfobot](https://t.me/userinfobot)؛ اول به رباتت پیام بده) |
| `ADMIN_PASSWORD` | رمز پنل ادمین — حتماً عوضش کن |
| `ADMIN_PASSWORD_HASH` | (اختیاری و امن‌تر) هش SHA-256 رمز؛ اگر ست شود جای رمز ساده را می‌گیرد |

ساخت هش رمز:
```bash
node -e "console.log(require('crypto').createHash('sha256').update('رمز-تو').digest('hex'))"
```

> اگر API هوش مصنوعی یا تلگرام تنظیم نشده باشد یا از کار بیفتد، لید باز هم ذخیره می‌شود و سایت کار می‌کند؛ فقط نمره/اعلان آن لید خالی می‌ماند.

## امنیت
- `.env` در `.gitignore` و `.chatgptignore` است؛ کلیدها هرگز کامیت نمی‌شوند
- کوئری‌های دیتابیس همگی پارامتری‌اند (ضد SQL Injection)
- Rate limit فرم لید (۵ بار / ۱۰ دقیقه برای هر IP) + سقف روزانه IP
- Rate limit لاگین ادمین (۵ تلاش / ۱۵ دقیقه)، کوکی `httpOnly` + `SameSite=Strict`، مقایسه رمز timing-safe
- هدرهای امنیتی (CSP، X-Frame-Options و…)، CORS محدود به همان دامنه، سقف حجم درخواست ۳۲KB
- تله اسپم (honeypot) و اعتبارسنجی کامل ورودی‌ها در سرور

## ساختار پروژه
```
server.js            سرور و مسیرهای API
src/env.js           خواندن .env
src/db.js            دیتابیس SQLite (data/leads.db)
src/ai.js            نمره‌دهی لید با API سازگار با OpenAI
src/telegram.js      ارسال لید به تلگرام
src/security.js      هدرها، rate limit، سشن ادمین
public/index.html    صفحه اصلی
public/admin.html    پنل ادمین
public/css/          استایل (ریسپانسیو: موبایل، آیفون، آیپد، دسکتاپ)
public/js/           پس‌زمینه سه‌بعدی، فرم، پنل
```

## دیپلوی
- هر هاستی که Node 22+ اجرا کند (VPS، Railway، Render و…)
- متغیرهای `.env` را در پنل هاست ست کن و `NODE_ENV=production` بگذار (کوکی امن و HSTS فعال می‌شود)
- پشت HTTPS اجراش کن (مثلاً با Caddy/Nginx به‌عنوان reverse proxy)
- پوشه `data/` باید روی دیسک ماندگار باشد تا لیدها پاک نشوند

---

## انتشار روی Netlify + Supabase

سایت جدید روی Netlify به‌صورت استاتیک از پوشه `public` سرو می‌شود و بک‌اند آن Netlify Functions است (`netlify/functions/api.js`). تنظیمات در `netlify.toml` است: مسیر `/api/*` به فانکشن می‌رود و `/admin` پنل ادمین را باز می‌کند.

### قدم ۱ — Supabase (یک بار)
1. در [supabase.com](https://supabase.com) پروژه بساز.
2. فایل `supabase/schema.sql` را در **SQL Editor** اجرا کن (جدول `leads` + RLS).
3. از **Settings → API** این دو مقدار را بردار: `Project URL` و کلید `service_role`.

### قدم ۲ — متغیرهای محیطی Netlify
در Netlify: **Site settings → Environment variables** این‌ها را اضافه کن:

| متغیر | مقدار |
|---|---|
| `AI_BASE_URL` | `https://api.jarvis.you/v1` |
| `AI_API_KEY` | کلید API (محرمانه) |
| `AI_MODEL` | `gpt-4o-mini` |
| `TELEGRAM_BOT_TOKEN` | توکن ربات (محرمانه) |
| `TELEGRAM_CHAT_ID` | آی‌دی عددی تلگرام |
| `ADMIN_PASSWORD` | رمز پنل ادمین (محرمانه) |
| `SUPABASE_URL` | آدرس پروژه Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | کلید service_role (محرمانه) |
| `SESSION_SECRET` | یک رشته تصادفی طولانی (اختیاری ولی توصیه‌شده) |

### قدم ۳ — دیپلوی
با پوش به شاخه `main` گیت‌هاب، Netlify خودکار دیپلوی می‌کند. اگر Supabase تنظیم نشده باشد، لید باز هم به تلگرام ارسال می‌شود (`stored=false`) و گم نمی‌شود.
