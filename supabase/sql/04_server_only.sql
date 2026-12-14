-- =====================================================================
-- UIF → Supabase, ধাপ ২ঘ: শুধু সার্ভারের (Edge Function, service_role) ফাংশন
-- অ্যাপ বা সদস্যরা এগুলো ডাকতে পারেন না। লগইন, পাসওয়ার্ড বদল, নতুন ব্যবহারকারী
-- তৈরি হয় Edge Function দিয়ে, যেটা এই ফাংশনগুলো ব্যবহার করে।
-- (স্থগিত, রক্ষণাবেক্ষণ ও 2FA-র ভেতরের নিয়ম: 15_access.sql)
-- =====================================================================

-- লগইনের আগে: অ্যাকাউন্ট আটকানো কি না, পুরনো পাসওয়ার্ড, স্থগিত, রক্ষণাবেক্ষণ, 2FA
-- সীমা: একটি ইউজারনেমে ১০ মিনিটে ৮টি ভুল, একটি IP থেকে ১০ মিনিটে ৩০টি ভুল
-- স্থগিত/রক্ষণাবেক্ষণের খবর Edge Function পাসওয়ার্ড মেলার পরেই জানায় (ভুল পাসওয়ার্ডে কিছুই বোঝা যায় না)
create or replace function public.srv_login_gate(p_username text, p_ip text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare un text := lower(trim(coalesce(p_username, ''))); p public.profiles; lp private.legacy_passwords;
begin
  if (select count(*) from private.login_attempts where username = un and not ok and at > now() - interval '10 minutes') >= 8
  or (select count(*) from private.login_attempts where ip = coalesce(p_ip, '') and not ok and at > now() - interval '10 minutes') >= 30 then
    return jsonb_build_object('locked', true);
  end if;
  perform private.sus_expire();
  select * into p from public.profiles where username = un;
  if p.user_id is null then return jsonb_build_object('found', false); end if;
  select * into lp from private.legacy_passwords where user_id = p.user_id;
  return jsonb_build_object('found', true, 'user_id', p.user_id, 'active', p.active, 'role', p.role, 'name', p.display_name,
    'legacy', case when lp.user_id is null then null
                   else jsonb_build_object('kind', lp.kind, 'iters', lp.iters, 'salt', lp.salt, 'hash', lp.hash) end,
    'suspended', case when p.suspended_until > private.clock()
                      then jsonb_build_object('reason', p.suspend_reason, 'until', private.sus_day(p.suspended_until)) end,
    'maint', case when p.role <> 'admin' and private.mnt_on() then private.mnt_msg() end,
    'mfa', case when p.role <> 'admin' then null when private.has_mfa(p.user_id) then 'need' else 'setup' end);
end $$;

-- লগইনের ফল লেখা। সফল হলে: ভুলের গণনা মোছা, লগইন ইতিহাস (৯০ দিন রাখা), ডিভাইসের নাম
create or replace function public.srv_login_record(p_username text, p_ip text, p_ok boolean, p_dev text default '', p_sid uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare un text := lower(trim(coalesce(p_username, ''))); u uuid; dv text := left(regexp_replace(coalesce(p_dev, ''), '^[=+@\-]+', ''), 80);
begin
  insert into private.login_attempts (username, ip, ok) values (un, coalesce(p_ip, ''), p_ok);
  if p_ok then
    delete from private.login_attempts where username = un and not ok;
    update public.profiles set last_seen = now() where username = un returning user_id into u;
    if u is not null and p_sid is not null then
      insert into public.login_history (user_id, kind, device, at) values (u, 'login', dv, private.clock());
      insert into private.session_devices (session_id, user_id, device) values (p_sid, u, dv)
        on conflict (session_id) do update set device = excluded.device, at = now();
    end if;
  end if;
  delete from private.login_attempts where at < now() - interval '2 days';
  delete from public.login_history where at < private.clock() - interval '90 days';
end $$;

create table if not exists private.login_tickets (
  user_id uuid primary key,
  at      timestamptz not null default now()
);
-- পাসওয়ার্ড যাচাইয়ের ঠিক আগে এক মিনিটের টিকিট। টোকেন হুক (15_access.sql) টিকিট ছাড়া
-- পাসওয়ার্ডে লগইন মানে না: তাই সরাসরি Supabase-এ লগইন করে ভুলের সীমা, স্থগিত বা ডিভাইসের সীমা এড়ানো যায় না।
create or replace function public.srv_login_ticket(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from private.login_tickets where at < now() - interval '5 minutes';
  insert into private.login_tickets (user_id) values (p_user) on conflict (user_id) do update set at = now();
$$;

-- Edge Function-এ ডাকা ব্যক্তি এখন কাজ করতে পারেন কি না: {block: null | suspended | maint | need_2fa | login_required, mfa}
create or replace function public.srv_access(p_user uuid, p_aal text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  perform private.sus_expire();
  select * into p from public.profiles where user_id = p_user;
  return jsonb_build_object('block', private.access_block(p, coalesce(p_aal, 'aal1')), 'mfa', private.has_mfa(p_user));
end $$;

-- পুরনো পাসওয়ার্ড সফলভাবে Supabase-এ সরানো হলে মুছে ফেলা
create or replace function public.srv_legacy_done(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from private.legacy_passwords where user_id = p_user
$$;

-- পাসওয়ার্ড বদলের পর (false) বা অ্যাডমিন নতুন পাসওয়ার্ড দিলে (true)
create or replace function public.srv_set_must_change(p_user uuid, p_flag boolean) returns void
language sql security definer set search_path = '' as $$
  update public.profiles set must_change_pw = p_flag where user_id = p_user
$$;

revoke execute on function
  public.srv_login_gate(text, text), public.srv_login_record(text, text, boolean, text, uuid), public.srv_login_ticket(uuid),
  public.srv_access(uuid, text), public.srv_legacy_done(uuid), public.srv_set_must_change(uuid, boolean)
from public, anon, authenticated;
grant execute on function
  public.srv_login_gate(text, text), public.srv_login_record(text, text, boolean, text, uuid), public.srv_login_ticket(uuid),
  public.srv_access(uuid, text), public.srv_legacy_done(uuid), public.srv_set_must_change(uuid, boolean)
to service_role;

-- ---------- শেষ যাচাই: কোনো টেবিলে তালা বন্ধ থাকলে এখানে দেখা যাবে (০ সারি হতে হবে) ----------
select schemaname, tablename as "RLS বন্ধ!" from pg_tables
 where schemaname = 'public' and not rowsecurity;
