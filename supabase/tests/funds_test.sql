-- ব্যাংক জমা, বিনিয়োগ, আয়-ব্যয় ও সারসংক্ষেপের অঙ্কের পরীক্ষা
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
create function t.pos(k text) returns numeric language sql as $$ select (cash_position()->>k)::numeric $$;
create function t.unbalanced() returns bigint language sql security definer as $$
  select count(*) from (select voucher from journal group by voucher having sum(debit) <> sum(credit)) x $$;
grant execute on all functions in schema t to authenticated;
create table t.ids (k text primary key, v text);
grant all on t.ids to authenticated;

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a', 'a@uif.invalid'), ('00000000-0000-0000-0000-00000000000b', 'b@uif.invalid'),
 ('00000000-0000-0000-0000-00000000000d', 'd@uif.invalid');
insert into members (id, name, shares) values ('M-01','অ্যাডমিন',0), ('M-02','বীণা',1), ('M-04','দীপু',0);
insert into profiles (user_id, member_id, display_name, username, role, active, must_change_pw) values
 ('00000000-0000-0000-0000-00000000000a','M-01','অ্যাডমিন','admin','admin',true,false),
 ('00000000-0000-0000-0000-00000000000b','M-02','বীণা','bina','member',true,false),
 ('00000000-0000-0000-0000-00000000000d','M-04','দীপু','dipu','cashier',true,false);
-- অ্যাডমিনের 2FA চালু (না হলে অ্যাডমিন কিছু বদলাতে পারেন না)
insert into auth.mfa_factors (user_id) select user_id from profiles where role = 'admin';
insert into summary (key, value) values ('prev', 10000);
select set_config('uif.now', '2026-01-10 12:00+03', false);

set role authenticated;
-- ===================== ১. সারসংক্ষেপের অঙ্ক =====================
select t.who('00000000-0000-0000-0000-00000000000a');
select t.must_fail('ঋণাত্মক নয়', $q$select summary_set('{"tax": -5}')$q$, 'সঠিক সংখ্যা');
select t.must_fail('অজানা অঙ্ক নয়', $q$select summary_set('{"cash": 5}')$q$, 'অজানা অঙ্ক');
select summary_set('{"prev": 12000, "jisan": 3000}');
select t.eq('তহবিল বদলেছে', (select value from summary where key='prev'), 12000);
select t.eq('নগদ = তহবিল + জিসানের সঞ্চয়', t.pos('cash'), 15000);
select t.eq('সব হাতে', t.pos('hand'), 15000);

-- ===================== ২. ব্যাংক জমা =====================
select t.who('00000000-0000-0000-0000-00000000000d');
select t.must_fail('রশিদ ছাড়া নয়', $q$select bank_deposit_add(5000, '10-01-2026', '', null, null)$q$, 'রশিদের ছবি');
select t.must_fail('হাতের চেয়ে বেশি নয়', $q$select bank_deposit_add(16000, '10-01-2026', '', repeat('a1',32), 'bd/1.jpg')$q$, 'হাতের নগদ ১৫,০০০ ৳');
select t.must_fail('ভুল তারিখ নয়', $q$select bank_deposit_add(100, '32/13', '', repeat('a1',32), 'bd/1.jpg')$q$, 'তারিখ সঠিক নয়');
select t.eq('প্রথম জমার আইডি BD-001', (select (bank_deposit_add(5000, '2026-01-10', 'সোনালী ব্যাংক', repeat('a1',32), 'bd/1.jpg') = 'BD-001')::int), 1);
select t.eq('হাতে কমেছে', t.pos('hand'), 10000);
select t.eq('ব্যাংকে বেড়েছে', t.pos('bank'), 5000);
select t.eq('মোট নগদ একই', t.pos('cash'), 15000);
select t.eq('খাতায় কিছু লেখা হয়নি', (select count(*) from journal where action <> 'sum_set'), 0);
select t.must_fail('একই রশিদ দুবার নয়', $q$select bank_deposit_add(100, '', '', repeat('a1',32), 'bd/2.jpg')$q$, 'আগেই ব্যবহার');
select t.eq('সবাইকে জানানো', (select count(*) from notifications where title = '🏛️ ব্যাংকে জমা'), 0);   -- নিজে পাঠানো খবর নিজে পান না
select t.must_fail('ক্যাশিয়ার যাচাই করেন না', $q$select bank_deposit_ok('BD-001')$q$, 'admin_only');
select t.must_fail('ক্যাশিয়ার বাতিল করেন না', $q$select bank_deposit_void('BD-001', 'ভুল')$q$, 'admin_only');
select t.who('00000000-0000-0000-0000-00000000000b');
select t.eq('সদস্য খবর পেয়েছেন', (select count(*) from notifications where title = '🏛️ ব্যাংকে জমা'), 1);
select t.eq('সদস্যও হাতে-ব্যাংকে দেখেন', t.pos('bank'), 5000);
select t.must_fail('সদস্য ব্যাংক জমা দেন না', $q$select bank_deposit_add(100, '', '', repeat('b2',32), 'bd/3.jpg')$q$, 'শুধু ক্যাশিয়ার');
select t.who('00000000-0000-0000-0000-00000000000a');
select bank_deposit_ok('BD-001');
select t.must_fail('দুবার যাচাই নয়', $q$select bank_deposit_ok('BD-001')$q$, 'আগেই যাচাই');
select t.must_fail('বাতিল না করে মোছা নয়', $q$select bank_deposit_purge('BD-001')$q$, 'আগে বাতিল');
select t.must_fail('কারণ ছাড়া বাতিল নয়', $q$select bank_deposit_void('BD-001', '')$q$, 'কারণ লিখুন');
select bank_deposit_void('BD-001', 'ভুল অঙ্ক লেখা হয়েছিল');
select t.eq('বাতিলে টাকা আবার হাতে', t.pos('hand'), 15000);
select t.eq('মোছার সময় ছবির পথ ফেরত', (select (bank_deposit_purge('BD-001') = 'bd/1.jpg')::int), 1);
select t.eq('মুছে গেছে', (select count(*) from bank_deposits), 0);
select t.eq('মোছার পর নতুন জমা আবার BD-001 (৯.২১-এর মতো)', (select (bank_deposit_add(1000, '', '', repeat('a1',32), 'bd/4.jpg') = 'BD-001')::int), 1);
-- ক্যাশিয়ার প্যানেল বন্ধ থাকলে ক্যাশিয়ার জমা দেন না
reset role;
update settings set value = 'false' where key = 'cash_on';
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000d');
select t.must_fail('প্যানেল বন্ধে নয়', $q$select bank_deposit_add(100, '', '', repeat('c3',32), 'bd/5.jpg')$q$, 'শুধু ক্যাশিয়ার');

-- ===================== ৩. আয়-ব্যয় =====================
select t.who('00000000-0000-0000-0000-00000000000a');
select t.must_fail('ধরন ঠিক নয়', $q$select ledger_add('gift', 100, '', 'x')$q$, 'ধরন সঠিক নয়');
select t.must_fail('আয়ে জায়গা লাগে', $q$select ledger_add('in', 100, '', 'দান')$q$, 'কোথায় জমা');
select t.must_fail('একই জায়গায় স্থানান্তর নয়', $q$select ledger_add('tr', 100, '', 'x', 'hand', 'hand')$q$, 'স্থানান্তরের জায়গা');
insert into t.ids values ('in', ledger_add('in', 2000, '10/1/2026', 'দান', null, 'bank', 'একজন শুভানুধ্যায়ী'));
select t.eq('তারিখ এক রূপে', (select count(*) from ledger where entry_date = '10-01-2026'), 1);
select t.eq('ব্যাংকে আয়', t.pos('bank'), 3000);
select t.eq('মোট নগদ বাড়ে', t.pos('cash'), 17000);
insert into t.ids values ('ref', ledger_add('out', 500, '', 'সদস্যকে ফেরত', 'hand'));
insert into t.ids values ('ns', ledger_add('tr', 500, '', 'নতুন নাম', 'hand', 'bank'));
select t.must_fail('ফেরতের এন্ট্রি বাতিল নয়', $q$select ledger_void((select v from t.ids where k='ref'), 'ভুল')$q$, 'ফেরতের এন্ট্রি');
select t.must_fail('নতুন নামের স্থানান্তর বাতিল নয়', $q$select ledger_void((select v from t.ids where k='ns'), 'ভুল')$q$, 'নতুন নামের');
select ledger_void((select v from t.ids where k='in'), 'দুবার লেখা হয়েছিল');
select t.eq('বাতিলে আয় ফেরত', t.pos('cash'), 14500);
select t.must_fail('দুবার বাতিল নয়', $q$select ledger_void((select v from t.ids where k='in'), 'আবার')$q$, 'পাওয়া যায়নি');

-- ===================== ৪. বিনিয়োগ =====================
select t.must_fail('খাত ছাড়া নয়', $q$select inv_add('', 100, '')$q$, 'খাতের নাম');
insert into t.ids values ('g', inv_add('গিরবি জমি', 8000, '2026-01-05', 9000, '১০ শতক', 'রহিম', '১০ শতক', '05-07-2026'));
select t.eq('মেয়াদ তারিখ হিসেবে', (select count(*) from investments where until_date = '2026-07-05'), 1);
select t.eq('বর্তমান মূল্যের ইতিহাস', (select count(*) from inv_values), 1);
select t.eq('নগদ থেকে বিনিয়োগে', t.pos('cash'), 6500);
select t.eq('বিনিয়োগের অঙ্ক', t.pos('invest'), 8000);
select inv_val((select v from t.ids where k='g'), 9500);
select t.eq('শুধু মূল্য হালনাগাদ — হিসাব বদলায় না', t.pos('cash'), 6500);
select t.eq('মূল্যের ইতিহাসে নতুন সারি', (select count(*) from inv_values), 2);
select inv_edit((select v from t.ids where k='g'), 'গিরবি জমি (রহিম)', 7000, '05-01-2026', 9500, '১০ শতক', 'রহিম', '১০ শতক', '');
select t.eq('মূলধন কমালে নগদ বাড়ে', t.pos('cash'), 7500);
select t.eq('একই মূল্যে ইতিহাস বাড়ে না', (select count(*) from inv_values), 2);
select inv_ret((select v from t.ids where k='g'), '06-01-2026');
select t.must_fail('দুবার ফেরত নয়', $q$select inv_ret((select v from t.ids where k='g'))$q$, 'আগেই ফেরত');
select t.eq('ফেরতে মূলধন নগদে', t.pos('cash'), 14500);
select inv_ret((select v from t.ids where k='g'), '', true);
select t.eq('আবার চালু', t.pos('invest'), 7000);
select t.must_fail('কারণ ছাড়া বাতিল নয়', $q$select inv_void((select v from t.ids where k='g'), 'x')$q$, 'কারণ লিখুন');
select inv_void((select v from t.ids where k='g'), 'ভুল এন্ট্রি');
select t.eq('বাতিলে সব নগদে', t.pos('cash'), 14500);
select t.must_fail('অ্যাডমিনও সরাসরি বিনিয়োগ লেখেন না', $q$update investments set amount = 1$q$, 'permission denied');
select t.who('00000000-0000-0000-0000-00000000000b');
select t.must_fail('সদস্য বিনিয়োগ দেন না', $q$select inv_add('x', 100, '')$q$, 'admin_only');
select t.must_fail('সদস্য আয়-ব্যয় লেখেন না', $q$select ledger_add('in', 100, '', 'x', null, 'hand')$q$, 'admin_only');
reset role;
select t.eq('প্রতিটি ভাউচার সমান', t.unbalanced(), 0);
select t.eq('খাতা = টেবিলের অবস্থা', (select count(*) from private.j_state() s join private.j_book() b using (code) where round(s.bal) <> round(b.bal)), 0);

select 'ব্যাংক জমা, বিনিয়োগ ও আয়-ব্যয়ের সব পরীক্ষা পাস ✅' as result;
