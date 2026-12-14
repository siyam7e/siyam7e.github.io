-- টাকার হিসাবের নিয়মের পরীক্ষা (সার্ভার 9.21-এর মতো চলছে কিনা)।
-- local_stub.sql, sql/01–05 ও sql/10_money.sql চালানোর পর নতুন ডাটাবেসে চালান।
-- সময় বসানো হয় uif.now দিয়ে (শুধু স্থানীয় পরীক্ষায় কাজ করে)।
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
create function t.like(label text, got text, want text) returns void language plpgsql as $$
begin if got is null or got not like want then raise exception 'FAIL [%]: পাওয়া গেল "%", হওয়া উচিত "%"', label, got, want; end if; end $$;
-- কাকে দিয়ে চালানো হচ্ছে, আর এখন কয়টা বাজে
create function t.who(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
create function t.at(ts text) returns void language sql as $$ select set_config('uif.now', ts, false) $$;
grant execute on all functions in schema t to authenticated;
create table t.ids (k text primary key, v text);
grant all on t.ids to authenticated;

-- ---------- নমুনা ----------
-- অ্যাডমিন ও ক্যাশিয়ারের নাম ০ (জরিমানা হয় না); বীণা ১, চন্দন ২, ইমন ১ নাম
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a', 'a@uif.invalid'), ('00000000-0000-0000-0000-00000000000b', 'b@uif.invalid'),
 ('00000000-0000-0000-0000-00000000000c', 'c@uif.invalid'), ('00000000-0000-0000-0000-00000000000d', 'd@uif.invalid'),
 ('00000000-0000-0000-0000-00000000000e', 'e@uif.invalid');
insert into members (id, name, shares) values
 ('M-01','অ্যাডমিন',0), ('M-02','বীণা',1), ('M-03','চন্দন',2), ('M-04','দীপু',0), ('M-05','ইমন',1);
insert into profiles (user_id, member_id, display_name, username, role, active, must_change_pw) values
 ('00000000-0000-0000-0000-00000000000a','M-01','অ্যাডমিন','admin','admin',true,false),
 ('00000000-0000-0000-0000-00000000000b','M-02','বীণা','bina','member',true,false),
 ('00000000-0000-0000-0000-00000000000c','M-03','চন্দন','chan','member',true,false),
 ('00000000-0000-0000-0000-00000000000d','M-04','দীপু','dipu','cashier',true,false),
 ('00000000-0000-0000-0000-00000000000e','M-05','ইমন','emon','member',true,false);
-- অ্যাডমিনের 2FA চালু (না হলে অ্যাডমিন কিছু বদলাতে পারেন না)
insert into auth.mfa_factors (user_id) select user_id from profiles where role = 'admin';
insert into summary (key, value) values ('prev', 50000);
update settings set value = '[{"r":1000,"f":"2026-03","t":"2026-03"}]' where key = 'spr';   -- শুধু মার্চে নাম প্রতি ১,০০০ বিশেষ
insert into fine_runs (year, month, skipped) values (2025, 11, true);                     -- স্বয়ংক্রিয় জরিমানা আগে থেকেই চালু
insert into arrears (id, member_id, year, month, amount) values ('A1', 'M-03', 2025, 11, 2000);

-- ===================== ১. মাসের নির্ধারিত চাঁদা ও শেষ সময় =====================
select t.eq('জানুয়ারি: ২ নাম × ১,০০০', (private.mon_due('M-03', 0)).exp, 2000);
select t.eq('মার্চ: ২ নাম × (১,০০০ + ১,০০০)', (private.mon_due('M-03', 2)).exp, 4000);
select t.eq('মার্চের নিয়মিত অংশ', (private.mon_due('M-03', 2)).exp_reg, 2000);
select t.eq('শেষ সময় ৫ জানু সৌদি রাত ১২টা', extract(epoch from private.fn_dl(2026, 0) - '2026-01-05 21:00Z'::timestamptz), 0);
-- মালয়েশিয়া (+৮ ঘণ্টা = ৪৮০ মিনিট): নিজের দেশের রাত ১২টা = ৫ জানু ১৬:০০ UTC
select t.eq('মালয়েশিয়ার শেষ সময়', extract(epoch from private.own_dl(2026, 0, 480) - '2026-01-05 16:00Z'::timestamptz), 0);
-- বাংলাদেশ থেকে ক্যাশ (+৬ ঘণ্টা)
select t.eq('ক্যাশের শেষ সময়', extract(epoch from private.own_dl(2026, 0, 360) - '2026-01-05 18:00Z'::timestamptz), 0);
-- সৌদির চেয়ে পশ্চিমে (যেমন ইউরোপ) হলেও সৌদি রাত ১২টার পরে নয়
select t.eq('সৌদির পরে নয়', extract(epoch from private.own_dl(2026, 0, 60) - '2026-01-05 21:00Z'::timestamptz), 0);
select t.like('টাকার লেখা', private.tk(1234567), '১২,৩৪,৫৬৭ ৳');

-- ===================== ২. সদস্যের রিকোয়েস্ট (৩ জানুয়ারি) =====================
select t.at('2026-01-03 12:00+03');
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000b');
select t.eq('বকেয়া নেই, তাই একসাথে নয়', (my_dues()->>'all_together')::boolean::int, 0);
select t.must_fail('কম টাকা নয়', $q$select submit_payment('contribution',0,null,900,'03-01-2026','বিকাশ','1234')$q$, 'ঠিক 1000');
select t.must_fail('বেশি টাকা নয়', $q$select submit_payment('contribution',0,null,1500,'03-01-2026','বিকাশ','1234')$q$, 'সর্বোচ্চ 1000');
select t.must_fail('অতিরিক্ত চাঁদা অ্যাপ থেকে নয়', $q$select submit_payment('special',0,null,500,'03-01-2026','বিকাশ','1234')$q$, 'অতিরিক্ত চাঁদা');
select t.must_fail('ব্যাংকে রশিদ লাগে', $q$select submit_payment('contribution',0,null,1000,'03-01-2026','ব্যাংক',null)$q$, 'রশিদের ছবি');
insert into t.ids values ('b_jan', submit_payment('contribution', 0, null, 1000, '03-01-2026', 'বিকাশ', '1234', 180)->>'id');
select t.must_fail('একই মাসে দুবার নয়', $q$select submit_payment('contribution',0,null,1000,'03-01-2026','বিকাশ','1234')$q$, 'পূরণ হয়ে গেছে');
select t.must_fail('সদস্য জরিমানা বসাতে পারেন না', $q$select fine_add('M-03', 0, 200)$q$, 'admin_only');
select t.must_fail('সদস্য সময়ের কাজ চালাতে পারেন না', $q$select private.fine_auto_run()$q$, 'permission denied');
-- মার্চের চাঁদা (বিশেষসহ) আগেই দেওয়া যায়
insert into t.ids values ('b_mar', submit_payment('contribution', 2, null, 2000, '03-01-2026', 'বিকাশ', '1234', 180)->>'id');
select t.who('00000000-0000-0000-0000-00000000000a');
select t.must_fail('পেন্ডিং থাকলে হাতে এন্ট্রি নয়', $q$select contrib_set('M-02', 0, 500)$q$, 'যাচাইয়ের অপেক্ষায়');

-- মার্চ: ক্যাশিয়ার "জমা হয়েছে" → ১,০০০ চাঁদা + ১,০০০ বিশেষ; অ্যাডমিন "হয়নি" → দুটোই ফেরত
select t.who('00000000-0000-0000-0000-00000000000d');
select set_payment_status((select v from t.ids where k='b_mar'), 'approved');
select t.eq('মার্চে নিয়মিত ১,০০০', (select amount from contributions where member_id='M-02' and month=2), 1000);
select t.eq('মার্চে বিশেষ ১,০০০', (select sum(amount) from special_contributions where member_id='M-02' and voided_at is null), 1000);
select t.who('00000000-0000-0000-0000-00000000000a');
select set_payment_status((select v from t.ids where k='b_mar'), 'rejected');
select t.eq('হয়নি: চাঁদা ফেরত', (select count(*) from contributions where member_id='M-02' and month=2), 0);
select t.eq('হয়নি: বিশেষও বাতিল', (select count(*) from special_contributions where member_id='M-02' and voided_at is null), 0);
reset role;

-- বীণার জানুয়ারির রিকোয়েস্ট ৩ জানুয়ারি পাঠানো (সময়মতো)
update payments set created_at = '2026-01-03 09:00Z' where id = (select v from t.ids where k='b_jan');

-- ===================== ৩. ক্যাশ জমা দেরিতে (৬ জানুয়ারি রাত ১টা সৌদি) =====================
select t.at('2026-01-06 01:00+03');
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000d');
-- শেষ সময় পেরিয়ে গেছে, তাই ইমনের বকেয়া একসাথে
select t.must_fail('শেষ সময়ের পর মাস বাছাই নয়', $q$select cash_payment('M-05','contribution',0,null,1000)$q$, 'একসাথে');
insert into t.ids values ('e_cash', cash_payment('M-05', 'all', null, null, 1000)->>'id');
select t.eq('ক্যাশ সরাসরি জমা', (select amount from contributions where member_id='M-05' and month=0), 1000);
reset role;
update payments set created_at = '2026-01-05 22:00Z' where id = (select v from t.ids where k='e_cash');

-- ===================== ৪. স্বয়ংক্রিয় জরিমানা (৬ জানুয়ারি সকাল ১০টা সৌদি) =====================
select t.at('2026-01-06 10:00+03');
select t.eq('দুজনের জরিমানা', private.fine_auto_run(), 2);
select t.eq('দ্বিতীয়বার চলে না', private.fine_auto_run(), 0);
select t.eq('চন্দন: ২ নাম × ২০০', (select amount from fines where member_id='M-03' and month=0), 400);
select t.like('চন্দনের কারণ', (select reason from fines where member_id='M-03' and month=0), 'শেষ সময়ের মধ্যে পুরো চাঁদা আসেনি');
select t.eq('ইমন: দেরিতে ক্যাশ', (select amount from fines where member_id='M-05' and month=0), 200);
select t.like('ইমনের কারণে সময় লেখা', (select reason from fines where member_id='M-05' and month=0), 'ক্যাশ জমা হয়েছে ৬ জানুয়ারি ভোর ৪:০০-এ, শেষ সময় ছিল ৫ জানুয়ারি রাত ১২টা');
select t.eq('বীণা অপেক্ষায় (সময়মতো পাঠানো, যাচাই বাকি)', (select count(*) from fine_wait where member_id='M-02'), 1);
select t.eq('বীণার এখনো জরিমানা নেই', (select count(*) from fines where member_id='M-02'), 0);
select t.eq('চন্দনকে জানানো হয়েছে', (select count(*) from notifications where '00000000-0000-0000-0000-00000000000c' = any(recipients) and title like '%জরিমানা%'), 1);
select t.eq('অ্যাডমিনকে সারাংশ', (select count(*) from notifications where '00000000-0000-0000-0000-00000000000a' = any(recipients) and title like '%জানুয়ারি-এর জরিমানা'), 1);

-- ===================== ৫. যাচাই "হয়নি" → অপেক্ষা থেকে জরিমানা; পরে "জমা হয়েছে" → জরিমানা নিজে বাতিল =====================
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000d');
select set_payment_status((select v from t.ids where k='b_jan'), 'rejected');
reset role;
select t.eq('অপেক্ষার তালিকা থেকে জরিমানা', private.fn_wait_run(), 1);
select t.like('কারণ: যাচাইয়ে মেলেনি', (select reason from fines where member_id='M-02' and voided_at is null), 'সময়মতো পাঠানো রিকোয়েস্ট যাচাইয়ে মেলেনি%');
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000a');
select set_payment_status((select v from t.ids where k='b_jan'), 'approved');
select t.eq('জানুয়ারির চাঁদা জমা', (select amount from contributions where member_id='M-02' and month=0), 1000);
select t.eq('জরিমানা নিজে বাতিল', (select count(*) from fines where member_id='M-02' and voided_at is null), 0);
select t.eq('দোষ ছিল না', (select count(*) from fines where member_id='M-02' and no_fault), 1);
-- আবার "হয়নি" → জরিমানা ফিরে আসে (আগের বাতিলটি পেছনে পড়ে)
select set_payment_status((select v from t.ids where k='b_jan'), 'rejected');
select t.eq('জরিমানা আবার বসেছে', (select count(*) from fines where member_id='M-02' and voided_at is null), 1);
select t.eq('আগের বাতিল পেছনে', (select count(*) from fines where member_id='M-02' and superseded_at is not null), 1);

-- ===================== ৬. অ্যাডমিনের জরিমানা বাতিল আর ফেরে না =====================
select t.must_fail('কারণ ছাড়া বাতিল নয়', $q$select fine_void((select id from fines where member_id='M-03' and voided_at is null), 'না')$q$, 'কারণ লিখুন');
select fine_void((select id from fines where member_id='M-03' and voided_at is null), 'অসুস্থ ছিলেন, মাফ');
select t.eq('সবাই জানলেন', (select count(*) from notifications where title = '✅ জরিমানা বাতিল' and body like '%অসুস্থ%'), 2);
reset role;
select private.fn_recheck('M-03', 0);
select t.eq('অ্যাডমিনের বাতিল জরিমানা আর বসে না', (select count(*) from fines where member_id='M-03' and voided_at is null), 0);
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000a');
select t.must_fail('এক মাসে দুটি জরিমানা নয়', $q$select fine_add('M-02', 0, 200)$q$, 'আগেই একটি জরিমানা');
insert into t.ids values ('e_old', fine_add('M-05', null, 300));
select t.eq('পুরোনো জরিমানা (মাস ছাড়া)', (select count(*) from fines where member_id='M-05' and month is null), 1);

-- ===================== ৭. বকেয়া থাকলে সব একসাথে (৭ জানুয়ারি) =====================
select t.at('2026-01-07 12:00+03');
select t.who('00000000-0000-0000-0000-00000000000b');
-- বীণা: জানুয়ারি ১,০০০ + জরিমানা ২০০
select t.eq('বীণার মোট বকেয়া', (my_dues()->>'total')::int, 1200);
select t.must_fail('শুধু চাঁদা নয়', $q$select submit_payment('contribution',0,null,1000,'07-01-2026','বিকাশ','1234')$q$, 'একসাথে');
select t.must_fail('কম মোট নয়', $q$select submit_payment('all',null,null,1000,'07-01-2026','বিকাশ','1234')$q$, 'ঠিক 1200');
insert into t.ids values ('b_all', submit_payment('all', null, null, 1200, '07-01-2026', 'বিকাশ', '1234', 180)->>'id');
select t.eq('দুটি সারি এক দলে', (select count(*) from payments where group_id = (select v from t.ids where k='b_all')), 2);
select t.eq('সদস্য স্টাফের খবর দেখেন না', (select count(*) from notifications where title = '💸 নতুন রিকোয়েস্ট'), 0);
select t.who('00000000-0000-0000-0000-00000000000d');
select t.eq('ক্যাশিয়ারকে খবর', (select count(*) from notifications where title = '💸 নতুন রিকোয়েস্ট' and body like '%জানুয়ারি মাসের চাঁদা + জানুয়ারি মাসের জরিমানা%'), 1);
select set_payment_status((select v from t.ids where k='b_all'), 'approved');
select t.eq('দলের সব জমা', (select count(*) from payments where group_id = (select v from t.ids where k='b_all') and status='approved'), 2);
select t.eq('চাঁদা জমা', (select amount from contributions where member_id='M-02' and month=0), 1000);
select t.eq('জরিমানা পরিশোধিত', (select count(*) from fines where member_id='M-02' and voided_at is null and status='paid'), 1);

-- ===================== ৮. আগের বছরের বকেয়া চাঁদা =====================
select t.who('00000000-0000-0000-0000-00000000000c');
-- চন্দন: ডিসেম্বর ২০২৫-এর বকেয়া ২,০০০ + জানুয়ারি ২,০০০
select t.eq('চন্দনের মোট', (my_dues()->>'total')::int, 4000);
insert into t.ids values ('c_all', submit_payment('all', null, null, 4000, '07-01-2026', 'নগদ', '5678', 480)->>'id');
select t.who('00000000-0000-0000-0000-00000000000a');
select t.must_fail('পেন্ডিং থাকলে বকেয়া সংশোধন নয়', $q$select arrears_edit('A1', 1500, 'ভুল হিসাব')$q$, 'যাচাইয়ের অপেক্ষায়');
select t.who('00000000-0000-0000-0000-00000000000d');
select set_payment_status((select v from t.ids where k='c_all'), 'approved');
select t.eq('বকেয়া পরিশোধিত', (select count(*) from arrears where id='A1' and status='paid'), 1);
select t.eq('আগের তহবিলে যোগ', (select value from summary where key='prev'), 52000);
select t.eq('আগের বছরের ছকে জমা', (select amount from contributions where member_id='M-03' and year=2025 and month=11), 2000);
select t.who('00000000-0000-0000-0000-00000000000a');
select delete_payment((select v from t.ids where k='c_all'), 'ভুলে জমা দেখানো');
select t.eq('বাতিলে বকেয়া আবার বাকি', (select count(*) from arrears where id='A1' and status='due'), 1);
select t.eq('তহবিল থেকে বিয়োগ', (select value from summary where key='prev'), 50000);
select t.eq('জানুয়ারির চাঁদাও বিয়োগ', (select count(*) from contributions where member_id='M-03' and year=2026), 0);

-- ===================== ৯. বাতিল ও ব্যাংক রশিদ =====================
select t.who('00000000-0000-0000-0000-00000000000c');
insert into t.ids values ('c2', submit_payment('all', null, null, 4000, '07-01-2026', 'নগদ', '5678')->>'id');
select cancel_payment((select v from t.ids where k='c2'));
select t.eq('দলের সব বাতিল', (select count(*) from payments where group_id = (select v from t.ids where k='c2') and status='cancelled'), 2);
select t.who('00000000-0000-0000-0000-00000000000e');
-- ইমন: জানুয়ারির জরিমানা ২০০ + পুরোনো ৩০০ → একসাথে ৫০০, ব্যাংকে
select t.eq('ইমনের মোট', (my_dues()->>'total')::int, 500);
insert into t.ids values ('e_bank', submit_payment('all', null, null, 500, '07-01-2026', 'ব্যাংক', null, 180,
  repeat('ab', 32), repeat('10', 1024), 'M-05/r1.jpg', 50000)->>'id');
select t.eq('রশিদের ছাপ রাখা', (select count(*) from receipts where payment_id = (select v from t.ids where k='e_bank')), 1);
select cancel_payment((select v from t.ids where k='e_bank'));
-- বাতিল রিকোয়েস্টের ছবি আবার দেওয়া যায়
insert into t.ids values ('e_bank2', submit_payment('all', null, null, 500, '07-01-2026', 'ব্যাংক', null, 180,
  repeat('ab', 32), repeat('10', 1024), 'M-05/r2.jpg', 50000)->>'id');
select t.who('00000000-0000-0000-0000-00000000000d');
select set_payment_status((select v from t.ids where k='e_bank2'), 'approved');
select t.who('00000000-0000-0000-0000-00000000000e');
select t.must_fail('একই ছবি দুবার নয়', $q$select submit_payment('contribution',1,null,1000,'07-01-2026','ব্যাংক',null,180,repeat('ab',32),'','M-05/r3.jpg',1)$q$, 'আগেই ব্যবহার');
-- প্রায় একই ছবি (একটু আলাদা): যাওয়া যায়, তবে চিহ্ন থাকে
insert into t.ids values ('e_feb', submit_payment('contribution', 1, null, 1000, '07-01-2026', 'ব্যাংক', null, 180,
  repeat('cd', 32), '13' || repeat('10', 1023), 'M-05/r4.jpg', 50000)->>'id');
select t.eq('প্রায়-একই ছবির চিহ্ন', (select count(*) from receipts where payment_id = (select v from t.ids where k='e_feb') and similar_to <> ''), 1);

-- ===================== ১০. অ্যাডমিনের হাতে মাসের মোট চাঁদা =====================
select t.who('00000000-0000-0000-0000-00000000000a');
select contrib_set('M-05', 2, 2000);
select t.eq('নিয়মিত অংশ', (select amount from contributions where member_id='M-05' and month=2), 1000);
select t.eq('বাড়তিটা মার্চের বিশেষ', (select sum(amount) from special_contributions where member_id='M-05' and month=2 and voided_at is null), 1000);
select contrib_set('M-05', 2, 1500);
select t.eq('বদলালে আগের বিশেষ বাতিল', (select sum(amount) from special_contributions where member_id='M-05' and month=2 and voided_at is null), 500);
select t.must_fail('নির্ধারিতের বেশি নয়', $q$select contrib_set('M-05', 2, 2500)$q$, 'বেশি লেখা যাবে না');
select t.must_fail('মাস ছাড়া বিশেষ নয়', $q$select special_add('M-05', null, 500)$q$, 'মাস বাছাই');

-- ===================== ১১. মোছা ও তালা =====================
select t.must_fail('জমা হওয়া রিকোয়েস্ট মোছা নয়', $q$select purge_payment((select v from t.ids where k='e_bank2'))$q$, 'শুধু "বাতিল"');
select purge_payment((select v from t.ids where k='e_bank'));
select t.eq('বাতিলটি মুছে গেছে', (select count(*) from payments where id = (select v from t.ids where k='e_bank')), 0);
reset role;
select t.eq('টাকার টেবিলে সরাসরি লেখা নেই', (select count(*) from information_schema.role_table_grants
  where table_schema='public' and grantee='authenticated' and privilege_type in ('INSERT','UPDATE','DELETE')
    and table_name in ('payments','fines','special_contributions','arrears','fine_runs','fine_wait','receipts','journal')), 0);
select t.eq('private-এর কোনো ফাংশন অ্যাপ ডাকতে পারে না', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and has_function_privilege('authenticated', p.oid, 'execute')), 0);

select 'টাকার নিয়মের সব পরীক্ষা পাস ✅' as result;
