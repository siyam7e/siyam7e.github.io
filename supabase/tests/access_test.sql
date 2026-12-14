-- লগইন, 2FA, রক্ষণাবেক্ষণ, স্থগিত, ডিভাইস ও লগইন ইতিহাসের পরীক্ষা (সময় ১০ মার্চ ২০২৬, ঢাকা)
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema t;
grant usage on schema t to authenticated, anon, service_role, supabase_auth_admin;
create function t.must_fail(label text, sql text, want text default '') returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'FAIL [%]: চলে গেল, কিন্তু আটকানো উচিত ছিল', label;
exception when others then
  if sqlerrm like 'FAIL [%' then raise; end if;
  if want <> '' and position(want in sqlerrm) = 0 then raise exception 'FAIL [%]: ভুল কারণে আটকেছে: %', label, sqlerrm; end if;
end $$;
create function t.eq(label text, got numeric, want numeric) returns void language plpgsql as $$
begin if got is distinct from want then raise exception 'FAIL [%]: পাওয়া গেল %, হওয়া উচিত %', label, got, want; end if; end $$;
create function t.is(label text, got text, want text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception 'FAIL [%]: পাওয়া গেল %, হওয়া উচিত %', label, got, want; end if; end $$;
create function t.who(u text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, false), set_config('request.jwt.claim.aal', aal, false) $$;
-- পরীক্ষার জন্য ভেতরের অবস্থা দেখা (owner হিসেবে)
create function t.sessions(u uuid) returns int language sql security definer as $$ select count(*)::int from auth.sessions where user_id = u $$;
create function t.hist(u uuid, k text) returns int language sql security definer as $$ select count(*)::int from login_history where user_id = u and kind = k $$;
create function t.setting(k text) returns text language sql security definer as $$ select value from settings where key = k $$;
create function t.sus_open(u uuid) returns int language sql security definer as $$ select count(*)::int from suspensions where user_id = u and lifted_at is null $$;
create function t.sus_how(u uuid) returns text language sql security definer as $$ select lifted_how from suspensions where user_id = u order by id desc limit 1 $$;
create function t.sus_prev(u uuid) returns text language sql security definer as $$ select lifted_how from suspensions where user_id = u order by id desc offset 1 limit 1 $$;
create function t.until(u uuid) returns timestamptz language sql security definer as $$ select suspended_until from profiles where user_id = u $$;
grant execute on all functions in schema t to authenticated, anon, service_role, supabase_auth_admin;

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a', 'a@uif.invalid'), ('00000000-0000-0000-0000-00000000000b', 'b@uif.invalid'),
 ('00000000-0000-0000-0000-00000000000c', 'c@uif.invalid');
insert into members (id, name, shares) values ('M-01','অ্যাডমিন',0), ('M-02','বীণা',2), ('M-03','চন্দন',1);
insert into profiles (user_id, member_id, display_name, username, role, active, must_change_pw) values
 ('00000000-0000-0000-0000-00000000000a','M-01','অ্যাডমিন','admin','admin',true,false),
 ('00000000-0000-0000-0000-00000000000b','M-02','বীণা','bina','member',true,false),
 ('00000000-0000-0000-0000-00000000000c','M-03','চন্দন','chan','cashier',true,false);
insert into private.legacy_passwords (user_id, kind, iters, salt, hash) values
 ('00000000-0000-0000-0000-00000000000b', 's2', 1500, 'abc', repeat('a', 64));
select set_config('uif.now', '2026-03-10 12:00+06', false);

-- ===================== ১. অ্যাডমিনের 2FA =====================
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000a');
select t.eq('2FA ছাড়া অ্যাডমিন দেখতে পারেন', (select count(*) from members), 3);
select t.must_fail('2FA ছাড়া অ্যাডমিন বদলাতে পারেন না', $q$select member_add('হাসান', 1)$q$, 'must_2fa');
select t.must_fail('2FA ছাড়া রক্ষণাবেক্ষণও নয়', $q$select maint_set(true)$q$, 'must_2fa');
reset role;
set role service_role;
select t.is('লগইনে জানায়: 2FA চালু করতে হবে', srv_login_gate('admin', '1.1.1.1')->>'mfa', 'setup');
select t.is('সদস্যের 2FA লাগে না', srv_login_gate('bina', '1.1.1.1')->>'mfa', null);
select t.is('পুরনো s2 পাসওয়ার্ডের ধরন', srv_login_gate('bina', '1.1.1.1')->'legacy'->>'kind', 's2');
select t.is('পুরনো s2 পাসওয়ার্ডের বার', srv_login_gate('bina', '1.1.1.1')->'legacy'->>'iters', '1500');
reset role;
insert into auth.mfa_factors (user_id) values ('00000000-0000-0000-0000-00000000000a');
-- অন্য ফোনের জন্য চালু হয়নি এমন চাবি গোনা হয় না
insert into auth.mfa_factors (user_id, status) values ('00000000-0000-0000-0000-00000000000b', 'unverified');
set role service_role;
select t.is('লগইনে জানায়: 2FA কোড লাগবে', srv_login_gate('admin', '1.1.1.1')->>'mfa', 'need');
select t.is('কোড ছাড়া Edge Function-এ আটকানো', srv_access('00000000-0000-0000-0000-00000000000a', 'aal1')->>'block', 'need_2fa');
select t.is('কোড দিলে Edge Function-এ চলবে', srv_access('00000000-0000-0000-0000-00000000000a', 'aal2')->>'block', null);
reset role;
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000a', 'aal1');
select t.eq('কোড না দিলে অ্যাডমিন কিছুই দেখেন না', (select count(*) from members), 0);
select t.must_fail('কোড না দিলে কাজ নয়', $q$select member_add('হাসান', 1)$q$, 'need_2fa');
select t.who('00000000-0000-0000-0000-00000000000a');
select t.eq('কোড দিলে দেখেন', (select count(*) from members), 3);
select t.is('কোড দিলে কাজ করেন', member_add('হাসান', 1), 'M-04');
select t.who('00000000-0000-0000-0000-00000000000b', 'aal1');
select t.eq('সদস্যের কোড লাগে না', (select count(*) from members), 4);

-- ===================== ২. রক্ষণাবেক্ষণ =====================
select t.who('00000000-0000-0000-0000-00000000000a');
select maint_set(true, '', '');
select t.is('রক্ষণাবেক্ষণ চালু', t.setting('mnt_on'), 'true');
select t.is('খালি বার্তায় স্বাভাবিক বার্তা', t.setting('mnt_bn'), 'অ্যাপের রক্ষণাবেক্ষণের কাজ চলছে। কিছুক্ষণ পর আবার চেষ্টা করুন।');
select t.eq('কখন চালু হলো লেখা', (t.setting('mnt_at') <> '')::int, 1);
select t.eq('অ্যাডমিন কাজ চালিয়ে যান', (select count(*) from members), 4);
-- সেটিং সরাসরি বদলে বন্ধ করা যায় না (শুধু maint_set)
update settings set value = 'false' where key = 'mnt_on';
select t.is('সরাসরি বদল হয়নি', t.setting('mnt_on'), 'true');
select t.who('00000000-0000-0000-0000-00000000000b');
select t.eq('সদস্য কিছু দেখেন না', (select count(*) from members), 0);
select t.must_fail('সদস্যের কাজ বন্ধ', $q$select my_dues()$q$, 'maint');
select t.who('00000000-0000-0000-0000-00000000000c');
select t.must_fail('ক্যাশিয়ারের কাজও বন্ধ', $q$select cash_position()$q$, 'maint');
reset role;
set role anon;
select t.eq('লগইন ছাড়াই অ্যাপ জানে রক্ষণাবেক্ষণ চলছে', (app_status()->>'maint')::boolean::int, 1);
select t.eq('বার্তাও পায়', (app_status()->>'bn' <> '')::int, 1);
reset role;
set role service_role;
select t.eq('লগইনে সদস্যকে বার্তা', (srv_login_gate('bina', '1.1.1.1')->'maint'->>'bn' <> '')::int, 1);
select t.is('অ্যাডমিনের লগইনে বাধা নেই', srv_login_gate('admin', '1.1.1.1')->>'maint', null);
select t.is('Edge Function-এও সদস্য আটকান', srv_access('00000000-0000-0000-0000-00000000000b', 'aal1')->>'block', 'maint');
reset role;
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000b');
select t.must_fail('সদস্য রক্ষণাবেক্ষণ বন্ধ করতে পারেন না', $q$select maint_set(false)$q$, 'maint');
select t.who('00000000-0000-0000-0000-00000000000a');
select maint_set(false);
select t.who('00000000-0000-0000-0000-00000000000b');
select t.eq('বন্ধ হলে সদস্য আবার দেখেন', (select count(*) from members), 4);
reset role;
set role anon;
select t.eq('অ্যাপ জানে রক্ষণাবেক্ষণ শেষ', (app_status()->>'maint')::boolean::int, 0);
reset role;

-- ===================== ৩. সাময়িক স্থগিত =====================
insert into auth.sessions (user_id) select '00000000-0000-0000-0000-00000000000b' from generate_series(1, 2);
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000c');
select t.must_fail('ক্যাশিয়ার স্থগিত করেন না', $q$select suspend_set('00000000-0000-0000-0000-00000000000b', 'কারণ', '2026-03-15')$q$, 'admin_only');
select t.who('00000000-0000-0000-0000-00000000000a');
select t.must_fail('অ্যাডমিন স্থগিত নয়', $q$select suspend_set('00000000-0000-0000-0000-00000000000a', 'কারণ', '2026-03-15')$q$, 'অ্যাডমিনকে');
select t.must_fail('কারণ লাগে', $q$select suspend_set('00000000-0000-0000-0000-00000000000b', '  ', '2026-03-15')$q$, 'কারণ লিখুন');
select t.must_fail('শুধু চিহ্ন কারণ নয়', $q$select suspend_set('00000000-0000-0000-0000-00000000000b', '==', '2026-03-15')$q$, 'কারণ লিখুন');
select t.must_fail('গতকাল নয়', $q$select suspend_set('00000000-0000-0000-0000-00000000000b', 'কারণ', '2026-03-09')$q$, 'আজ বা পরের');
select t.must_fail('এক বছরের বেশি নয়', $q$select suspend_set('00000000-0000-0000-0000-00000000000b', 'কারণ', '2027-03-11')$q$, 'সর্বোচ্চ ১ বছর');
select t.is('আজকের দিন পর্যন্ত চলে', suspend_set('00000000-0000-0000-0000-00000000000b', 'কারণ', '2026-03-10')->>'until', '10-03-2026');
select t.is('শেষ দিন দেখায়', suspend_set('00000000-0000-0000-0000-00000000000b', '=নিয়ম ভঙ্গ', '2026-03-15')->>'until', '15-03-2026');
select t.is('আগেরটা নতুন স্থগিতে বদল', t.sus_prev('00000000-0000-0000-0000-00000000000b'), 'নতুন স্থগিতে বদল');
select t.eq('চলতি স্থগিত একটিই', t.sus_open('00000000-0000-0000-0000-00000000000b'), 1);
select t.eq('শেষ সময় = ১৫ তারিখের শেষে (ঢাকা)', (t.until('00000000-0000-0000-0000-00000000000b') = '2026-03-16 00:00+06')::int, 1);
select t.eq('সব ডিভাইস থেকে বের', t.sessions('00000000-0000-0000-0000-00000000000b'), 0);
select t.eq('অ্যাডমিন স্থগিতের ইতিহাস দেখেন', (select count(*) from suspensions), 2);
select t.who('00000000-0000-0000-0000-00000000000b');
select t.eq('স্থগিত সদস্য কিছু দেখেন না', (select count(*) from members), 0);
select t.must_fail('স্থগিত সদস্যের কাজ বন্ধ', $q$select my_dues()$q$, 'suspended');
select t.eq('স্থগিতের ইতিহাস সদস্য দেখেন না', (select count(*) from suspensions), 0);
reset role;
set role service_role;
select t.is('লগইনে কারণ জানানো হয়', srv_login_gate('bina', '1.1.1.1')->'suspended'->>'reason', 'নিয়ম ভঙ্গ');
select t.is('লগইনে শেষ দিন জানানো হয়', srv_login_gate('bina', '1.1.1.1')->'suspended'->>'until', '15-03-2026');
reset role;
-- হাতে চালু
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000a');
select suspend_lift('00000000-0000-0000-0000-00000000000b');
select t.is('হাতে চালু লেখা', t.sus_how('00000000-0000-0000-0000-00000000000b'), 'হাতে চালু (অ্যাডমিন)');
select t.must_fail('স্থগিত না থাকলে চালু নয়', $q$select suspend_lift('00000000-0000-0000-0000-00000000000b')$q$, 'স্থগিত নেই');
select t.who('00000000-0000-0000-0000-00000000000b');
select t.eq('চালু হলে আবার দেখেন', (select count(*) from members), 4);
-- সময় শেষে নিজে থেকে চালু
select t.who('00000000-0000-0000-0000-00000000000a');
select suspend_set('00000000-0000-0000-0000-00000000000b', 'আবার', '2026-03-12');
select set_config('uif.now', '2026-03-12 23:59+06', false);
select t.who('00000000-0000-0000-0000-00000000000b');
select t.eq('শেষ দিনেও স্থগিত', (select count(*) from members), 0);
select set_config('uif.now', '2026-03-13 00:01+06', false);
select t.eq('পরের দিন নিজে থেকে চালু', (select count(*) from members), 4);
reset role;
set role service_role;
select t.is('লগইনের সময় স্থগিত বন্ধ হয়', srv_login_gate('bina', '1.1.1.1')->>'suspended', null);
reset role;
select t.is('ইতিহাসে সময় শেষে চালু', t.sus_how('00000000-0000-0000-0000-00000000000b'), 'সময় শেষে নিজে থেকে চালু');
select t.eq('প্রোফাইল পরিষ্কার', (t.until('00000000-0000-0000-0000-00000000000b') is null)::int, 1);
select set_config('uif.now', '2026-03-10 12:00+06', false);

-- ===================== ৪. ডিভাইস: সর্বোচ্চ ২টি, কারণ জানানো, অ্যাডমিনের তালিকা =====================
insert into auth.sessions (id, user_id, created_at, updated_at) values
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', now() - interval '3 days', now() - interval '3 days'),
 ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', now() - interval '2 days', now() - interval '1 hour'),
 ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000b', now(), now());
set role service_role;
select srv_login_record('bina', '1.1.1.1', true, '=Android ফোন', '10000000-0000-0000-0000-000000000003');
select t.eq('নতুন লগইনে সবচেয়ে পুরোনোটা বের', srv_trim_sessions('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000003'), 1);
reset role;
select t.eq('দুটি ডিভাইস থাকে', t.sessions('00000000-0000-0000-0000-00000000000b'), 2);
select t.eq('লগইন ইতিহাসে লেখা', t.hist('00000000-0000-0000-0000-00000000000b', 'login'), 1);
set role anon;
select t.is('বের হওয়া ডিভাইস কারণ জানে', kick_reason('10000000-0000-0000-0000-000000000001'), 'other_device');
select t.is('চালু ডিভাইসের কোনো কারণ নেই', kick_reason('10000000-0000-0000-0000-000000000003'), null);
reset role;
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000b');
select t.must_fail('সদস্য অন্যের ডিভাইস দেখেন না', $q$select * from sessions_of('00000000-0000-0000-0000-00000000000c')$q$, 'admin_only');
select t.eq('লগইন ইতিহাস সদস্য দেখেন না', (select count(*) from login_history), 0);
select t.who('00000000-0000-0000-0000-00000000000a');
select t.eq('অ্যাডমিন ডিভাইসের তালিকা দেখেন', (select count(*) from sessions_of('00000000-0000-0000-0000-00000000000b')), 2);
select t.is('ডিভাইসের নাম (চিহ্ন বাদে)', (select device from sessions_of('00000000-0000-0000-0000-00000000000b') limit 1), 'Android ফোন');
select t.eq('অ্যাডমিন লগইন ইতিহাস দেখেন', (select count(*) from login_history where kind = 'login'), 1);
select t.eq('একটি ডিভাইস বের', session_kill('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000002'), 1);
select t.must_fail('আগেই বের হওয়া ডিভাইস', $q$select session_kill('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000002')$q$, 'আগেই বের');
select t.eq('একটি বাকি', t.sessions('00000000-0000-0000-0000-00000000000b'), 1);
select t.eq('সব ডিভাইস বের', session_kill('00000000-0000-0000-0000-00000000000b'), 1);
reset role;
set role anon;
select t.is('অ্যাডমিন বের করলে কারণ', kick_reason('10000000-0000-0000-0000-000000000003'), 'reset');
reset role;
-- অনেকদিন ব্যবহার না হলে: অ্যাডমিন ৭ দিন, অন্যরা ৩০ দিন
insert into auth.sessions (id, user_id, created_at, updated_at) values
 ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', now() - interval '8 days', now() - interval '8 days'),
 ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', now() - interval '8 days', now() - interval '8 days'),
 ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000c', now() - interval '31 days', now() - interval '31 days');
select t.eq('পুরোনো সেশন বের (অ্যাডমিন ৮ দিন, ক্যাশিয়ার ৩১ দিন)', private.session_expire(), 2);
select t.eq('সদস্যের ৮ দিনের সেশন থাকে', t.sessions('00000000-0000-0000-0000-00000000000b'), 1);
select t.is('মেয়াদ শেষের কারণ', kick_reason('20000000-0000-0000-0000-000000000001'), 'expired');

-- ===================== ৫. দিনের প্রথম ব্যবহার =====================
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000b');
select ping();
select t.eq('লগইনের দিনেই আলাদা "ব্যবহার" নয়', t.hist('00000000-0000-0000-0000-00000000000b', 'use'), 0);
select t.who('00000000-0000-0000-0000-00000000000c');
select ping(); select ping();
select t.eq('দিনে একবারই লেখা', t.hist('00000000-0000-0000-0000-00000000000c', 'use'), 1);
select set_config('uif.now', '2026-03-11 09:00+06', false);
select ping();
select t.eq('পরের দিন আবার', t.hist('00000000-0000-0000-0000-00000000000c', 'use'), 2);
select set_config('uif.now', '2026-03-10 12:00+06', false);
reset role;
-- ৯০ দিনের পুরোনো ইতিহাস মোছে
insert into login_history (user_id, kind, at) values ('00000000-0000-0000-0000-00000000000c', 'login', '2026-03-10 12:00+06'::timestamptz - interval '91 days');
set role service_role;
select srv_login_record('chan', '1.1.1.1', true, 'ফোন', '30000000-0000-0000-0000-000000000001');
reset role;
select t.eq('৯০ দিনের পুরোনো মোছা', (select count(*) from login_history where at < '2025-12-10'), 0);

-- ===================== ৬. টোকেন হুক: অ্যাপের লগইন ছাড়া পাসওয়ার্ডে টোকেন নয় =====================
set role supabase_auth_admin;
select t.is('টিকিট ছাড়া পাসওয়ার্ডে নয়',
  uif_token_hook('{"user_id":"00000000-0000-0000-0000-00000000000b","authentication_method":"password","claims":{"aal":"aal1"}}')->'error'->>'message',
  'Invalid login credentials');
reset role;
set role service_role;
select srv_login_ticket('00000000-0000-0000-0000-00000000000b');
reset role;
set role supabase_auth_admin;
select t.is('টিকিট থাকলে টোকেন',
  uif_token_hook('{"user_id":"00000000-0000-0000-0000-00000000000b","authentication_method":"password","claims":{"aal":"aal1"}}')->'claims'->>'aal', 'aal1');
select t.eq('টিকিট একবারই চলে',
  (uif_token_hook('{"user_id":"00000000-0000-0000-0000-00000000000b","authentication_method":"password","claims":{}}') ? 'error')::int, 1);
select t.eq('টোকেন নবায়ন চলে',
  (uif_token_hook('{"user_id":"00000000-0000-0000-0000-00000000000b","authentication_method":"token_refresh","claims":{}}') ? 'claims')::int, 1);
select t.eq('2FA কোড চলে',
  (uif_token_hook('{"user_id":"00000000-0000-0000-0000-00000000000a","authentication_method":"totp","claims":{}}') ? 'claims')::int, 1);
select t.is('ইমেইল লিংকে নয়',
  uif_token_hook('{"user_id":"00000000-0000-0000-0000-00000000000b","authentication_method":"magiclink","claims":{}}')->'error'->>'message', 'not_allowed');
reset role;
update profiles set suspended_until = now() + interval '1 day', suspend_reason = 'পরীক্ষা' where username = 'bina';
set role supabase_auth_admin;
select t.is('স্থগিত হলে নবায়নও নয়',
  uif_token_hook('{"user_id":"00000000-0000-0000-0000-00000000000b","authentication_method":"token_refresh","claims":{}}')->'error'->>'message', 'suspended');
reset role;
update profiles set suspended_until = null, suspend_reason = '' where username = 'bina';
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000a');
select user_set_active('00000000-0000-0000-0000-00000000000c', false);
reset role;
select t.eq('বন্ধ করলে ডিভাইস থেকে বের', t.sessions('00000000-0000-0000-0000-00000000000c'), 0);
set role supabase_auth_admin;
select t.is('বন্ধ অ্যাকাউন্টে টোকেন নয়',
  uif_token_hook('{"user_id":"00000000-0000-0000-0000-00000000000c","authentication_method":"token_refresh","claims":{}}')->'error'->>'message', 'login_required');
reset role;

-- ===================== ৭. কে কোন ফাংশন ডাকতে পারেন =====================
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000b');
select t.must_fail('সদস্য টোকেন হুক ডাকেন না', $q$select uif_token_hook('{}')$q$, 'permission denied');
select t.must_fail('সদস্য লগইন-গেট ডাকেন না', $q$select srv_login_gate('admin','1')$q$, 'permission denied');
select t.must_fail('সদস্য টিকিট বানান না', $q$select srv_login_ticket('00000000-0000-0000-0000-00000000000b')$q$, 'permission denied');
select t.must_fail('সদস্য ডিভাইস ছাঁটেন না', $q$select srv_trim_sessions('00000000-0000-0000-0000-00000000000a', null)$q$, 'permission denied');
select t.must_fail('সদস্য ভেতরের ফাংশন ডাকেন না', $q$select private.session_expire()$q$, 'permission denied');
reset role;
set role anon;
select t.must_fail('লগইন ছাড়া রক্ষণাবেক্ষণ বদল নয়', $q$select maint_set(false)$q$, 'permission denied');
select t.must_fail('লগইন ছাড়া স্থগিত নয়', $q$select suspend_lift('00000000-0000-0000-0000-00000000000b')$q$, 'permission denied');
reset role;
set role service_role;
select t.must_fail('সার্ভারও টোকেন হুক ডাকে না', $q$select uif_token_hook('{}')$q$, 'permission denied');
reset role;

select 'লগইন, 2FA, রক্ষণাবেক্ষণ ও স্থগিতের সব পরীক্ষা পাস ✅';
