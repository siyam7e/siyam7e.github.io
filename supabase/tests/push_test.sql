-- পুশ নোটিফিকেশন ও নোটিফিকেশন সেন্টারের পরীক্ষা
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
grant execute on all functions in schema t to authenticated, service_role;
grant usage on schema t to service_role, anon;
grant execute on all functions in schema t to anon;

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a', 'a@uif.invalid'), ('00000000-0000-0000-0000-00000000000b', 'b@uif.invalid'),
 ('00000000-0000-0000-0000-00000000000c', 'c@uif.invalid'), ('00000000-0000-0000-0000-00000000000e', 'e@uif.invalid');
insert into members (id, name, shares, active) values ('M-01','অ্যাডমিন',0,true), ('M-02','বীণা',2,true), ('M-03','চন্দন',1,true), ('M-05','ইমন',1,false);
insert into profiles (user_id, member_id, display_name, username, role, active, must_change_pw) values
 ('00000000-0000-0000-0000-00000000000a','M-01','অ্যাডমিন','admin','admin',true,false),
 ('00000000-0000-0000-0000-00000000000b','M-02','বীণা','bina','member',true,false),
 ('00000000-0000-0000-0000-00000000000c','M-03','চন্দন','chan','cashier',true,false),
 ('00000000-0000-0000-0000-00000000000e','M-05','ইমন','emon','member',false,false);
insert into auth.mfa_factors (user_id) select user_id from profiles where role = 'admin';
select t.at('2026-03-10 12:00+06');
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
\set C '''00000000-0000-0000-0000-00000000000c'''
\set TA '''tokA_aaaaaaaaaaaaaaaaaaaaaaaaa'''
\set TB '''tokB_bbbbbbbbbbbbbbbbbbbbbbbbb'''
\set TC '''tokC_ccccccccccccccccccccccccc'''

-- ===================== ১. ফোন নিবন্ধন =====================
set role anon;
select t.must_fail('লগইন ছাড়া নিবন্ধন নয়', 'select push_register(''tokX_xxxxxxxxxxxxxxxxxxxxxxx'')', 'permission denied');
reset role;
set role authenticated;
select t.who(:A); select push_register(:TA, 'Pixel 7');
select t.who(:B); select push_register(:TB, '=Samsung');
select t.who(:C); select push_register(:TC);
select t.must_fail('অদ্ভুত টোকেন নয়', 'select push_register(''ছোট'')', 'টোকেন সঠিক নয়');
select t.must_fail('সরাসরি টেবিলে লেখা নয়', 'insert into push_devices (token, user_id) values (''tokZ_zzzzzzzzzzzzzzzzzzzzz'', auth.uid())');
select t.eq('নিজের ডিভাইসই শুধু দেখা যায়', (select count(*) from push_devices), 1);
select t.who(:B);
select t.is('ডিভাইসের নামে সূত্র-চিহ্ন বাদ', (select device from push_devices), 'Samsung');
-- একজনের সর্বোচ্চ ৫টি: ৬ষ্ঠটি দিলে সবচেয়ে পুরোনোটা বাদ
reset role;
update push_devices set created_at = now() - interval '1 day' where token = :TB;
set role authenticated; select t.who(:B);
select push_register('tokB' || g || '_bbbbbbbbbbbbbbbbbbbbbb') from generate_series(1, 5) g;
select t.eq('৫টির বেশি নয়', (select count(*) from push_devices), 5);
select t.eq('পুরোনোটা বাদ গেছে', (select count(*) from push_devices where token = :TB), 0);
select push_register(:TB);
-- একই ফোনে চন্দন লগইন করলে টোকেন চন্দনের হয়
select t.who(:C); select push_register('tokB1_bbbbbbbbbbbbbbbbbbbbbb');
reset role;
select t.is('একই ফোনে অন্যজন লগইন: টোকেন তাঁর', (select user_id::text from push_devices where token = 'tokB1_bbbbbbbbbbbbbbbbbbbbbb'), :C);
delete from push_devices where token like 'tokB_\__%' escape '\' or token = 'tokB1_bbbbbbbbbbbbbbbbbbbbbb';
delete from push_devices where token ~ '^tokB[0-9]';
select t.eq('এখন তিনজনের তিনটি', (select count(*) from push_devices), 3);

-- ===================== ২. সারি ও জাগানো =====================
select t.eq('ঠিকানা না থাকলে জাগানো হয় না', (select count(*) from net.calls), 0);
select t.must_fail('ভুল ঠিকানা নয়', 'select private.push_setup(''http://evil.example.com'')', 'Project URL');
select t.has('ঠিকানা বসানো', private.push_setup('https://abcd.supabase.co/'), 'functions/v1/push');
begin;
select private.notify(array[:A, :B]::uuid[], 'জমা যাচাই', 'আপনার জমা গৃহীত', 'pay', 'pay');
select private.notify(array[:B]::uuid[], 'আরেকটি', '', 'home', 'not');
commit;
select t.eq('প্রতিটি বার্তা সারিতে', (select count(*) from private.push_queue), 2);
select t.eq('এক লেনদেনে একবারই জাগানো', (select count(*) from net.calls), 1);
select t.is('জাগানোর ঠিকানা', (select url from net.calls), 'https://abcd.supabase.co/functions/v1/push');
select t.is('গোপন সংকেত যায়', (select headers->>'x-uif-push' from net.calls), (select v from private.push_cfg where k = 'secret'));
select t.eq('গোপন সংকেত লম্বা', length((select v from private.push_cfg where k = 'secret')), 64);

-- ===================== ৩. পাঠানোর তালিকা =====================
set role authenticated; select t.who(:A);
select t.must_fail('সদস্য/অ্যাডমিন সারি নিতে পারেন না', 'select srv_push_batch()', 'permission denied');
select t.must_fail('গোপন সংকেত পড়া যায় না', 'select srv_push_secret()', 'permission denied');
reset role;
set role service_role;
select t.is('পুশ বন্ধ থাকলে কিছু নয়', srv_push_batch()::text, '[]');
reset role;
select t.eq('পুশ বন্ধ: সারি খালি করা', (select count(*) from private.push_queue where sent_at is null), 0);
update settings set value = '{"apiKey":"x","projectId":"p","messagingSenderId":"1","appId":"a"}' where key = 'fcm_cfg';
-- বীণা "জমা" পুশ বন্ধ করেছেন
set role authenticated; select t.who(:B); select push_prefs_set('{"pay": 0, "not": 1, "zzz": 0}');
reset role;
select t.is('শুধু জানা ধরন আর ০ রাখা', (select prefs::text from push_prefs), '{"pay": 0}');
select private.notify(array[:A, :B, :C]::uuid[], 'জমা এসেছে', 'x', 'pay', 'pay');
select private.notify(array[:B]::uuid[], 'সিস্টেম', 'x', '', 'sys');
set role service_role;
create temp table b1 as select srv_push_batch() j;
reset role;
select t.eq('দুটি বার্তা', (select jsonb_array_length(j) from b1), 2);
select t.is('জমা: বীণা বাদ', (select (x->'tokens')::text from b1, jsonb_array_elements(j) x where x->>'title' = 'জমা এসেছে'),
  '["tokA_aaaaaaaaaaaaaaaaaaaaaaaaa", "tokC_ccccccccccccccccccccccccc"]');
select t.is('সিস্টেম বার্তা সবসময় যায়', (select (x->'tokens')::text from b1, jsonb_array_elements(j) x where x->>'title' = 'সিস্টেম'),
  '["tokB_bbbbbbbbbbbbbbbbbbbbbbbbb"]');
select t.is('পাতা না থাকলে home', (select x->>'page' from b1, jsonb_array_elements(j) x where x->>'title' = 'সিস্টেম'), 'home');
select t.has('ট্যাগ', (select x->>'tag' from b1, jsonb_array_elements(j) x where x->>'title' = 'সিস্টেম'), 'sys-');
set role service_role;
select t.is('নেওয়া বার্তা আবার আসে না', srv_push_batch()::text, '[]');
reset role;
-- অ্যাডমিন "জমা" লক করলে বীণাও পান
set role authenticated; select t.who(:B);
select t.must_fail('লক শুধু অ্যাডমিন', 'select nf_lock_set(array[''pay''])', 'admin_only');
select t.who(:A); select nf_lock_set(array['pay', 'zzz']);
reset role;
select t.is('লক শুধু জানা ধরন', (select value from settings where key = 'nf_lock'), '{"pay": 1}');
select private.notify(array[:B]::uuid[], 'জমা লক', 'x', 'pay', 'pay', null, 'g1');
-- স্থগিত ও নিষ্ক্রিয়রা পান না
update profiles set suspended_until = '2026-03-20 00:00+06' where user_id = :C;
select private.notify(array[:C]::uuid[], 'স্থগিত', 'x', 'home', 'msg');
set role service_role;
create temp table b2 as select srv_push_batch() j;
reset role;
select t.is('লক করা ধরন বীণাও পান', (select (x->'tokens')::text from b2, jsonb_array_elements(j) x where x->>'title' = 'জমা লক'), '["tokB_bbbbbbbbbbbbbbbbbbbbbbbbb"]');
select t.is('দলের নামই ট্যাগ', (select x->>'tag' from b2, jsonb_array_elements(j) x where x->>'title' = 'জমা লক'), 'g1');
select t.eq('স্থগিতের ফোনে নয়', (select count(*) from b2, jsonb_array_elements(j) x where x->>'title' = 'স্থগিত'), 0);
select t.is('কারণ লেখা', (select info from private.push_queue q join notifications n on n.id = q.notification_id where n.title = 'স্থগিত'), 'কোনো ডিভাইস নেই');
update profiles set suspended_until = null where user_id = :C;

-- ===================== ৪. ফল জানানো =====================
set role service_role;
select srv_push_done(jsonb_build_array(
  jsonb_build_object('nid', (select (x->>'nid')::bigint from b1, jsonb_array_elements(j) x where x->>'title' = 'জমা এসেছে'), 'sent', 1, 'bad', jsonb_build_array('tokC_ccccccccccccccccccccccccc')),
  jsonb_build_object('nid', (select (x->>'nid')::bigint from b1, jsonb_array_elements(j) x where x->>'title' = 'সিস্টেম'), 'sent', 0, 'err', 'FCM 503')));
reset role;
select t.eq('বাতিল টোকেন মোছা', (select count(*) from push_devices where token = :TC), 0);
select t.eq('পাঠানো চিহ্নিত', (select devices from private.push_queue q join notifications n on n.id = q.notification_id where n.title = 'জমা এসেছে'), 1);
select t.eq('ব্যর্থটি আবার চেষ্টার জন্য খোলা', (select count(*) from private.push_queue q join notifications n on n.id = q.notification_id
   where n.title = 'সিস্টেম' and sent_at is null and claimed_at is null), 1);
-- ৫ বার ব্যর্থ হলে আর নয়
update private.push_queue set tries = 5 where notification_id = (select id from notifications where title = 'সিস্টেম');
set role service_role;
select t.eq('৫ বারের পর আর নয়', (select count(*) from jsonb_array_elements(srv_push_batch()) x where x->>'title' = 'সিস্টেম'), 0);
reset role;

-- ===================== ৫. ঘণ্টার কাজ: আটকে থাকা বার্তা =====================
delete from net.calls;
select t.is('বাকি নেই', private.push_retry(), 'বাকি নেই');
select private.notify(array[:A]::uuid[], 'আটকে', 'x', 'home', 'msg');
update private.push_queue set at = now() - interval '5 minutes' where notification_id = (select id from notifications where title = 'আটকে');
delete from net.calls;
select set_config('uif.push_woke', '', false);
select t.has('আটকে থাকলে আবার জাগানো', private.push_retry(), 'জাগানো হয়েছে');
select t.eq('জাগানোর অনুরোধ গেছে', (select count(*) from net.calls), 1);
select private.hourly_run();
select t.is('ঘণ্টার কাজে পুশ আছে', (select ok::text from private.job_log where job = 'push_retry' order by id desc limit 1), 'true');

-- ===================== ৬. নোটিফিকেশন সেন্টার =====================
set role authenticated; select t.who(:B);
select t.eq('নিজের বার্তা', (select count(*) from nf_list()), (select count(*) from notifications where :B = any (recipients)));
select t.eq('অপঠিত', nf_unread(), (select count(*) from notifications where :B = any (recipients)));
select nf_read(array[(select id from notifications where title = 'আরেকটি')]);
select t.eq('একটি পড়া', (select count(*) from nf_list() where is_read), 1);
select nf_read(array[(select id from notifications where title = 'আটকে')]);
select t.eq('অন্যের বার্তা পড়া চিহ্নিত হয় না', (select count(*) from notification_state), 1);
select nf_read();
select t.eq('সব পড়া', nf_unread(), 0);
select nf_hide(array[(select id from notifications where title = 'আরেকটি')]);
select t.eq('সরানোটা তালিকায় নেই', (select count(*) from nf_list() where title = 'আরেকটি'), 0);
select t.must_fail('সরাসরি অবস্থা লেখা নয়', 'insert into notification_state (user_id, notification_id) values (auth.uid(), 1)');
select t.who(:C);
select t.eq('অন্যের সরানো আমার তালিকায় প্রভাব ফেলে না', (select count(*) from nf_list() where title = 'জমা এসেছে'), 1);

-- ===================== ৭. অ্যাডমিনের বার্তা =====================
select t.must_fail('বার্তা শুধু অ্যাডমিন', 'select push_send(''হ্যালো'', ''বার্তা'')', 'admin_only');
select t.must_fail('সেটিং শুধু অ্যাডমিন', 'select push_cfg_set(''{}'', '''')', 'admin_only');
select t.who(:A);
select t.must_fail('খালি বার্তা নয়', 'select push_send('''', ''x'')', 'শিরোনাম');
select t.eq('সবাইকে (নিষ্ক্রিয় বাদ)', push_send('সভা', 'শুক্রবার সভা'), 3);
select t.eq('বাছাই করা সদস্য', push_send('বীণা', 'শুধু আপনাকে', array['M-02', 'M-05']), 1);
select t.must_fail('কেউ না থাকলে', 'select push_send(''x'', ''y'', array[''M-05''])', 'কাউকে');
select t.eq('পাঠানো তালিকা (আগের ২টি msg সহ)', (select count(*) from nf_sent()), 4);
select t.is('📢 চিহ্ন', (select title from nf_sent() where title like '📢%' order by id limit 1), '📢 সভা');
select nf_edit((select id from nf_sent() where title like '📢%' order by id limit 1), 'সভা বাতিল', 'এই সপ্তাহে নয়');
select t.is('লেখা বদল', (select body from nf_sent() where title like '📢%' order by id limit 1), 'এই সপ্তাহে নয়');
select t.must_fail('অন্য ধরনের বার্তা এডিট নয়', format('select nf_edit(%s, ''x'', ''y'')', (select id from notifications where title = 'জমা এসেছে')), 'পাওয়া যায়নি');
select nf_del((select id from nf_sent() where title like '📢%' order by id limit 1));
select t.eq('মোছা', (select count(*) from nf_sent()), 3);
-- Firebase সেটিং
select t.must_fail('অসম্পূর্ণ config নয়', 'select push_cfg_set(''{"apiKey":"x"}'', repeat(''a'', 87))', 'অসম্পূর্ণ');
select t.must_fail('ভুল VAPID নয়', 'select push_cfg_set(''{"apiKey":"x","projectId":"p","messagingSenderId":"1","appId":"a"}'', ''ছোট'')', 'VAPID');
select push_cfg_set('{"apiKey":"k","projectId":"uif-p","messagingSenderId":"1","appId":"a","evil":"x"}', repeat('B', 87));
reset role;
select t.is('অজানা ঘর বাদ', (select (value::jsonb ? 'evil')::text from settings where key = 'fcm_cfg'), 'false');
select t.eq('VAPID রাখা', length((select value from settings where key = 'fcm_vapid')), 87);
set role authenticated; select t.who(:A);
select t.is('স্বাস্থ্য', (select (push_health()->>'linked')), 'true');
select t.eq('কার কয়টি ডিভাইস', (select devices from push_stats() where name = 'বীণা'), 1);
select push_off();
reset role;
select t.is('পুশ বন্ধ', (select value from settings where key = 'fcm_cfg'), '');
set role authenticated; select t.who(:B);
update settings set value = '{}' where key = 'nf_lock';
select t.is('সেটিং সরাসরি বদলানো যায় না', (select value from settings where key = 'nf_lock'), '{"pay": 1}');
select push_unregister(:TB);
reset role;
select t.eq('লগআউটে টোকেন মোছা', (select count(*) from push_devices where token = :TB), 0);
-- মোছা বার্তার সারিও মোছে; পুরোনো বার্তা ছাঁটাই
update notifications set at = now() - interval '400 days' where title = 'আরেকটি';
select private.prune();
select t.eq('এক বছরের পুরোনো বার্তা মোছা', (select count(*) from notifications where title = 'আরেকটি'), 0);
select t.eq('সারি থেকেও', (select count(*) from private.push_queue q where not exists (select 1 from notifications n where n.id = q.notification_id)), 0);

select 'পুশের সব পরীক্ষা পাস ✅';
