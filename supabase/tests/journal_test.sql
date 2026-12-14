-- হিসাব খাতার পরীক্ষা: প্রতিটি টাকার কাজে একটিই সমান (ডেবিট = ক্রেডিট) ভাউচার, আর খাতা = টেবিলের অবস্থা।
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
create function t.who(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
-- শেষ ভাউচারের একটি খাতের অঙ্ক (ডেবিট ধনাত্মক, ক্রেডিট ঋণাত্মক)
create function t.last(acc text) returns numeric language sql security definer as $$
  select coalesce(sum(debit - credit), 0) from journal where account = acc
     and voucher = (select voucher from journal order by id desc limit 1) $$;
create function t.vouchers() returns bigint language sql security definer as $$ select count(distinct voucher) from journal $$;
create function t.unbalanced() returns bigint language sql security definer as $$
  select count(*) from (select voucher from journal group by voucher having sum(debit) <> sum(credit)) x $$;
create function t.last_desc() returns text language sql security definer as $$ select description from journal order by id desc limit 1 $$;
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
update settings set value = '[{"r":1000,"f":"2026-03","t":"2026-03"}]' where key = 'spr';
select set_config('uif.now', '2026-01-02 12:00+03', false);

-- ===================== ১. প্রারম্ভিক ব্যালান্স =====================
insert into summary (key, value) values ('prev', 50000);
select t.eq('একটি ভাউচার', t.vouchers(), 1);
select t.eq('তহবিল ক্রেডিট', t.last('3100'), -50000);
select t.eq('নগদ ডেবিট', t.last('1100'), 50000);
select t.eq('আবার মেলালে কিছু লেখা হয় না', (select count(*) from journal where voucher = private.j_sync('auto_check')), 0);

-- ===================== ২. ক্যাশ জমা =====================
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000d');
insert into t.ids values ('jan', cash_payment('M-02', 'contribution', 0, null, 1000)->>'id');
select t.eq('ক্যাশে নতুন ভাউচার', t.vouchers(), 2);
select t.eq('নিয়মিত চাঁদা ক্রেডিট', t.last('4100'), -1000);
select t.eq('নগদ ডেবিট', t.last('1100'), 1000);
select t.like('বিবরণে কাজের নাম', t.last_desc(), 'ক্যাশ জমা · জানুয়ারি মাসের চাঁদা%');
select t.eq('কে করলেন', (select count(*) from journal where who = 'দীপু'), 2);
-- মার্চ (বিশেষ হার ১,০০০): একটি কাজ, দুটি টেবিল বদলায় → তবু একটিই ভাউচার, তিন লাইনে
insert into t.ids values ('mar', cash_payment('M-02', 'contribution', 2, null, 2000)->>'id');
select t.eq('এক কাজে এক ভাউচার', t.vouchers(), 3);
select t.eq('নিয়মিত অংশ', t.last('4100'), -1000);
select t.eq('বিশেষ অংশ', t.last('4200'), -1000);
select t.eq('নগদ মোট', t.last('1100'), 2000);
select t.must_fail('ক্যাশিয়ার খাতায় লিখতে পারেন না', $q$insert into journal (voucher, account, debit) values ('X','1100',1)$q$, 'permission denied');
select t.eq('ক্যাশিয়ার খাতা দেখেন', (jsonb_array_length(journal_view()->'rows') > 0)::int, 1);

-- ===================== ৩. অ্যাডমিনের বাতিল = উল্টো ভাউচার =====================
select t.who('00000000-0000-0000-0000-00000000000a');
select delete_payment((select v from t.ids where k='mar'), 'ভুল এন্ট্রি');
select t.eq('উল্টো ভাউচার', t.vouchers(), 4);
select t.eq('চাঁদা ডেবিট (উল্টো)', t.last('4100'), 1000);
select t.eq('বিশেষ ডেবিট (উল্টো)', t.last('4200'), 1000);
select t.eq('নগদ ক্রেডিট', t.last('1100'), -2000);
select t.like('বিবরণে কারণ', t.last_desc(), 'রিকোয়েস্ট বাতিল (অ্যাডমিন) · ভুল এন্ট্রি');
-- পরিশোধিত জরিমানা যোগ = আয়
select fine_add('M-02', 0, 200, true);
select t.eq('জরিমানা আয়', t.last('4300'), -200);
-- বাকি জরিমানায় টাকা আসেনি → খাতায় কিছু নয়
select fine_add('M-02', 1, 200, false);
select t.eq('বাকি জরিমানায় ভাউচার নেই', t.vouchers(), 5);

-- ===================== ৪. আয়-ব্যয় ও বিনিয়োগ =====================
select t.must_fail('অ্যাডমিনও আয়-ব্যয় সরাসরি লেখেন না', $q$insert into ledger (type, category, amount, from_acc) values ('out','x',1,'hand')$q$, 'permission denied');
select ledger_add('out', 50, '05-01-2026', 'ব্যাংক চার্জ', 'bank');
select t.eq('ব্যাংক চার্জ = ট্যাক্স খাত', t.last('5100'), 50);
select t.like('বিবরণে খাত', t.last_desc(), 'আয়-ব্যয় এন্ট্রি · ব্যাংক চার্জ%');
select ledger_add('out', 300, '05-01-2026', 'সদস্যকে ফেরত', 'hand');
select t.eq('ফেরত আলাদা খাতে', t.last('3200'), 300);
select ledger_add('in', 700, '05-01-2026', 'গিরবির নাফা', null, 'hand');
select t.eq('নাফা = বিনিয়োগের লাভ', t.last('4400'), -700);
select ledger_add('tr', 1000, '05-01-2026', 'ব্যাংকে জমা', 'hand', 'bank');
select t.eq('হাত → ব্যাংক বদলে ভাউচার নেই', t.vouchers(), 8);
insert into t.ids values ('inv', inv_add('গিরবি জমি', 20000, '01-01-2026'));
select t.eq('বিনিয়োগ ডেবিট', t.last('1200'), 20000);
select t.eq('নগদ কমে', t.last('1100'), -20000);
select inv_ret((select v from t.ids where k='inv'), '06-01-2026');
select t.eq('ফেরত এলে নগদে ফেরে', t.last('1100'), 20000);

-- ===================== ৫. সব মিলছে কিনা =====================
select t.eq('প্রতিটি ভাউচার সমান', t.unbalanced(), 0);
select t.eq('খাতা = টেবিলের অবস্থা', jsonb_array_length(journal_view()->'diff'), 0);
select t.eq('মোট ডেবিট = মোট ক্রেডিট', (journal_view()->>'dr')::numeric - (journal_view()->>'cr')::numeric, 0);
-- নগদ = ৫০,০০০ + ১,০০০ + ২০০ − ৫০ − ৩০০ + ৭০০
select t.who('00000000-0000-0000-0000-00000000000b');
select t.must_fail('সাধারণ সদস্য খাতা দেখেন না', $q$select journal_view()$q$, 'শুধু ক্যাশিয়ার');
select t.must_fail('অ্যাপ খাতা মেলানো নিজে ডাকতে পারে না', $q$select private.j_sync('x')$q$, 'permission denied');
reset role;
select t.eq('নগদের ব্যালান্স', (select bal from private.j_book() where code = '1100'), 51550);

-- ===================== ৬. ড্যাশবোর্ড থেকে সরাসরি বদল (ট্রিগার এড়িয়ে) ঘণ্টার যাচাইয়ে ধরা পড়ে =====================
alter table summary disable trigger j_sync;
update summary set value = 49000 where key = 'prev';
alter table summary enable trigger j_sync;
select t.eq('অমিল দেখা যাচ্ছে', (select count(*) from private.j_state() s join private.j_book() b using (code) where s.bal <> b.bal), 2);
select t.eq('যাচাইয়ে ভাউচার পড়ে', (private.j_check() is not null)::int, 1);
select t.like('কারণ লেখা', t.last_desc(), 'সরাসরি বদল ধরা পড়েছে');
select t.eq('তারপর মিলে গেছে', (select count(*) from private.j_state() s join private.j_book() b using (code) where s.bal <> b.bal), 0);
select t.eq('সব শেষে প্রতিটি ভাউচার সমান', t.unbalanced(), 0);
select t.eq('খাতার কিছু মোছা বা বদলানো যায় না (অ্যাপ থেকে)', (select count(*) from information_schema.role_table_grants
  where table_schema='public' and table_name='journal' and grantee='authenticated' and privilege_type <> 'SELECT'), 0);

select 'হিসাব খাতার সব পরীক্ষা পাস ✅' as result;
