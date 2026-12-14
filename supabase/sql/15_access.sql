-- =====================================================================
-- UIF → Supabase: কে কখন ঢুকতে পারেন (সার্ভার 9.21 থেকে)
--   • সাময়িক স্থগিত: শেষ তারিখ পর্যন্ত লগইন ও সব কাজ বন্ধ, তারপর নিজে থেকে চালু
--   • রক্ষণাবেক্ষণ: চালু থাকলে শুধু অ্যাডমিন; বাকিরা বার্তা দেখেন
--   • অ্যাডমিনের 2FA (Authenticator অ্যাপ): চালু না করা পর্যন্ত অ্যাডমিন শুধু দেখতে পারেন, কিছু বদলাতে পারেন না;
--     চালু থাকলে কোড না দেওয়া পর্যন্ত কিছুই দেখতে পারেন না (Supabase-এর নিজস্ব MFA, টোকেনে aal2)
--   • লগইন ইতিহাস: লগইন ও দিনের প্রথম ব্যবহার (৯০ দিন)
--   • অ্যাডমিন: কার কোন ডিভাইসে লগইন, একটি বা সব ডিভাইস থেকে বের করা
--   • টোকেন হুক: অ্যাপের লগইন (Edge Function) ছাড়া সরাসরি পাসওয়ার্ডে লগইন বন্ধ
-- এই ফাইল 03-এর my_role / my_role_act / actor / ping বদলে দেয়, তাই 10-এর পরে চালাতে হবে।
-- =====================================================================

-- ---------- ভেতরের সাহায্যকারী ----------
create or replace function private.aal() returns text
language sql stable set search_path = '' as $$ select coalesce(auth.jwt()->>'aal', 'aal1') $$;

create or replace function private.has_mfa(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.mfa_factors where user_id = p_user and status = 'verified')
$$;

create or replace function private.mnt_on() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select value = 'true' from public.settings where key = 'mnt_on'), false)
$$;
create or replace function private.mnt_msg() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('bn', private.setting('mnt_bn'), 'en', private.setting('mnt_en'), 'at', private.setting('mnt_at'))
$$;

-- স্থগিতের শেষ দিন (বাংলাদেশ সময়): "১৫-০১-২০২৭"-এর মতো, অ্যাপ বাংলা অঙ্কে দেখায়
create or replace function private.sus_day(t timestamptz) returns text
language sql stable set search_path = '' as $$ select to_char((t - interval '1 minute') at time zone 'Asia/Dhaka', 'DD-MM-YYYY') $$;

-- কেন ঢুকতে পারবেন না (null = পারবেন)। ক্রম ৯.২১-এর মতো: বন্ধ → স্থগিত → রক্ষণাবেক্ষণ → 2FA কোড
create or replace function private.access_block(p public.profiles, p_aal text) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if p.user_id is null or not p.active then return 'login_required'; end if;
  if p.suspended_until > private.clock() then return 'suspended'; end if;
  if p.role <> 'admin' and private.mnt_on() then return 'maint'; end if;
  if p.role = 'admin' and coalesce(p_aal, 'aal1') <> 'aal2' and private.has_mfa(p.user_id) then return 'need_2fa'; end if;
  return null;
end $$;

-- ---------- RLS ও ফাংশনের "কে ডাকছেন" (03-এর সংস্করণ বদলে) ----------
-- পড়ার ভূমিকা: সক্রিয়, স্থগিত নয়, রক্ষণাবেক্ষণে আটকানো নয়, অ্যাডমিন হলে 2FA কোড দেওয়া
create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.user_id = auth.uid() and private.access_block(p, private.aal()) is null
$$;

-- লেখার ভূমিকা: এর সাথে অস্থায়ী পাসওয়ার্ড বদলানো, আর অ্যাডমিনের 2FA চালু করা
create or replace function public.my_role_act() returns text
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p
   where p.user_id = auth.uid() and private.access_block(p, private.aal()) is null
     and not p.must_change_pw and (p.role <> 'admin' or private.has_mfa(p.user_id))
$$;

create or replace function public.my_member_id() returns text
language sql stable security definer set search_path = '' as $$
  select p.member_id from public.profiles p where p.user_id = auth.uid() and private.access_block(p, private.aal()) is null
$$;

create or replace function private.actor() returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare p public.profiles; b text;
begin
  select * into p from public.profiles where user_id = auth.uid();
  b := private.access_block(p, private.aal());
  if b is not null then perform private.fail(b); end if;
  if p.must_change_pw then perform private.fail('must_change_pw'); end if;
  if p.role = 'admin' and not private.has_mfa(p.user_id) then perform private.fail('must_2fa'); end if;
  return p;
end $$;

-- ---------- অনলাইন ও দিনের প্রথম ব্যবহার ----------
create or replace function public.ping() returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles; d date := (private.clock() at time zone 'Asia/Dhaka')::date;
begin
  select * into p from public.profiles where user_id = auth.uid();
  if private.access_block(p, private.aal()) is not null then return; end if;
  if not exists (select 1 from public.login_history where user_id = p.user_id and (at at time zone 'Asia/Dhaka')::date = d) then
    insert into public.login_history (user_id, kind, at) values (p.user_id, 'use', private.clock());
  end if;
  update public.profiles set last_seen = now() where user_id = p.user_id;
end $$;

-- ---------- রক্ষণাবেক্ষণ ----------
-- অ্যাপ খোলার সময় (লগইন ছাড়াও): রক্ষণাবেক্ষণ চলছে কি না
create or replace function public.app_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('maint', private.mnt_on()) || case when private.mnt_on() then private.mnt_msg() else '{}' end
$$;

create or replace function public.maint_set(p_on boolean, p_bn text default '', p_en text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor();
        cl text := '^[=+@\-]+';
        bn text := left(trim(regexp_replace(coalesce(p_bn, ''), cl, '')), 300);
        en text := left(trim(regexp_replace(coalesce(p_en, ''), cl, '')), 300);
begin
  perform private.need_admin(a);
  if p_on then
    update public.settings set value = case when bn = '' then 'অ্যাপের রক্ষণাবেক্ষণের কাজ চলছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' else bn end where key = 'mnt_bn';
    update public.settings set value = case when en = '' then 'The app is under maintenance. Please try again a little later.' else en end where key = 'mnt_en';
    update public.settings set value = private.clock()::text where key = 'mnt_at';
  end if;
  update public.settings set value = case when p_on then 'true' else 'false' end where key = 'mnt_on';
  insert into public.activity_log (user_id, who, role, action, details)
  values (a.user_id, a.display_name, a.role, 'maint_set', case when p_on then 'রক্ষণাবেক্ষণ চালু' else 'রক্ষণাবেক্ষণ বন্ধ' end);
end $$;

-- ---------- সাময়িক স্থগিত ----------
-- মেয়াদ শেষ হওয়া স্থগিত চালু (লগইনের সময় ও প্রতি ঘণ্টায়)
create or replace function private.sus_expire() returns int
language plpgsql security definer set search_path = '' as $$
declare n int; r record;
begin
  for r in update public.suspensions set lifted_at = private.clock(), lifted_how = 'সময় শেষে নিজে থেকে চালু'
            where lifted_at is null and until <= private.clock() returning user_id loop
    insert into public.activity_log (user_id, who, role, action, details)
    select r.user_id, 'সিস্টেম', 'system', 'sus_auto', coalesce(p.display_name, '') || ' — স্থগিতের সময় শেষ' from public.profiles p where p.user_id = r.user_id;
  end loop;
  update public.profiles set suspended_until = null, suspend_reason = '' where suspended_until <= private.clock();
  get diagnostics n = row_count;
  return n;
end $$;

-- p_until = শেষ দিন (সেই দিনের শেষে, বাংলাদেশ সময়, নিজে থেকে চালু)
create or replace function public.suspend_set(p_user uuid, p_reason text, p_until date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); u public.profiles;
        why text := left(trim(regexp_replace(coalesce(p_reason, ''), '^[=+@\-]+', '')), 200);
        till timestamptz;
begin
  perform private.need_admin(a);
  select * into u from public.profiles where user_id = p_user for update;
  if u.user_id is null then perform private.fail('ব্যবহারকারী পাওয়া যায়নি'); end if;
  if u.role = 'admin' then perform private.fail('অ্যাডমিনকে স্থগিত করা যাবে না'); end if;
  if why = '' then perform private.fail('কারণ লিখুন'); end if;
  if p_until is null then perform private.fail('শেষ তারিখ দিন'); end if;
  till := (p_until + 1)::timestamp at time zone 'Asia/Dhaka';
  if till <= private.clock() then perform private.fail('শেষ তারিখ আজ বা পরের কোনো দিন হতে হবে'); end if;
  if till - private.clock() > interval '366 days' then perform private.fail('সর্বোচ্চ ১ বছরের জন্য স্থগিত করা যায়'); end if;
  update public.suspensions set lifted_at = private.clock(), lifted_how = 'নতুন স্থগিতে বদল' where user_id = p_user and lifted_at is null;
  insert into public.suspensions (user_id, reason, until, by_name, at) values (p_user, why, till, a.display_name, private.clock());
  update public.profiles set suspended_until = till, suspend_reason = why where user_id = p_user;
  perform private.kill_sessions(p_user, null, 'suspended');
  insert into public.activity_log (user_id, who, role, action, details)
  values (a.user_id, a.display_name, a.role, 'sus_set', u.display_name || ' — ' || private.sus_day(till) || ' পর্যন্ত: ' || why);
  return jsonb_build_object('until', private.sus_day(till));
end $$;

create or replace function public.suspend_lift(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); u public.profiles;
begin
  perform private.need_admin(a);
  perform private.sus_expire();
  select * into u from public.profiles where user_id = p_user for update;
  if u.user_id is null or u.suspended_until is null then perform private.fail('এই সদস্য স্থগিত নেই'); end if;
  update public.suspensions set lifted_at = private.clock(), lifted_how = 'হাতে চালু (' || a.display_name || ')' where user_id = p_user and lifted_at is null;
  update public.profiles set suspended_until = null, suspend_reason = '' where user_id = p_user;
  insert into public.activity_log (user_id, who, role, action, details)
  values (a.user_id, a.display_name, a.role, 'sus_lift', u.display_name);
end $$;

-- ---------- ডিভাইস (অ্যাডমিন) ----------
create or replace function public.sessions_of(p_user uuid)
returns table (id uuid, device text, login_at timestamptz, last_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin
  perform private.need_admin(a);
  return query
    select s.id, coalesce(d.device, ''), s.created_at, coalesce(s.updated_at, s.created_at)
      from auth.sessions s left join private.session_devices d on d.session_id = s.id
     where s.user_id = p_user order by coalesce(s.updated_at, s.created_at) desc;
end $$;

-- p_sid = null হলে সব ডিভাইস
create or replace function public.session_kill(p_user uuid, p_sid uuid default null) returns int
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); n int; u public.profiles;
begin
  perform private.need_admin(a);
  select * into u from public.profiles where user_id = p_user;
  if u.user_id is null then perform private.fail('ব্যবহারকারী পাওয়া যায়নি'); end if;
  if p_sid is null then
    n := private.kill_sessions(p_user, null, 'reset');
  else
    if not exists (select 1 from auth.sessions where id = p_sid and user_id = p_user) then
      perform private.fail('এই ডিভাইস আগেই বের হয়ে গেছে, রিফ্রেশ করুন');
    end if;
    delete from auth.sessions where id = p_sid;
    insert into private.kicks (session_id, user_id, reason) values (p_sid, p_user, 'reset')
      on conflict (session_id) do update set reason = 'reset', at = now();
    delete from private.session_devices where session_id = p_sid;
    n := 1;
  end if;
  insert into public.activity_log (user_id, who, role, action, details)
  values (a.user_id, a.display_name, a.role, 'sess_kill', u.display_name || case when p_sid is null then ' — সব ডিভাইস' else ' — একটি ডিভাইস' end);
  return n;
end $$;

-- ---------- টোকেন হুক (Supabase ড্যাশবোর্ড → Authentication → Hooks → Customize Access Token) ----------
-- প্রতিটি নতুন টোকেনের আগে Supabase Auth এটা ডাকে।
--   • বন্ধ বা স্থগিত অ্যাকাউন্ট: কোনো টোকেন নয় (রিফ্রেশও নয়), তাই হাতে থাকা লগইন সর্বোচ্চ ১ ঘণ্টায় শেষ
--   • পাসওয়ার্ডে লগইন: শুধু অ্যাপের লগইন (Edge Function) দেওয়া এক মিনিটের টিকিট থাকলে
--   • 2FA কোড (totp) ও টোকেন নবায়ন চলবে; ইমেইল লিংক, OTP ইত্যাদি বন্ধ
create or replace function public.uif_token_hook(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := nullif(event->>'user_id', '')::uuid; m text := coalesce(event->>'authentication_method', ''); p public.profiles;
begin
  select * into p from public.profiles where user_id = uid;
  if p.user_id is null or not p.active then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'login_required'));
  end if;
  if p.suspended_until > now() then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'suspended'));
  end if;
  if m = 'password' then
    delete from private.login_tickets where user_id = uid and at > now() - interval '1 minute';
    if not found then
      return jsonb_build_object('error', jsonb_build_object('http_code', 400, 'message', 'Invalid login credentials'));
    end if;
  elsif m not in ('totp', 'token_refresh') then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'not_allowed'));
  end if;
  return jsonb_build_object('claims', event->'claims');
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.uif_token_hook(jsonb) from public, anon, authenticated, service_role;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.uif_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.app_status(), public.maint_set(boolean, text, text), public.suspend_set(uuid, text, date),
  public.suspend_lift(uuid), public.sessions_of(uuid), public.session_kill(uuid, uuid) from public, anon;
grant execute on function public.maint_set(boolean, text, text), public.suspend_set(uuid, text, date),
  public.suspend_lift(uuid), public.sessions_of(uuid), public.session_kill(uuid, uuid) to authenticated;
grant execute on function public.app_status() to anon, authenticated;
