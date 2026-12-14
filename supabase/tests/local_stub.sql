-- শুধু স্থানীয় পরীক্ষার জন্য: Supabase-এর auth স্কিমা ও রোলগুলোর ছোট অনুকরণ।
-- আসল Supabase প্রজেক্টে এটা চালাবেন না।
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
  if not exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then create role supabase_auth_admin nologin; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade,
                            created_at timestamptz default now(), updated_at timestamptz default now());
-- 2FA (Authenticator অ্যাপ) — Supabase-এর auth.mfa_factors-এর ছোট রূপ
create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade,
                               factor_type text not null default 'totp', status text not null default 'verified');
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
-- টোকেনের ভেতরের তথ্য: পরীক্ষায় request.jwt.claim.aal দিয়ে বদলানো যায় (না দিলে aal2 = 2FA পার হয়েছে)
create function auth.jwt() returns jsonb language sql stable as $$
  select jsonb_build_object('sub', current_setting('request.jwt.claim.sub', true),
                            'aal', coalesce(nullif(current_setting('request.jwt.claim.aal', true), ''), 'aal2'))
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid(), auth.jwt() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
-- নতুন Supabase প্রকল্পের মতো: নতুন টেবিলে পড়া/লেখার অনুমতি নিজে থেকে আসে না
-- (পুরনো প্রকল্পের মতো পরীক্ষা করতে নিচের লাইনে 'references, trigger, truncate'-এর জায়গায় 'all' দিন)
alter default privileges in schema public grant references, trigger, truncate on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

-- pg_net-এর ছোট রূপ: ওয়েব অনুরোধ না পাঠিয়ে শুধু লিখে রাখে (পুশ জাগানোর পরীক্ষার জন্য)
create schema net;
create table net.calls (id bigint generated always as identity primary key, url text, headers jsonb, body jsonb, at timestamptz default now());
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}',
                              headers jsonb default '{"Content-Type": "application/json"}', timeout_milliseconds int default 5000)
returns bigint language sql as $$ insert into net.calls (url, headers, body) values (url, headers, body) returning id $$;

-- ব্যাকআপ পরীক্ষার জন্য auth-এর আরও কিছু কলাম (আসল Supabase-এর মতো একটি generated কলামসহ)
alter table auth.users add column encrypted_password text, add column email_confirmed_at timestamptz,
  add column confirmed_at timestamptz generated always as (email_confirmed_at) stored;
create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade,
  provider_id text not null, provider text not null, identity_data jsonb not null default '{}',
  email text generated always as (lower(identity_data->>'email')) stored);
