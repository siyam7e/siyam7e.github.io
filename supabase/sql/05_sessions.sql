-- =====================================================================
-- UIF → Supabase, ধাপ ৩: লগইন সেশন (ডিভাইস)
--   • একজন একসাথে সর্বোচ্চ ২টি ডিভাইসে (৯.২১-এর মতো): নতুন লগইনে সবচেয়ে পুরোনোটা বের হয়ে যায়
--   • পাসওয়ার্ড বদল, অ্যাডমিনের নতুন পাসওয়ার্ড, ইউজারনেম বদল, বন্ধ, স্থগিত: সব ডিভাইস থেকে বের করে দেওয়া
--   • বের করে দেওয়া ডিভাইস কারণটা জানতে পারে (kick_reason) — "অন্য ডিভাইসে লগইন হয়েছে" ইত্যাদি
--   • অনেকদিন ব্যবহার না হলে নিজে থেকে বের: অ্যাডমিন ৭ দিন, অন্যরা ৩০ দিন (session_expire, প্রতি ঘণ্টায়)
-- সেশন মুছলে সেই ডিভাইস আর নতুন টোকেন পায় না; হাতে থাকা টোকেন সর্বোচ্চ ১ ঘণ্টা চলে,
-- আর বন্ধ/স্থগিত অ্যাকাউন্টের ক্ষেত্রে সেটুকু সময়ও RLS কিছু দেখায় না।
-- =====================================================================

-- কোন ডিভাইস কেন বের হলো (৬ ঘণ্টা রাখা হয়)
--   other_device = অন্য ডিভাইসে লগইন, reset = অ্যাডমিন/পাসওয়ার্ড বদল, disabled = বন্ধ, suspended = স্থগিত, expired = অনেকদিন ব্যবহার হয়নি
create table if not exists private.kicks (
  session_id uuid primary key,
  user_id    uuid not null,
  reason     text not null,
  at         timestamptz not null default now()
);
-- লগইনের সময় অ্যাপ যে ডিভাইসের নাম পাঠায় (অ্যাডমিন ডিভাইসের তালিকায় দেখেন)
create table if not exists private.session_devices (
  session_id uuid primary key,
  user_id    uuid not null,
  device     text not null default '',
  at         timestamptz not null default now()
);

create or replace function private.kill_sessions(p_user uuid, p_keep uuid, p_reason text) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from private.kicks where at < now() - interval '1 day';
  with d as (delete from auth.sessions where user_id = p_user and (p_keep is null or id <> p_keep) returning id)
  insert into private.kicks (session_id, user_id, reason) select id, p_user, p_reason from d
    on conflict (session_id) do update set reason = excluded.reason, at = now();
  get diagnostics n = row_count;
  delete from private.session_devices s where s.user_id = p_user and not exists (select 1 from auth.sessions a where a.id = s.session_id);
  return n;
end $$;

-- Edge Function: সব (বা এটা ছাড়া সব) ডিভাইস থেকে বের করা
create or replace function public.srv_kill_sessions(p_user uuid, p_keep uuid default null, p_reason text default 'reset') returns int
language sql security definer set search_path = '' as $$ select private.kill_sessions(p_user, p_keep, p_reason) $$;

-- লগইনের পর: এই সেশন + সবচেয়ে নতুন (p_max − ১)টি রেখে বাকিগুলো বের করা
create or replace function public.srv_trim_sessions(p_user uuid, p_keep uuid, p_max int default 2) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from private.kicks where at < now() - interval '1 day';
  with d as (
    delete from auth.sessions where id in (
      select id from auth.sessions where user_id = p_user and id is distinct from p_keep
       order by coalesce(updated_at, created_at) desc offset greatest(p_max - 1, 0))
    returning id)
  insert into private.kicks (session_id, user_id, reason) select id, p_user, 'other_device' from d
    on conflict (session_id) do update set reason = excluded.reason, at = now();
  get diagnostics n = row_count;
  delete from private.session_devices s where s.user_id = p_user and not exists (select 1 from auth.sessions a where a.id = s.session_id);
  return n;
end $$;

-- বের হয়ে যাওয়া ডিভাইস জানতে চায় কেন (টোকেনের session_id দিয়ে; লগইন ছাড়াই)
create or replace function public.kick_reason(p_sid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select reason from private.kicks where session_id = p_sid and at > now() - interval '6 hours'
$$;

-- অনেকদিন ব্যবহার না হওয়া সেশন: অ্যাডমিন ৭ দিন, অন্যরা ৩০ দিন (প্রতি ঘণ্টার কাজ)
create or replace function private.session_expire() returns int
language plpgsql security definer set search_path = '' as $$
declare n int := 0; r record;
begin
  for r in select s.id, s.user_id from auth.sessions s left join public.profiles p on p.user_id = s.user_id
            where coalesce(s.updated_at, s.created_at) < now() - case when p.role = 'admin' then interval '7 days' else interval '30 days' end loop
    delete from auth.sessions where id = r.id;
    insert into private.kicks (session_id, user_id, reason) values (r.id, r.user_id, 'expired')
      on conflict (session_id) do update set reason = 'expired', at = now();
    delete from private.session_devices where session_id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- কার্যক্রমের লগে Edge Function-এর কাজ লেখা (কে করলেন তা সার্ভার ঠিক করে দেয়)
create or replace function public.srv_log(p_user uuid, p_action text, p_details text) returns void
language sql security definer set search_path = '' as $$
  insert into public.activity_log (user_id, who, role, action, details)
  select p_user, coalesce(p.display_name, 'সিস্টেম'), coalesce(p.role, 'system'), p_action, left(coalesce(p_details, ''), 500)
    from (select 1) x left join public.profiles p on p.user_id = p_user
$$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.srv_kill_sessions(uuid, uuid, text), public.srv_trim_sessions(uuid, uuid, int),
  public.srv_log(uuid, text, text) from public, anon, authenticated;
grant execute on function public.srv_kill_sessions(uuid, uuid, text), public.srv_trim_sessions(uuid, uuid, int),
  public.srv_log(uuid, text, text) to service_role;
revoke execute on function public.kick_reason(uuid) from public;
grant execute on function public.kick_reason(uuid) to anon, authenticated;
