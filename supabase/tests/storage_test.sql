-- পুরোনো রশিদের ছবি মোছার পরীক্ষা (৯.২১-এর rcClean)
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

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@uif.invalid'), ('00000000-0000-0000-0000-00000000000b', 'b@uif.invalid');
insert into members (id, name, shares, active) values ('M-01','অ্যাডমিন',0,true), ('M-02','বীণা',2,true);
insert into profiles (user_id, member_id, display_name, username, role, active, must_change_pw) values
 ('00000000-0000-0000-0000-00000000000a','M-01','অ্যাডমিন','admin','admin',true,false),
 ('00000000-0000-0000-0000-00000000000b','M-02','বীণা','bina','member',true,false);
insert into auth.mfa_factors (user_id) select user_id from profiles where role = 'admin';
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
create function t.pay(i text, st text, created text, verified text) returns void language sql as $$
  insert into payments (id, member_id, amount, sent_date, kind, year, month, status, created_at, verified_at, receipt)
  values (i, 'M-02', 1000, '01-01-2026', 'contribution', 2026, 0, st, created::timestamptz, verified::timestamptz, '1');
  insert into receipts (payment_id, member_id, path, sha256, size_bytes, created_at)
  values (i, 'M-02', 'r/' || i || '.jpg', md5(i) || md5(i), 100000, created::timestamptz) $$;
create function t.bd(i text, created text, mb int default 0) returns void language sql as $$
  insert into bank_deposits (id, entry_date, amount, created_at, receipt) values (i, created::date, 5000, created::timestamptz, '1');
  insert into receipts (payment_id, path, sha256, size_bytes, created_at)
  values (i, 'r/' || i || '.jpg', md5(i) || md5(i), greatest(mb * 1048576, 100000), created::timestamptz) $$;
create function t.gone(i text) returns boolean language sql as $$ select path is null from receipts where payment_id = i $$;
grant execute on all functions in schema t to service_role, authenticated;

select t.pay('P-OLD',  'approved', '2026-11-25 10:00+06', '2026-12-01 10:00+06');   -- সিদ্ধান্ত ১২ মাসের বেশি আগে
select t.pay('P-NEW',  'approved', '2027-05-25 10:00+06', '2027-06-01 10:00+06');
select t.pay('P-PEND', 'pending',  '2026-01-01 10:00+06', null);                     -- অপেক্ষায়: কখনো নয়
select t.pay('P-REJ',  'rejected', '2026-10-25 10:00+06', '2026-11-01 10:00+06');
select t.pay('P-LATE', 'approved', '2026-01-01 10:00+06', '2027-10-01 10:00+06');   -- পুরোনো আপলোড, কিন্তু সিদ্ধান্ত নতুন
select t.bd('BD-001', '2026-11-01 10:00+06');
-- অ্যাডমিন পুরো মুছে দেওয়া রিকোয়েস্ট
select t.pay('P-PURGE', 'cancelled', '2027-11-01 10:00+06', '2027-11-02 10:00+06');
update receipts set deleted_note = 'purge' where payment_id = 'P-PURGE';
delete from payments where id = 'P-PURGE';

-- ===================== ১. কে ডাকতে পারেন =====================
set role authenticated; select t.who(:B);
select t.must_fail('সদস্য অবস্থা দেখেন না', 'select storage_status()', 'admin_only');
select t.must_fail('মোছার তালিকা শুধু সার্ভার', 'select srv_trash_list()', 'permission denied');
select t.must_fail('নিজে বাছাই চালানো যায় না', 'select private.rc_clean()', 'permission denied');
reset role;

-- ===================== ২. রাত ৩টার আগে নয়, তারপর দিনে একবার =====================
select private.push_setup('https://abcd.supabase.co');
select t.at('2027-12-20 02:30+06');
select t.is('রাত ৩টার আগে নয়', private.rc_hourly(), 'কিছু নেই');
select t.is('কিছু মোছেনি', (select count(*)::text from receipts where path is null), '0');
select t.at('2027-12-20 03:30+06');
select t.has('রাত ৩টার পর', private.rc_hourly(), '4টি নতুন');
select t.is('১২ মাসের পুরোনো সিদ্ধান্ত: মোছা', t.gone('P-OLD')::text, 'true');
select t.is('"হয়নি" রিকোয়েস্টও ১২ মাস পর', t.gone('P-REJ')::text, 'true');
select t.is('পুরো মোছা রিকোয়েস্টের ফাইল', t.gone('P-PURGE')::text, 'true');
select t.is('নতুন: থাকে', t.gone('P-NEW')::text, 'false');
select t.is('অপেক্ষায়: থাকে', t.gone('P-PEND')::text, 'false');
select t.is('সিদ্ধান্তের সময় থেকে গোনা', t.gone('P-LATE')::text, 'false');
select t.is('ব্যাংক জমা: আপলোড থেকে ১২ মাস', t.gone('BD-001')::text, 'true');
select t.is('রিকোয়েস্টে x', (select receipt from payments where id = 'P-OLD'), 'x');
select t.is('ব্যাংক জমায় x', (select receipt from bank_deposits where id = 'BD-001'), 'x');
select t.has('কখন মুছেছে লেখা', (select deleted_note from receipts where payment_id = 'P-OLD'), 'মুছে গেছে 20-12-2027');
select t.is('পুরো মোছার চিহ্ন থাকে', (select deleted_note from receipts where payment_id = 'P-PURGE'), 'purge');
select t.eq('ছাপ থাকে (একই ছবি আবার ধরা পড়ে)', (select count(*) from receipts where payment_id = 'P-OLD' and sha256 <> ''), 1);
select t.eq('মোছার তালিকায় ৪টি ফাইল', (select count(*) from private.storage_trash), 4);
select t.is('Edge Function জাগানো', (select url from net.calls order by id desc limit 1), 'https://abcd.supabase.co/functions/v1/storage-clean');
select t.is('গোপন সংকেত সহ', (select headers->>'x-uif-push' from net.calls order by id desc limit 1), (select v from private.push_cfg where k = 'secret'));
select t.eq('লগে লেখা', (select count(*) from activity_log where action = 'rc_clean'), 1);
select t.has('একই দিনে আবার বাছাই নয়', private.rc_hourly(), '0টি নতুন');

-- ===================== ৩. Edge Function: ফাইল মোছা ও ফল =====================
set role service_role;
create temp table l1 as select srv_trash_list(3) j;
reset role;
select t.eq('একবারে সীমা মেনে', (select jsonb_array_length(j) from l1), 3);
select t.is('বাকেট', (select j->0->>'bucket' from l1), 'receipts');
set role service_role;
select srv_trash_done((select jsonb_path_query_array(j, '$[0 to 1]') from l1), (select jsonb_path_query_array(j, '$[2]') from l1), 'Storage 500');
reset role;
select t.eq('মোছা ফাইল তালিকা থেকে সরে', (select count(*) from private.storage_trash), 2);
select t.is('না পারলে কারণ', (select last_error from private.storage_trash where last_error <> ''), 'Storage 500');
update private.storage_trash set tries = 10 where last_error <> '';
set role service_role;
select t.eq('১০ বারের পর আর নয়', jsonb_array_length(srv_trash_list()), 1);
reset role;
set role authenticated; select t.who(:A);
select t.eq('অ্যাডমিন: আটকে থাকা', (storage_status()->>'stuck')::int, 1);
select t.eq('অ্যাডমিন: অপেক্ষায়', (storage_status()->>'waiting')::int, 1);
select t.eq('অ্যাডমিন: বাকি ছবি', (storage_status()->>'receipts')::int, 3);
reset role;
delete from private.storage_trash;

-- ===================== ৪. ৫০০ MB-এর সীমা =====================
select t.bd('BD-BIG', '2027-07-01 10:00+06', 250);                                       -- ব্যাংক জমা: সীমায় মোছে না
select t.pay('P-C1', 'approved', '2027-08-01 10:00+06', '2027-08-02 10:00+06');
select t.pay('P-C2', 'approved', '2027-09-01 10:00+06', '2027-09-02 10:00+06');
select t.pay('P-C3', 'pending',  '2027-07-01 10:00+06', null);
update receipts set size_bytes = 150 * 1048576 where payment_id in ('P-C1', 'P-C2', 'P-C3');
-- এখন মোট ≈ ২৫০ + ৪৫০ = ৭০০ MB → সবচেয়ে পুরোনো সাধারণ রশিদ আগে, ৫০০-এর নিচে না আসা পর্যন্ত
select t.at('2027-12-21 04:00+06');
select private.rc_hourly();
select t.is('সবচেয়ে পুরোনো আগে (জুনের সিদ্ধান্ত)', t.gone('P-NEW')::text, 'true');
select t.is('তারপর আগস্টের', t.gone('P-C1')::text, 'true');
select t.is('দ্বিতীয় পুরোনো', t.gone('P-C2')::text, 'true');
select t.is('অপেক্ষায় বড় ছবি থাকে', t.gone('P-C3')::text, 'false');
select t.is('ব্যাংক জমার বড় ছবি থাকে', t.gone('BD-BIG')::text, 'false');
select t.is('যথেষ্ট হলে থামে (অক্টোবরেরটা থাকে)', t.gone('P-LATE')::text, 'false');
select t.eq('এখন সীমার ভেতরে', (select (sum(size_bytes) <= 500 * 1048576)::int from receipts where path is not null), 1);
select t.is('কারণ: জায়গা', (select why from private.storage_trash where path = 'r/P-C1.jpg'), 'cap');

-- ===================== ৫. অ্যাডমিনের ব্যাংক জমা পুরো মোছা =====================
delete from private.storage_trash; delete from net.calls;
insert into bank_deposits (id, entry_date, amount, created_at, receipt, voided_at) values ('BD-X', '2027-12-01', 100, now(), '1', now());
insert into receipts (payment_id, path, sha256) values ('BD-X', 'r/BD-X.jpg', repeat('a', 64));
set role authenticated; select t.who(:A);
select t.is('মোছার পথ ফেরত', bank_deposit_purge('BD-X'), 'r/BD-X.jpg');
reset role;
select t.is('ফাইলও মোছার তালিকায়', (select why from private.storage_trash where path = 'r/BD-X.jpg'), 'purge');
select t.eq('সাথে সাথে জাগানো', (select count(*) from net.calls where url like '%storage-clean'), 1);

-- ===================== ৬. ঘণ্টার কাজে =====================
select t.at('2027-12-22 05:00+06');
select private.hourly_run();
select t.is('ঘণ্টার কাজে আছে', (select ok::text from private.job_log where job = 'rc_clean' order by id desc limit 1), 'true');

select 'রশিদের ছবি মোছার সব পরীক্ষা পাস ✅';
