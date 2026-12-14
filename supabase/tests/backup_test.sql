-- স্বয়ংক্রিয় ব্যাকআপের পরীক্ষা: কী যায়, কী যায় না, ফল জানানো, না এলে অ্যাডমিনকে খবর
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema t;
grant usage on schema t to authenticated;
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
create function t.has(label text, got text, part text) returns void language plpgsql as $$
begin if got is null or position(part in got) = 0 then raise exception 'FAIL [%]: "%"-এ "%" নেই', label, got, part; end if; end $$;
create function t.who(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
create function t.at(ts text) returns void language sql as $$ select set_config('uif.now', ts, false) $$;
-- কোনো শিরোনামের বার্তা কয়টি (কারও জন্য)
create function t.n(title_like text, who uuid default null) returns int language sql as $$
  select count(*)::int from notifications where title like title_like and (who is null or who = any (recipients)) $$;
grant usage on schema t to service_role;
grant execute on all functions in schema t to service_role;

insert into auth.users (id, email, encrypted_password) values
 ('00000000-0000-0000-0000-00000000000a', 'a@uif.invalid', '$2a$10$hash_a'), ('00000000-0000-0000-0000-00000000000b', 'b@uif.invalid', '$2a$10$hash_b');
insert into auth.identities (user_id, provider_id, provider, identity_data)
select id, id::text, 'email', jsonb_build_object('sub', id, 'email', email) from auth.users;
insert into members (id, name, shares, active) values ('M-01','অ্যাডমিন',0,true), ('M-02','বীণা',2,true);
insert into profiles (user_id, member_id, display_name, username, role, active, must_change_pw) values
 ('00000000-0000-0000-0000-00000000000a','M-01','অ্যাডমিন','admin','admin',true,false),
 ('00000000-0000-0000-0000-00000000000b','M-02','বীণা','bina','member',true,false);
insert into auth.mfa_factors (user_id) select user_id from profiles where role = 'admin';
insert into push_devices (token, user_id) values ('tokB_bbbbbbbbbbbbbbbbbbbbbbbbb', '00000000-0000-0000-0000-00000000000b');
insert into private.login_attempts (username, ip, ok) values ('bina', '1.1.1.1', false);
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''

-- ===================== ১. কে ডাকতে পারেন =====================
set role authenticated; select t.who(:A);
select t.must_fail('অ্যাডমিনও সরাসরি ডাটা নিতে পারেন না', 'select srv_backup_dump()', 'permission denied');
select t.must_fail('চাবির হ্যাশও নয়', 'select srv_backup_key_hash()', 'permission denied');
select t.must_fail('চাবি বানানো শুধু SQL Editor-এ', 'select private.backup_key_new()', 'permission denied');
select t.is('অ্যাডমিন অবস্থা দেখেন', (backup_status()->>'on'), 'false');
select t.who(:B);
select t.must_fail('সদস্য অবস্থা দেখেন না', 'select backup_status()', 'admin_only');
reset role;

-- ===================== ২. কী যায়, কী যায় না =====================
set role service_role;
create temp table d as select srv_backup_dump() j;
reset role;
select t.is('অ্যাপের নাম', (select j->>'app' from d), 'UIF');
select t.is('আগে লগইনের ব্যবহারকারী', (select j->'order'->>0 from d), 'auth.users');
select t.eq('সদস্য', (select (j->'counts'->>'public.members')::int from d), 2);
select t.eq('সংখ্যা ও সারি মেলে', (select jsonb_array_length(j->'tables'->'public.profiles') from d), 2);
select t.is('পাসওয়ার্ডের হ্যাশ JSON-এ আছে (ফেরত আনার জন্য)', (select j->'tables'->'auth.users'->0->>'encrypted_password' from d), '$2a$10$hash_a');
select t.is('গোপন তালিকায় হ্যাশের টেবিল', (select (j->'secret')::text from d), '["auth.users", "auth.identities", "private.legacy_passwords", "private.job_state"]');
select t.eq('ফোনের টোকেন যায় না', (select count(*) from d where j->'tables' ? 'public.push_devices'), 0);
select t.eq('2FA-এর চাবি যায় না', (select count(*) from d where j->'tables' ? 'auth.mfa_factors'), 0);
select t.eq('লগইনের চেষ্টা যায় না', (select count(*) from d where j->'tables' ? 'private.login_attempts'), 0);
select t.eq('সেশন যায় না', (select count(*) from d where j->'tables' ? 'auth.sessions'), 0);
select t.eq('পুশের গোপন সংকেত যায় না', (select count(*) from d where j->'tables' ? 'private.push_cfg'), 0);
select t.eq('নোটিফিকেশন যায়', (select count(*) from d where j->'tables' ? 'public.notifications'), 1);
select t.eq('সদস্যের পুরো NID যায়', (select count(*) from d where j->'tables' ? 'public.member_nid'), 1);
set role service_role;
select t.is('Storage না থাকলে ছবির তালিকা খালি', srv_backup_files()::text, '[]');
reset role;

-- ===================== ৩. চাবি =====================
select t.eq('চাবি ৬৪ অক্ষর', length(private.backup_key_new()), 64);
select t.eq('এখানে শুধু হ্যাশ', (select count(*) from private.backup_cfg where k = 'key_hash' and length(v) = 64), 1);
create temp table k1 as select private.backup_key_new() k;
select t.is('নতুন চাবিতে পুরোনো বাতিল', srv_backup_key_hash(), (select encode(sha256(convert_to(k, 'UTF8')), 'hex') from k1));

-- ===================== ৪. ফল জানানো ও নজরদারি =====================
select t.is('চাবির পরপরই ঠিক আছে', private.backup_watch(), 'ঠিক আছে');
set role service_role;
select srv_backup_report(false, '{"err": "Drive ভরে গেছে", "try": 1}');
reset role;
select t.eq('প্রথম ব্যর্থতায় অ্যাডমিনকে', (select count(*) from notifications where title = '⚠️ ব্যাকআপ ব্যর্থ' and :A = any (recipients)), 1);
select t.eq('সদস্যকে নয়', (select count(*) from notifications where title like '⚠️ ব্যাকআপ%' and :B = any (recipients)), 0);
set role service_role;
select srv_backup_report(false, '{"err": "আবার", "try": 2}');
reset role;
select t.eq('দ্বিতীয় চেষ্টায় আবার খবর নয়', (select count(*) from notifications where grp = 'backup'), 1);
select t.has('কারণ লেখা', (select body from notifications where grp = 'backup'), 'Drive ভরে গেছে');
set role service_role;
select srv_backup_report(true, '{"files": 3, "size": 1200, "err": "১টি ছবি কপি হয়নি"}');
reset role;
set role authenticated; select t.who(:A);
select t.eq('শেষ সফল ব্যাকআপ', (backup_status()->'last'->>'files')::int, 3);
select t.has('সতর্কতা দেখায়', backup_status()->'warn'->>'err', 'ছবি');
reset role;
-- ২৬ ঘণ্টা কিছু না এলে
update private.job_state set v = jsonb_set(v::jsonb, '{at}', to_jsonb(now() - interval '27 hours'))::text where k = 'backup_ok';
update private.backup_cfg set at = now() - interval '3 days';
delete from notifications;
select t.is('২৬ ঘণ্টা পর খবর', private.backup_watch(), 'জানানো হয়েছে');
select t.has('শেষ ব্যাকআপের সময়', (select body from notifications where grp = 'backup'), 'শেষ ব্যাকআপ');
select t.is('একই দিনে আবার নয়', private.backup_watch(), 'আগেই জানানো');
select private.hourly_run();
select t.is('ঘণ্টার কাজে আছে', (select ok::text from private.job_log where job = 'backup_watch' order by id desc limit 1), 'true');
set role service_role;
select srv_backup_report(true, '{}');
reset role;
select t.is('সফল হলে আবার ঠিক', private.backup_watch(), 'ঠিক আছে');

select 'ব্যাকআপের সব পরীক্ষা পাস ✅';
