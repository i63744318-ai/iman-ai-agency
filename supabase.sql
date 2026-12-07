-- iman AI Agency — Supabase leads table (already created in the project).
-- Run this in Supabase → SQL Editor only if the table does not exist yet.
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  message text,
  service text,
  score integer,
  summary text,
  status text not null default 'new',
  created_at timestamptz not null default now()
);
