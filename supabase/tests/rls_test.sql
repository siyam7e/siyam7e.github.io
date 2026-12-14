-- স্থানীয় পরীক্ষা: local_stub.sql আর sql/01–04 চালানোর পর এটি চালান।
-- প্রতিটি পরীক্ষা ব্যর্থ হলে স্ক্রিপ্ট থেমে যায় (ON_ERROR_STOP) এবং কারণ দেখায়।
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- ---------- পরীক্ষার সাহায্যকারী ----------
create schema t;
grant usage on schema t to anon, authenticated, service_role;
-- sql চালালে ভুল হতেই হবে, আর বার্তায় want থাকতে হবে
create function t.must_fail(label text, sql text, want text default '') returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'FAIL [%]: চলে গেল, কিন্তু আটকানো উচিত ছিল', label;
exception when others then
  if sqlerrm like 'FAIL [%' then raise; end if;
  if want <> '' and position(want in sqlerrm) = 0 then
    raise exception 'FAIL [%]: ভুল কারণে আটকেছে: %', label, sqlerrm;
  end if;
end $$;
create function t.eq(label text, got numeric, want numeric) returns void language plpgsql as $$
begin if got is distinct from want then raise exception 'FAIL [%]: পাওয়া গেল %, হওয়া উচিত %', label, got, want; end if; end $$;
grant execute on all functions in schema t to anon, authenticated, service_role;

-- ---------- নমুনা ডাটা (service role / মালিক হিসেবে) ----------
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a', 'admin@uif.invalid'),
 ('00000000-0000-0000-0000-00000000000b', 'bina@uif.invalid'),
 ('00000000-0000-0000-0000-00000000000c', 'chan@uif.invalid'),
 ('00000000-0000-0000-0000-00000000000d', 'dipu@uif.invalid'),
 ('00000000-0000-0000-0000-00000000000e', 'emon@uif.invalid'),
 ('00000000-0000-0000-0000-00000000000f', 'fahim@uif.invalid'),
 ('00000000-0000-0000-0000-000000000001', 'gani@uif.invalid');
insert into members (id, name, shares) values
 ('M-01','অ্যাডমিন',1), ('M-02','বীণা',1), ('M-03','চন্দন',2), ('M-04','দীপু',1),
 ('M-05','ইমন',1), ('M-06','ফাহিম',1), ('M-07','গণি',1);
insert into member_private (member_id, mobile, father_name) values
 ('M-02','01711111111','বাবা বী'), ('M-03','01722222222','বাবা চ');
insert into profiles (user_id, member_id, display_name, username, role, active, must_change_pw) values
 ('00000000-0000-0000-0000-00000000000a','M-01','অ্যাডমিন','admin','admin',true,false),
 ('00000000-0000-0000-0000-00000000000b','M-02','বীণা','bina','member',true,false),
 ('00000000-0000-0000-0000-00000000000c','M-03','চন্দন','chan','member',true,false),
 ('00000000-0000-0000-0000-00000000000d','M-04','দীপু','dipu','cashier',true,false),
 ('00000000-0000-0000-0000-00000000000e','M-05','ইমন','emon','member',true,false),
 ('00000000-0000-0000-0000-00000000000f','M-06','ফাহিম','fahim','member',false,false),
 ('00000000-0000-0000-0000-000000000001','M-07','গণি','gani','member',true,true);
-- অ্যাডমিনের 2FA চালু (না হলে অ্যাডমিন কিছু বদলাতে পারেন না)
insert into auth.mfa_factors (user_id) select user_id from profiles where role = 'admin';
insert into summary (key, value) values ('prev', 100000);
-- এই ফাইল শুধু অনুমতি দেখে: সময় ২ জানুয়ারি ২০২৬ (শেষ সময়ের আগে), মাসিক বিশেষ চাঁদা বন্ধ। টাকার নিয়মের পরীক্ষা money_test.sql-এ
select set_config('uif.now', '2026-01-02 12:00+03', false);
update settings set value = '[]' where key = 'spr';
insert into member_nid values ('M-03', '1990123456789');
insert into special_contributions (member_id, year, month, amount) values ('M-03', 2026, 0, 2000);
insert into journal (voucher, account, debit) values ('J1', '1100', 500);
insert into login_history (user_id) values ('00000000-0000-0000-0000-00000000000b');
insert into notifications (recipients, title) values ('{00000000-0000-0000-0000-00000000000c}', 'শুধু চন্দনের');

-- ===================== ১. লগআউট অবস্থায় (anon) =====================
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select t.must_fail('anon members', 'select * from members', 'permission denied');
select t.must_fail('anon payments', 'select * from payments', 'permission denied');
select t.must_fail('anon rpc', 'select roster()', 'permission denied');
select t.must_fail('anon submit', $q$select submit_payment('contribution',0,null,1000,'01-01-2026','বিকাশ','1234')$q$, 'permission denied');
reset role;

-- ===================== ২. সাধারণ সদস্য বীণা =====================
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select t.eq('B সব সদস্যের নাম দেখেন', (select count(*) from members), 7);
-- সিদ্ধান্ত ১৪-১২-২০২৬: আগের অ্যাপের মতো সবার তথ্য সবাই দেখেন, পুরো NID শুধু অ্যাডমিন
select t.eq('B সবার ব্যক্তিগত তথ্য দেখেন', (select count(*) from member_private), 2);
select t.eq('B অন্যের বাবার নাম দেখেন', (select count(*) from member_private where member_id = 'M-03'), 1);
select t.eq('B পুরো NID দেখেন না', (select count(*) from member_nid), 0);
select t.eq('B বিশেষ চাঁদা দেখেন', (select count(*) from special_contributions), 1);
select t.eq('B হিসাব খাতা দেখেন না', (select count(*) from journal), 0);
select t.eq('B লগইন ইতিহাস দেখেন না', (select count(*) from login_history), 0);
select t.eq('B অন্যের নোটিফিকেশন দেখেন না', (select count(*) from notifications), 0);
select t.must_fail('B বিশেষ চাঁদা লিখতে পারেন না', $q$insert into special_contributions (member_id, year, amount) values ('M-02',2026,500)$q$, 'permission denied');
select t.must_fail('B খাতায় লিখতে পারেন না', $q$insert into journal (voucher, account, debit) values ('X','1100',1)$q$, 'permission denied');
select t.eq('B শুধু নিজের প্রোফাইল', (select count(*) from profiles), 1);
select t.eq('B লগ দেখেন না', (select count(*) from activity_log), 0);
select t.eq('B rem_tpl দেখেন না', (select count(*) from settings where key = 'rem_tpl'), 0);
select t.eq('B মোবাইল তালিকা পান না', (select count(*) from member_mobiles()), 0);
select t.eq('B অনলাইন তালিকা পান', (select count(*) from roster()), 6);
select t.must_fail('B চাঁদা লিখতে পারেন না', $q$insert into contributions values ('M-02',2026,0,1000)$q$, 'permission denied');
select t.must_fail('B নাম বদলাতে পারেন না', $q$update members set name='x' where id='M-02'$q$, 'permission denied');
select t.must_fail('B সারাংশ বদলাতে পারেন না', $q$update summary set value = 1$q$, 'permission denied');
select t.must_fail('B সারাংশের ফাংশন ডাকতে পারেন না', $q$select summary_set('{"prev": 1}')$q$, 'admin_only');
select t.must_fail('B লগইন-গেট ডাকতে পারেন না', $q$select srv_login_gate('admin','1.1.1.1')$q$, 'permission denied');
select t.must_fail('B ভূমিকা বদলাতে পারেন না', $q$select set_role('00000000-0000-0000-0000-00000000000b','cashier')$q$, 'admin_only');
select t.must_fail('B নিজে টাকা যাচাই করতে পারেন না', $q$select cash_payment('M-02','contribution',0,null,1000,'')$q$, 'শুধু ক্যাশিয়ার');
select t.must_fail('শেষ ৪ সংখ্যা ছাড়া', $q$select submit_payment('contribution',0,null,1000,'01-01-2026','বিকাশ','12')$q$, 'শেষ ৪');
create temp table ids (k text primary key, v text);
grant all on ids to authenticated;
insert into ids values ('p1', submit_payment('contribution', 0, null, 1000, '02-01-2026', 'বিকাশ', '1234')->>'id');
select t.eq('B নিজের রিকোয়েস্ট দেখেন', (select count(*) from payments), 1);
select t.must_fail('B নিজে অনুমোদন দিতে পারেন না', $q$select set_payment_status((select v from ids where k='p1'),'approved')$q$, 'শুধু ক্যাশিয়ার');

-- ===================== ৩. চন্দন অন্যের রিকোয়েস্ট দেখেন/বাতিল করেন না =====================
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select t.eq('C সবার পেমেন্ট দেখেন (আগের মতো)', (select count(*) from payments), 1);
select t.must_fail('C অন্যেরটা বাতিল করতে পারেন না', $q$select cancel_payment((select v from ids where k='p1'))$q$, 'শুধু নিজের');

-- ===================== ৪. ক্যাশিয়ার দীপু যাচাই করেন =====================
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
select t.eq('ক্যাশিয়ার সব পেমেন্ট দেখেন', (select count(*) from payments), 1);
select t.eq('ক্যাশিয়ার মোবাইল তালিকা পান', (select count(*) from member_mobiles() where mobile is not null), 2);
select t.eq('ক্যাশিয়ার সবার তথ্য দেখেন (সিদ্ধান্ত ১৪-১২)', (select count(*) from member_private), 2);
select set_payment_status((select v from ids where k='p1'), 'approved');
select t.eq('অনুমোদনে চাঁদা যোগ', (select amount from contributions where member_id='M-02' and year=2026 and month=0), 1000);
select t.must_fail('ক্যাশিয়ার একবারই সিদ্ধান্ত দেন', $q$select set_payment_status((select v from ids where k='p1'),'rejected')$q$, 'আগেই দেওয়া');
insert into ids values ('p2', cash_payment('M-02', 'contribution', 2, null, 1000, '')->>'id');
select t.eq('ক্যাশ জমা যোগ হয়', (select amount from contributions where member_id='M-02' and month=2), 1000);
select set_pay_info('01712345678', 'bk', '01812345678');
select t.eq('WhatsApp নাম্বার ঠিক রূপে', (select count(*) from settings where key='pay_wa' and value='+8801812345678'), 1);
select t.must_fail('ক্যাশিয়ার মুছতে পারেন না', $q$select delete_payment((select v from ids where k='p2'), 'ভুল এন্ট্রি')$q$, 'admin_only');

-- ===================== ৫. অ্যাডমিন =====================
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select t.eq('A পুরো NID দেখেন', (select count(*) from member_nid), 1);
select t.eq('A হিসাব খাতা দেখেন', ((select count(*) from journal) > 0)::int, 1);
select t.eq('A লগইন ইতিহাস দেখেন', (select count(*) from login_history), 1);
select set_payment_status((select v from ids where k='p1'), 'rejected');
select t.eq('অ্যাডমিন সিদ্ধান্ত বদলালে চাঁদা বিয়োগ', (select count(*) from contributions where member_id='M-02' and month=0), 0);
select set_payment_status((select v from ids where k='p1'), 'approved');
select t.eq('আবার জমা হয়েছে', (select amount from contributions where member_id='M-02' and month=0), 1000);
select t.must_fail('কারণ ছাড়া বাতিল নয়', $q$select delete_payment((select v from ids where k='p2'), '')$q$, 'কারণ লিখুন');
select delete_payment((select v from ids where k='p2'), 'ভুল এন্ট্রি');
select t.eq('বাতিলে চাঁদা বিয়োগ', (select count(*) from contributions where member_id='M-02' and month=2), 0);
-- ক্যাশিয়ার প্যানেল বন্ধ
update settings set value = 'false' where key = 'cash_on';
update settings set value = '2030' where key = 'year';   -- RLS: ০ সারি বদলায়
select t.eq('বছর বদলায়নি', (select value::bigint from settings where key='year'), 2026);
-- জরিমানা
select t.must_fail('অ্যাডমিনও সরাসরি জরিমানা লেখেন না', $q$insert into fines (member_id, year, month, amount) values ('M-02', 2026, 1, 200)$q$, 'permission denied');
reset role;
insert into fines (id, member_id, year, month, amount) values ('F1', 'M-02', 2026, 1, 200);
set role authenticated;
select t.eq('একই মাসে দ্বিতীয় জরিমানা হয় না', fine_auto(1, array['M-02','M-03']), 1);
select t.eq('চন্দনের জরিমানা নাম × ২০০', (select amount from fines where member_id='M-03' and month=1), 400);
select t.eq('লগ লেখা হচ্ছে, অ্যাডমিন দেখেন', ((select count(*) from activity_log where action like 'payments.%') > 0)::int, 1);
select t.eq('অ্যাডমিন সব প্রোফাইল দেখেন', (select count(*) from profiles), 7);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
select t.must_fail('প্যানেল বন্ধে ক্যাশিয়ার আটকান', $q$select set_payment_status((select v from ids where k='p1'),'rejected')$q$, 'শুধু ক্যাশিয়ার');
reset role;
update settings set value = 'true' where key = 'cash_on';
set role authenticated;

-- ===================== ৬. জরিমানা পরিশোধ =====================
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
-- বাকি জরিমানা থাকলে সব একসাথে, ঠিক মোট টাকা
select t.must_fail('বকেয়া থাকলে আলাদা নয়', $q$select submit_payment('fine',null,'F1',200,'03-02-2026','নগদ','4321')$q$, 'একসাথে');
select t.must_fail('কম টাকায় নয়', $q$select submit_payment('all',null,null,100,'03-02-2026','নগদ','4321')$q$, 'ঠিক 200');
insert into ids values ('p3', submit_payment('all', null, null, 200, '03-02-2026', 'নগদ', '4321')->>'id');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
select set_payment_status((select v from ids where k='p3'), 'approved');
select t.eq('জরিমানা পরিশোধিত', (select count(*) from fines where id='F1' and status='paid'), 1);

-- ===================== ৭. ভোট =====================
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false);
select t.must_fail('সাধারণ সদস্য নোটিশ লিখতে পারেন না', $q$insert into notices (title) values ('x')$q$, 'row-level security');
select t.must_fail('সাধারণ সদস্য লগ দেখেন না', $q$select 1/(select count(*) from activity_log)$q$, 'division by zero');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
insert into polls (id, question, options) values ('V1', 'কোন খাতে বিনিয়োগ?', array['ক','খ','গ']);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select t.must_fail('সদস্য ভোট তৈরি করতে পারেন না', $q$insert into polls (question, options) values ('x', array['a','b'])$q$, 'row-level security');
select cast_vote('V1', 0);
select t.must_fail('দুবার ভোট নয়', $q$select cast_vote('V1', 1)$q$, 'আগেই ভোট');
select t.must_fail('ভুল অপশন', $q$select cast_vote('V1', 5)$q$);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select cast_vote('V1', 1);
select t.eq('C শুধু নিজের ভোট দেখেন', (select count(*) from votes), 1);
select t.eq('C মোট সংখ্যা দেখেন', (select sum(n) from poll_counts() where poll_id='V1'), 2);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false);
select t.must_fail('সদস্য ভোট সম্পাদনা করতে পারেন না', $q$select poll_edit('V1','x',array['a','b'],50,null,'',null)$q$, 'admin_only');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select t.eq('অ্যাডমিন সব ভোট দেখেন', (select count(*) from votes), 2);
-- অপশন বদল: [ক,খ,গ] → [গ,ক]; ক-এর ভোট নতুন ১ নম্বরে, খ-এর ভোট বাদ
select poll_edit('V1', 'কোন খাতে বিনিয়োগ?', array['গ','ক'], 50, null, '', array[2,0]);
select t.eq('ক-এর ভোট সরে গেছে', (select choice from votes where user_id='00000000-0000-0000-0000-00000000000b'), 1);
select t.eq('খ-এর ভোট বাদ', (select count(*) from votes), 1);
update polls set is_open = false where id = 'V1';
select t.must_fail('অ্যাডমিনও সরাসরি প্রশ্ন বদলাতে পারেন না (poll_edit দিয়ে)', $q$update polls set question='x' where id='V1'$q$, 'permission denied');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select t.must_fail('বন্ধ ভোটে ভোট নয়', $q$select cast_vote('V1', 0)$q$, 'বন্ধ');

-- ===================== ৮. নিষ্ক্রিয় ও অস্থায়ী পাসওয়ার্ড =====================
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000f', false);
select t.eq('নিষ্ক্রিয় কিছুই দেখেন না', (select count(*) from members) + (select count(*) from contributions), 0);
select t.must_fail('নিষ্ক্রিয় ভোট দিতে পারেন না', $q$select cast_vote('V1', 0)$q$, 'login_required');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
select t.eq('অস্থায়ী পাসওয়ার্ডে পড়া যায়', (select count(*) from members), 7);
select t.must_fail('অস্থায়ী পাসওয়ার্ডে টাকা জমা নয়', $q$select submit_payment('contribution',0,null,1000,'01-01-2026','বিকাশ','1234')$q$, 'must_change_pw');

-- ===================== ৯. সদস্য ব্যবস্থাপনা ও ভূমিকা =====================
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select t.eq('নতুন সদস্যের আইডি M-08', (select member_add('হাসান', 1) = 'M-08')::int, 1);
select t.must_fail('একই নামে দ্বিতীয় সদস্য নয়', $q$select member_add('হাসান', 1)$q$, 'আগেই আছে');
select member_update('M-02', 'বীণা আক্তার', 1);
select t.eq('আগের নাম রাখা হয়েছে', (select count(*) from members where id='M-02' and 'বীণা' = any(former_names)), 1);
select t.eq('প্রোফাইলের নামও বদলেছে', (select count(*) from profiles where member_id='M-02' and display_name='বীণা আক্তার'), 1);
select t.must_fail('পুরনো নামে নতুন সদস্য নয়', $q$select member_add('বীণা', 1)$q$, 'আগেই আছে');
select set_role('00000000-0000-0000-0000-00000000000c', 'cashier');
select t.eq('একজনই ক্যাশিয়ার', (select count(*) from profiles where role='cashier'), 1);
select t.must_fail('মডারেটর ভূমিকা আর নেই', $q$select set_role('00000000-0000-0000-0000-00000000000e','moderator')$q$, 'ভূমিকা সঠিক নয়');
select t.eq('আগের ক্যাশিয়ার সদস্য হয়েছেন', (select count(*) from profiles where username='dipu' and role='member'), 1);
select t.must_fail('অ্যাডমিন বন্ধ নয়', $q$select user_set_active('00000000-0000-0000-0000-00000000000a', false)$q$, 'অ্যাডমিনকে');
select member_set_active('M-03', false);
select t.eq('সদস্য নিষ্ক্রিয় হলে লগইনও বন্ধ', (select count(*) from profiles where username='chan' and not active), 1);

-- ===================== ১০. বছর শেষ =====================
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
insert into ids values ('p4', submit_payment('contribution', 1, null, 1000, '02-02-2026', 'বিকাশ', '1234')->>'id');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select t.must_fail('পেন্ডিং থাকলে বছর শেষ নয়', $q$select year_close(2026)$q$, 'পেন্ডিং');
select set_payment_status((select v from ids where k='p4'), 'approved');
select t.must_fail('ভুল বছর লিখলে নয়', $q$select year_close(2025)$q$, 'সঠিক বছর');
select year_close(2026);
-- prev = ১,০০,০০০ + চাঁদা (১০০০ + ১০০০) + বিশেষ চাঁদা ২০০০ + পরিশোধিত জরিমানা ২০০ (৯.২১-এর মতো বিশেষ চাঁদাও যোগ হয়)
select t.eq('সারাংশে আগের বছর যোগ', (select value::bigint from summary where key='prev'), 104200);
select t.eq('নতুন বছর ২০২৭', (select value::bigint from settings where key='year'), 2027);
select t.eq('পরিশোধিত জরিমানা আর্কাইভে', (select count(*) from fines where closed_year=2026 and status='paid'), 1);
select t.eq('মোট আর্কাইভ জরিমানা (পরিশোধিত + নিষ্ক্রিয়ের বাকি)', (select count(*) from fines where closed_year=2026), 2);
-- M-03 নিষ্ক্রিয়, তাই তাঁর বাকি জরিমানাও আর্কাইভে যায় (৯.২১-এর মতো)
select t.eq('নিষ্ক্রিয় সদস্যের বাকি জরিমানাও আর্কাইভে', (select count(*) from fines where closed_year is null), 0);
select t.eq('২০২৬-এর চাঁদা আর্কাইভে রয়ে গেছে', (select count(*) from contributions where year=2026), 2);

-- ===================== ১১. service role লগইন-গেট =====================
reset role;
set role service_role;
select t.eq('অজানা ইউজার', (select (srv_login_gate('nobody','9.9.9.9')->>'found')::boolean::int), 0);
select srv_login_record('bina', '9.9.9.9', false) from generate_series(1, 8);
select t.eq('৮ ভুলে আটকানো', (select (srv_login_gate('bina','8.8.8.8')->>'locked')::boolean::int), 1);
-- Edge Function সার্ভার-চাবি দিয়ে প্রোফাইল পড়ে ও লেখে
select t.eq('service role প্রোফাইল পড়তে পারে', (select count(*) from profiles where username='bina'), 1);
update profiles set last_seen = now() where username = 'bina';
reset role;
insert into auth.sessions (user_id) select p.user_id from profiles p, generate_series(1,3) where p.username='bina';
set role service_role;
select t.eq('অন্য ডিভাইস লগআউট', (select srv_kill_sessions((select user_id from profiles where username='bina'))), 3);
reset role;
select t.eq('authenticated-এর TRUNCATE নেই', (select count(*) from information_schema.role_table_grants
  where table_schema='public' and grantee in ('anon','authenticated') and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')), 0);

-- প্রতিটি টেবিলে তালা (RLS) আছে কিনা: নতুন টেবিলে ভুলে গেলে এখানেই ধরা পড়বে
select t.eq('RLS ছাড়া কোনো টেবিল নেই', (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity), 0);

select 'সব পরীক্ষা পাস ✅' as result;
