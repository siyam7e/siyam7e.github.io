-- নাম হস্তান্তর, নতুন নাম ও টাকা ফেরতের পরীক্ষা (সময় ১০ মার্চ ২০২৬, ঢাকা)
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
create function t.who(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
-- পরীক্ষার জন্য ভেতরের হিসাব দেখা (owner হিসেবে)
create function t.s(mem text, m int) returns numeric language sql security definer as $$ select private.shares_at(mem, 2026, m) $$;
create function t.exp(mem text, m int) returns numeric language sql security definer as $$ select (private.mon_due(mem, m)).exp $$;
create function t.inh(mem text, m int) returns numeric language sql security definer as $$ select private.tr_inh(mem, m) $$;
create function t.dep(mem text) returns numeric language sql security definer as $$ select private.deposit_of(mem) $$;
create function t.fine(mem text) returns numeric language sql security definer as $$ select coalesce(sum(amount), 0) from fines where member_id = mem and voided_at is null and status = 'due' $$;
create function t.arr(mem text) returns numeric language sql security definer as $$ select coalesce(sum(amount), 0) from arrears where member_id = mem and status = 'due' $$;
create function t.login(mem text) returns int language sql security definer as $$ select count(*)::int from profiles where member_id = mem and active $$;
create function t.bank() returns numeric language sql security definer as $$ select private.bank_bal() $$;
create function t.cash() returns numeric language sql security definer as $$ select bal from private.j_book() where code = '1100' $$;
grant execute on all functions in schema t to authenticated;
create table t.ids (k text primary key, v text);
grant all on t.ids to authenticated;

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a', 'a@uif.invalid'), ('00000000-0000-0000-0000-00000000000b', 'b@uif.invalid'),
 ('00000000-0000-0000-0000-00000000000c', 'c@uif.invalid'), ('00000000-0000-0000-0000-00000000000e', 'e@uif.invalid');
insert into members (id, name, shares) values ('M-01','অ্যাডমিন',0), ('M-02','বীণা',2), ('M-03','চন্দন',1), ('M-05','ইমন',1);
insert into profiles (user_id, member_id, display_name, username, role, active, must_change_pw) values
 ('00000000-0000-0000-0000-00000000000a','M-01','অ্যাডমিন','admin','admin',true,false),
 ('00000000-0000-0000-0000-00000000000b','M-02','বীণা','bina','member',true,false),
 ('00000000-0000-0000-0000-00000000000c','M-03','চন্দন','chan','member',true,false),
 ('00000000-0000-0000-0000-00000000000e','M-05','ইমন','emon','member',true,false);
-- অ্যাডমিনের 2FA চালু (না হলে অ্যাডমিন কিছু বদলাতে পারেন না)
insert into auth.mfa_factors (user_id) select user_id from profiles where role = 'admin';
-- ডিসেম্বর ২০২৫-এ নাম প্রতি ৪,০০০ আর ফেব্রুয়ারি ২০২৬-এ ১,০০০ বিশেষ
update settings set value = '[{"r":4000,"f":"2025-12","t":"2025-12"},{"r":1000,"f":"2026-02","t":"2026-02"}]' where key = 'spr';
insert into summary (key, value) values ('prev', 50000);
-- বীণা: জানুয়ারি ও মার্চ পুরো দিয়েছেন, ফেব্রুয়ারি বাকি (জরিমানা ৪০০), ডিসেম্বর ২০২৫-এর বকেয়া ২,০০০
insert into contributions values ('M-02', 2026, 0, 2000), ('M-02', 2026, 2, 2000), ('M-03', 2026, 0, 1000), ('M-03', 2026, 2, 1000);
insert into fines (id, member_id, year, month, amount, reason) values ('FB', 'M-02', 2026, 1, 400, 'শেষ সময়ের মধ্যে পুরো চাঁদা আসেনি');
insert into arrears (id, member_id, year, month, amount) values ('AB', 'M-02', 2025, 11, 2000);
select set_config('uif.now', '2026-03-10 12:00+06', false);

set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000b');
select t.must_fail('সদস্য হস্তান্তর করেন না', $q$select transfer_add('M-02','M-03',false,1,2,'বিক্রি')$q$, 'admin_only');
select t.eq('সবাই নিজের অংশ দেখেন', (share_view()->'dep'->>'M-02')::int, 4000);
select t.who('00000000-0000-0000-0000-00000000000a');

-- ===================== ১. আংশিক হস্তান্তর: বীণার ২টির ১টি চন্দনকে (মার্চ থেকে) =====================
select t.must_fail('কারণ লাগে', $q$select transfer_preview('M-02','M-03',false,1,2,'')$q$, 'কারণ লিখুন');
select t.must_fail('ভবিষ্যতের মাস নয়', $q$select transfer_preview('M-02','M-03',false,1,5,'বিক্রি')$q$, 'মাস সঠিক নয়');
select t.must_fail('বেশি নাম নয়', $q$select transfer_preview('M-02','M-03',false,3,2,'বিক্রি')$q$, '২টির বেশি নাম নেই');
select t.eq('আগে দেখুন: জমার অর্ধেক', (transfer_preview('M-02','M-03',false,1,2,'বিক্রি')->>'dep')::int, 2000);
select t.eq('আগে দেখুন: ফেব্রুয়ারির বাকি গ্রহীতার দায়ে', (transfer_preview('M-02','M-03',false,1,2,'বিক্রি')->>'inh')::int, 2000);
select t.eq('আগে দেখুন: মার্চ দাতা আগেই দিয়েছেন', (transfer_preview('M-02','M-03',false,1,2,'বিক্রি')->>'preT')::int, 1000);
select t.eq('আগে দেখুন কিছু লেখে না', (select count(*) from transfers), 0);
reset role;
insert into payments (member_id, amount, sent_date, kind, year, month, status) values ('M-03', 1000, '10-03-2026', 'contribution', 2026, 3, 'pending');
set role authenticated;
select t.must_fail('পেন্ডিং রিকোয়েস্ট থাকলে নয়', $q$select transfer_add('M-02','M-03',false,1,2,'বিক্রি')$q$, 'চন্দন-এর একটি টাকার রিকোয়েস্ট');
reset role;
update payments set status = 'rejected';
set role authenticated;
insert into t.ids values ('t1', transfer_add('M-02', 'M-03', false, 1, 2, 'বিক্রি')->>'id');
select t.eq('আইডি T-001', (select (v = 'T-001')::int from t.ids where k = 't1'), 1);
select t.eq('বীণার এখন ১টি', (select shares from members where id='M-02'), 1);
select t.eq('চন্দনের এখন ২টি', (select shares from members where id='M-03'), 2);
-- ফেব্রুয়ারি: বাকি চাঁদার দায় চন্দনের (নাম আগেই তাঁর), মার্চ: বীণা আগেই পুরো দিয়েছিলেন, তাই নাম বীণার
select t.eq('ফেব্রুয়ারিতে বীণার ১টি', t.s('M-02', 1), 1);
select t.eq('ফেব্রুয়ারিতে চন্দনের ২টি', t.s('M-03', 1), 2);
select t.eq('দায়ের নামে জরিমানা নয়', t.inh('M-03', 1), 1);
select t.eq('মার্চে বীণার ২টি', t.s('M-02', 2), 2);
select t.eq('মার্চে চন্দনের ১টি', t.s('M-03', 2), 1);
select t.eq('এপ্রিল থেকে চন্দনের ২টি', t.s('M-03', 3), 2);
select t.eq('বীণার জরিমানা অর্ধেক', t.fine('M-02'), 200);
select t.eq('বকেয়ার অর্ধেক চন্দনের নামে', t.arr('M-03'), 1000);
select t.eq('বীণার বকেয়া অর্ধেক', t.arr('M-02'), 1000);
select t.eq('জমা সরেছে', t.dep('M-03'), 4000);
select t.eq('বীণার জমা কমেছে', t.dep('M-02'), 2000);
select t.eq('দুজনকেই জানানো', (select count(*) from notifications where title = '🔁 শেয়ার হস্তান্তর'), 2);

-- ===================== ২. বাতিল: সব আগের মতো =====================
select t.must_fail('কারণ ছাড়া নয়', $q$select transfer_void('T-001', '')$q$, 'কারণ লিখুন');
select transfer_void('T-001', 'ভুল করে দেওয়া');
select t.eq('বীণা আবার ২টি', (select shares from members where id='M-02'), 2);
select t.eq('চন্দন আবার ১টি', (select shares from members where id='M-03'), 1);
select t.eq('জরিমানা আগের মতো', t.fine('M-02'), 400);
select t.eq('বকেয়া আগের মতো', t.arr('M-02'), 2000);
select t.eq('চন্দনের বকেয়া নেই', t.arr('M-03'), 0);
select t.eq('ফেব্রুয়ারিতে চন্দন ১টি', t.s('M-03', 1), 1);
select t.must_fail('দুবার বাতিল নয়', $q$select transfer_void('T-001', 'আবার')$q$, 'আগেই বাতিল');

-- ===================== ৩. সব নাম নতুন সদস্যকে: দাতা প্রাক্তন (X-আইডি) =====================
insert into t.ids values ('t2', transfer_add('M-05', 'রাকিব', true, 1, 2, 'বিদেশে চলে যাচ্ছেন')->>'id');
select t.eq('নতুন সদস্য M-06', (select count(*) from members where id = 'M-06' and name = 'রাকিব' and shares = 1), 1);
select t.eq('ইমন এখন X-01', (select count(*) from members where id = 'X-01' and name = 'ইমন' and not active and shares = 0), 1);
select t.eq('লগইনও X-01-এ সরে বন্ধ', (select count(*) from profiles where member_id = 'X-01' and not active), 1);
-- জানুয়ারি-ফেব্রুয়ারির বাকি চাঁদা রাকিবের দায়ে
select t.eq('দায়ের মাস দুটি', (select jsonb_array_length(recv_due_months) from transfers where id = 'T-002'), 2);
select t.eq('রাকিবের জানুয়ারি দায়', t.exp('M-06', 0), 1000);
select t.eq('দায়ের নামে জরিমানা নয়', t.inh('M-06', 0), 1);
-- আরেকটি হস্তান্তর করে প্রথমটি বাতিল করা যায় না
insert into t.ids values ('t3', transfer_add('M-02', 'M-06', false, 0.5, 2, 'আংশিক বিক্রি')->>'id');
select t.must_fail('শেষেরটা আগে', $q$select transfer_void('T-002', 'ভুল')$q$, 'শেষেরটা আগে');
select transfer_void('T-003', 'ভুল');
select transfer_void('T-002', 'যাওয়া বাতিল');
select t.eq('ইমন আবার M-05, সক্রিয়', (select count(*) from members where id = 'M-05' and active and shares = 1), 1);
select t.eq('ইমনের লগইন ফিরেছে', t.login('M-05'), 1);
select t.eq('রাকিব নিষ্ক্রিয়, ০ নাম', (select count(*) from members where id = 'M-06' and not active and shares = 0), 1);

-- ===================== ৪. নতুন নাম যোগ =====================
-- নতুন সদস্য ১টি নাম: ২০২৫ (ফেব্রু–ডিসে: ১১ × ১,০০০ + ডিসেম্বরের ৪,০০০) = ১৫,০০০; ২০২৬ জানু–মার্চ: ৩,০০০ + ফেব্রুয়ারির বিশেষ ১,০০০
select t.eq('আগের বছরগুলো', (new_shares_preview('হাসান', true, 1)->>'past')::int, 15000);
select t.eq('চলতি বছর', (new_shares_preview('হাসান', true, 1)->>'curT')::int, 4000);
select t.must_fail('মোট না মিললে নয়', $q$select new_shares_add('হাসান', true, 1, 'hand', 18000)$q$, 'হিসাব বদলেছে');
select t.must_fail('একই নামে নয়', $q$select new_shares_preview('বীণা', true, 1)$q$, 'আগেই আছে');
select new_shares_add('হাসান', true, 1, 'bank', 19000);
select t.eq('নতুন সদস্য M-07', (select count(*) from members where id = 'M-07' and name = 'হাসান'), 1);
select t.eq('মাসের চাঁদা', (select sum(amount) from contributions where member_id = 'M-07'), 3000);
select t.eq('ফেব্রুয়ারির বিশেষ', (select sum(amount) from special_contributions where member_id = 'M-07'), 1000);
select t.eq('আগের তহবিলে যোগ', (select value from summary where key = 'prev'), 65000);
select t.eq('সরাসরি ব্যাংকে', t.bank(), 19000);
select t.eq('জমায় আগের বছরও ধরা', t.dep('M-07'), 19000);
-- বর্তমান সদস্যের আধা নাম: ২০২৫ ৭,৫০০ + ২০২৬ ২,০০০
select new_shares_add('M-02', false, 0.5, 'hand', 9500);
select t.eq('বীণা ২.৫টি', (select shares from members where id='M-02'), 2.5);
select t.eq('জানুয়ারিতে যোগ', (select amount from contributions where member_id='M-02' and month=0), 2500);

-- ===================== ৫. টাকা ফেরত দিয়ে নিষ্ক্রিয় =====================
-- চন্দন: জমা ২,০০০; লাভের অংশ শুধু ১-২-২০২৭ থেকে
select t.eq('ফেরতের হিসাব', (refund_preview('M-03')->>'total')::int, 2000);
select t.eq('এখন লাভ নেই', (refund_preview('M-03')->>'pf')::int, 0);
select t.must_fail('মোট না মিললে নয়', $q$select member_leave('M-03', 'hand', 2500)$q$, 'হিসাব বদলেছে');
select member_leave('M-03', 'bank', 2000);
select t.eq('ব্যাংক থেকে গেছে', t.bank(), 17000);
select t.eq('নিষ্ক্রিয়', (select count(*) from members where id='M-03' and not active), 1);
select t.eq('লগইন বন্ধ', t.login('M-03'), 0);
select t.eq('আয়-ব্যয়ে ফেরত', (select count(*) from ledger where category = 'সদস্যকে ফেরত' and amount = 2000), 1);
select t.must_fail('দুবার ফেরত নয়', $q$select refund_preview('M-03')$q$, 'আগেই ফেরত');
select t.must_fail('আবার সক্রিয় নয়', $q$select member_set_active('M-03', true)$q$, 'নতুন সদস্য হিসেবে');
select t.must_fail('ফেরতের এন্ট্রি বাতিল নয়', $q$select ledger_void((select id from ledger where category = 'সদস্যকে ফেরত'), 'ভুল')$q$, 'ফেরতের এন্ট্রি');
-- লাভের অংশ (২০২৭-এর ফেব্রুয়ারি থেকে): নিট লাভ × নিজের জমা / সবার জমা
select summary_set('{"profit": 10000}');
reset role;
select set_config('uif.now', '2027-02-05 12:00+06', false);
set role authenticated;
select t.must_fail('ব্যাংকে যথেষ্ট না থাকলে নয়', $q$select member_leave('M-07', 'bank', (refund_preview('M-07')->>'total')::int)$q$, 'ব্যাংকে আছে');
select t.eq('লাভের অংশ আসে', ((refund_preview('M-02')->>'pf')::int > 0)::int, 1);
select t.eq('লাভ = নিট লাভ × জমা / মোট', (refund_preview('M-02')->>'pf')::int,
  round(10000.0 * t.dep('M-02') / (select sum(t.dep(id)) from members where active)));

reset role;
select t.eq('প্রতিটি ভাউচার সমান', (select count(*) from (select voucher from journal group by voucher having sum(debit) <> sum(credit)) x), 0);
select t.eq('খাতা = টেবিলের অবস্থা', (select count(*) from private.j_state() s join private.j_book() b using (code) where round(s.bal) <> round(b.bal)), 0);

select 'হস্তান্তর, নতুন নাম ও ফেরতের সব পরীক্ষা পাস ✅' as result;
