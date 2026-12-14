-- IMAN AI Agency — leads table
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.

create extension if not exists pgcrypto;

create table if not exists public.leads (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  phone       text not null,
  email       text not null,
  service     text not null check (service in ('website','automation','training')),
  description text not null,
  score       int  check (score is null or (score >= 1 and score <= 100)),
  ai_summary  text,
  status      text not null default 'new' check (status in ('new','contacted','customer')),
  created_at  timestamptz not null default now()
);

create index if not exists leads_score_idx on public.leads (score desc nulls last, created_at desc);

-- Row Level Security: ON, with NO public policies.
-- Only the service_role key (used server-side in Netlify Functions) can read/write.
-- Never expose the service_role key in frontend code or git.
alter table public.leads enable row level security;
