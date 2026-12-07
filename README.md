# iman — AI Agency Website

Bilingual (Persian / English, RTL / LTR) black-and-yellow website for the iman AI agency.
Responsive for mobile, iPhone, iPad, Windows and Mac. Live animated 3D-style hero
(canvas animation, no static photo).

Sections: navbar, animated hero, three services (website building, automation
building, AI training), about, contact form, admin CRM panel.

## How lead scoring works

1. A visitor submits the contact form (name, phone, email, message, service).
2. The Netlify Function `submit-lead` scores the lead 0–100 with a simple
   1–2 line Persian summary, using the AI API configured in env vars.
3. The lead is saved to the Supabase `leads` table (ordered by score in admin).
4. The lead is sent to Telegram.
5. If the AI API is not configured or fails, a local heuristic score is used
   instead — the form never breaks.

The admin panel (`/admin.html`) logs in with a server-checked password and
lists leads by score (highest first), with status change and delete. In admin
settings you can enter the AI key + base URL and fetch the model list; pick a
model and set it as `AI_MODEL` in Netlify.

## Supabase (already set up)

- Project URL: `https://iglxnfiyvbnlzjbnzgiy.supabase.co`
- Table `leads` already exists with columns: `id uuid`, `name`, `phone`,
  `email`, `message`, `service`, `score`, `summary`, `status` (default
  `'new'`), `created_at`.
- If you need to recreate it, run `supabase.sql` in Supabase → SQL Editor.
- Use the **service role key** only in Netlify env vars (server functions).
  Never put it in frontend code.

## Deploy — GitHub + Netlify

1. Push this folder to a GitHub repo:
   ```bash
   git init
   git add .
   git commit -m "iman AI agency"
   git remote add origin https://github.com/<you>/iman-ai-agency.git
   git push -u origin main
   ```
2. In Netlify: **Add new site → Import an existing project → GitHub**,
   pick the repo. Build settings are in `netlify.toml` (publish `.`,
   functions `netlify/functions`). No build command is needed.
3. In Netlify → **Site settings → Environment variables**, set:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`
   - `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`
   - `ADMIN_PASSWORD` (choose a strong password for `/admin.html`)
4. Deploy, then test: submit a lead from the contact form, check the
   Supabase `leads` table, the admin panel, and Telegram.

## Local dev

```bash
cp .env.example .env   # fill in real values, never commit .env
npm install
npx netlify dev
```

## Security

- All secrets only in Netlify env vars / server functions, never in frontend code.
- Supabase queries use the Supabase JS client (parameterized, no raw SQL
  from user input).
- Rate limiting in `submit-lead`: max 5 leads per IP per 15 minutes.
- Input validation, length limits, email check, honeypot field.
- Admin password is checked server-side with a SHA-256 hash comparison
  and an HMAC token; the password is never sent back to the client.
- `.env`, `.gitignore` and `.chatgptignore` are included.

## Files

- `index.html`, `admin.html`
- `assets/css/style.css`, `assets/js/main.js`, `assets/js/admin.js`
- `netlify/functions/submit-lead.js` — scoring, Supabase save, Telegram
- `netlify/functions/admin-leads.js` — login, list, status, delete
- `netlify/functions/fetch-models.js` — model list from the AI API
- `netlify.toml`, `package.json`, `supabase.sql`, `.env.example`
