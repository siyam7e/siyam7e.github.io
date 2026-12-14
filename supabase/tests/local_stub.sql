-- শুধু স্থানীয় পরীক্ষার জন্য: Supabase-এর auth স্কিমা ও রোলগুলোর ছোট অনুকরণ।
-- আসল Supabase প্রজেক্টে এটা চালাবেন না।
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
-- নতুন Supabase প্রকল্পের মতো: নতুন টেবিলে পড়া/লেখার অনুমতি নিজে থেকে আসে না
-- (পুরনো প্রকল্পের মতো পরীক্ষা করতে নিচের লাইনে 'references, trigger, truncate'-এর জায়গায় 'all' দিন)
alter default privileges in schema public grant references, trigger, truncate on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
