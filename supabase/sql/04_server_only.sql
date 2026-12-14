-- =====================================================================
-- UIF → Supabase, ধাপ ২ঘ: শুধু সার্ভারের (Edge Function, service_role) ফাংশন
-- অ্যাপ বা সদস্যরা এগুলো ডাকতে পারেন না। লগইন, পাসওয়ার্ড বদল, নতুন ব্যবহারকারী
-- তৈরি হবে Edge Function দিয়ে (ধাপ ৪), যেটা এই ফাংশনগুলো ব্যবহার করবে।
-- =====================================================================

-- লগইনের আগে: অ্যাকাউন্ট আটকানো কি না, আর পুরনো পাসওয়ার্ড বাকি আছে কি না
-- সীমা: একটি ইউজারনেমে ১০ মিনিটে ৮টি ভুল, একটি IP থেকে ১০ মিনিটে ৩০টি ভুল
create or replace function public.srv_login_gate(p_username text, p_ip text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare un text := lower(trim(coalesce(p_username, ''))); p public.profiles; lp private.legacy_passwords;
begin
  if (select count(*) from private.login_attempts where username = un and not ok and at > now() - interval '10 minutes') >= 8
  or (select count(*) from private.login_attempts where ip = coalesce(p_ip, '') and not ok and at > now() - interval '10 minutes') >= 30 then
    return jsonb_build_object('locked', true);
  end if;
  select * into p from public.profiles where username = un;
  if p.user_id is null then return jsonb_build_object('found', false); end if;
  select * into lp from private.legacy_passwords where user_id = p.user_id;
  return jsonb_build_object('found', true, 'user_id', p.user_id, 'active', p.active,
                            'legacy', case when lp.user_id is null then null
                                           else jsonb_build_object('salt', lp.salt, 'hash', lp.hash) end);
end $$;

create or replace function public.srv_login_record(p_username text, p_ip text, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare un text := lower(trim(coalesce(p_username, '')));
begin
  insert into private.login_attempts (username, ip, ok) values (un, coalesce(p_ip, ''), p_ok);
  if p_ok then
    delete from private.login_attempts where username = un and not ok;
    update public.profiles set last_seen = now() where username = un;
  end if;
  delete from private.login_attempts where at < now() - interval '2 days';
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
  public.srv_login_gate(text, text), public.srv_login_record(text, text, boolean),
  public.srv_legacy_done(uuid), public.srv_set_must_change(uuid, boolean)
from public, anon, authenticated;
grant execute on function
  public.srv_login_gate(text, text), public.srv_login_record(text, text, boolean),
  public.srv_legacy_done(uuid), public.srv_set_must_change(uuid, boolean)
to service_role;

-- ---------- শেষ যাচাই: কোনো টেবিলে তালা বন্ধ থাকলে এখানে দেখা যাবে (০ সারি হতে হবে) ----------
select schemaname, tablename as "RLS বন্ধ!" from pg_tables
 where schemaname = 'public' and not rowsecurity;
