-- বছর শেষের পরীক্ষা (সময় ২০ ডিসেম্বর ২০২৬, ঢাকা)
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
create function t.arr(mem text) returns numeric language sql security definer as $$ select coalesce(sum(amount), 0) from arrears where member_id = mem and status = 'due' $$;
create function t.prev() returns numeric language sql security definer as $$ select value from summary where key = 'prev' $$;
create function t.year() returns int language sql security definer as $$ select private.cur_year() $$;
create function t.closed(fid text) returns int language sql security definer as $$ select closed_year from fines where id = fid $$;
create function t.pk(mem text) returns jsonb language sql security definer as $$ select coalesce(private.pk_calc(mem), '[]') $$;
create function t.pk_n(mem text, k text) returns int language sql security definer as $$ select count(*)::int from jsonb_array_elements(t.pk(mem)) x where x->>'kind' = k $$;
create function t.dl(y int, m int) returns timestamptz language sql security definer as $$ select private.fn_dl(y, m) $$;
create function t.bal(c text) returns numeric language sql security definer as $$ select abs(bal) from private.j_book() where code = c $$;
create function t.last_act() returns text language sql security definer as $$ select action from journal order by id desc limit 1 $$;
create function t.last_diff() returns numeric language sql security definer as $$
  select sum(debit) - sum(credit) from journal where voucher = (select voucher from journal order by id desc limit 1) $$;
create function t.n_notif(tl text) returns int language sql security definer as $$ select count(*)::int from notifications where title = tl $$;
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
 ('00000000-0000-0000-0000-00000000000c','M-03','চন্দন','chan','cashier',true,false),
 ('00000000-0000-0000-0000-00000000000e','M-05','ইমন','emon','member',true,false);
-- অ্যাডমিনের 2FA চালু (না হলে অ্যাডমিন কিছু বদলাতে পারেন না)
insert into auth.mfa_factors (user_id) select user_id from profiles where role = 'admin';
-- জুন ২০২৬-এ নাম প্রতি ১,০০০ বিশেষ চাঁদা
update settings set value = '[{"r":1000,"f":"2026-06","t":"2026-06"}]' where key = 'spr';
insert into summary (key, value) values ('prev', 50000);
-- বীণা (২ নাম): নভেম্বর ছাড়া সব মাস, জুনের বিশেষ ২,০০০ দিয়েছেন
insert into contributions select 'M-02', 2026, m, 2000 from generate_series(0, 11) m where m <> 10;
insert into special_contributions (member_id, year, month, amount) values ('M-02', 2026, 5, 2000);
-- চন্দন (১ নাম): ডিসেম্বর বাকি; জুনের বিশেষ দিয়েছিলেন কিন্তু তা বাতিল হয়েছে
insert into contributions select 'M-03', 2026, m, 1000 from generate_series(0, 10) m;
insert into special_contributions (member_id, year, month, amount, voided_at, voided_by, void_reason) values ('M-03', 2026, 5, 1000, now(), 'অ্যাডমিন', 'ভুল এন্ট্রি');
-- ইমন: কিছুই দেননি, ২০২৫-এর বকেয়া ১,৫০০ আছে (পরে নিষ্ক্রিয় হবেন)
insert into arrears (id, member_id, year, month, amount) values ('AE', 'M-05', 2025, 11, 1500);
insert into fines (id, member_id, year, month, amount, status, reason) values
 ('FP', 'M-03', 2026, 1, 300, 'paid', 'দেরি'),     -- পরিশোধিত → আর্কাইভ, তহবিলে যোগ
 ('FD', 'M-02', 2026, 10, 400, 'due', 'দেরি'),     -- সক্রিয়ের বাকি → চলতি তালিকায় থাকে
 ('FE', 'M-05', 2026, 1, 200, 'due', 'দেরি');      -- নিষ্ক্রিয়ের বাকি → আর্কাইভ
insert into fines (id, member_id, year, month, amount, status, reason, voided_at, voided_by, void_reason) values
 ('FV', 'M-02', 2026, 3, 500, 'paid', 'দেরি', now(), 'অ্যাডমিন', 'ভুল');   -- বাতিল → কোথাও গোনা হয় না
select set_config('uif.now', '2026-12-20 12:00+06', false);

set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000a');
select member_set_active('M-05', false);

-- ===================== ১. কে পারেন, কখন পারেন =====================
select t.who('00000000-0000-0000-0000-00000000000b');
select t.must_fail('সদস্য বছর শেষ করেন না', $q$select year_close(2026)$q$, 'admin_only');
select t.must_fail('সদস্য আগে-দেখা পান না', $q$select year_close_preview()$q$, 'admin_only');
-- যাচাইয়ের অপেক্ষায় একটি রিকোয়েস্ট (চন্দনের ডিসেম্বর)
reset role;
insert into payments (id, member_id, amount, sent_date, kind, year, month, last4) values ('P1', 'M-03', 1000, '20-12-2026', 'contribution', 2026, 11, '1234');
insert into t.ids values ('p1', 'P1');
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000c');
select t.must_fail('ক্যাশিয়ার বছর শেষ করেন না', $q$select year_close(2026)$q$, 'admin_only');
select t.who('00000000-0000-0000-0000-00000000000a');
select t.must_fail('পেন্ডিং থাকলে বছর শেষ নয়', $q$select year_close(2026)$q$, 'পেন্ডিং');
select t.eq('আগে-দেখায় পেন্ডিং গোনা', (year_close_preview()->>'pending')::int, 1);
select set_payment_status((select v from t.ids where k = 'p1'), 'rejected');
select t.must_fail('ভুল বছর লিখলে নয়', $q$select year_close(2025)$q$, 'সঠিক বছর');
select t.must_fail('পরের বছর লিখলেও নয়', $q$select year_close(2027)$q$, 'সঠিক বছর');

-- ===================== ২. আগে দেখা (কিছু লেখে না) =====================
-- তহবিলে যোগ = চাঁদা (২২,০০০ + ১১,০০০) + বিশেষ ২,০০০ + পরিশোধিত জরিমানা ৩০০
select t.eq('আগে-দেখা: তহবিলে যোগ', (year_close_preview()->>'added')::int, 35300);
select t.eq('আগে-দেখা: বকেয়া কয়টি', (year_close_preview()->>'arrN')::int, 3);
select t.eq('আগে-দেখা: বকেয়া মোট', (year_close_preview()->>'arrT')::int, 4000);
select t.eq('আগে-দেখায় তালিকা পাঠানো হয় না', (year_close_preview() ? 'arrears')::int, 0);
select t.eq('আগে-দেখায় কিছু বদলায়নি', t.prev(), 50000);
select t.eq('আগে-দেখায় বছর একই', t.year(), 2026);

-- ===================== ৩. বছর শেষ =====================
insert into t.ids values ('r', year_close(2026)::text);
select t.eq('ফল: বছর', ((select v from t.ids where k = 'r')::jsonb->>'year')::int, 2026);
select t.eq('ফল: তহবিলে যোগ', ((select v from t.ids where k = 'r')::jsonb->>'added')::int, 35300);
select t.eq('ফল: বকেয়া মোট', ((select v from t.ids where k = 'r')::jsonb->>'arrT')::int, 4000);
select t.eq('পূর্ববর্তী তহবিল', t.prev(), 85300);
select t.eq('নতুন বছর ২০২৭', t.year(), 2027);
select t.eq('বন্ধের সময় রাখা', (select count(*) from settings where key = 'year_closed_at' and value::timestamptz = '2026-12-20 12:00+06'), 1);
-- বকেয়া
select t.eq('বীণার নভেম্বর বকেয়া', t.arr('M-02'), 2000);
select t.eq('চন্দনের জুনের বিশেষ (বাতিল হওয়ায়) + ডিসেম্বর বকেয়া', t.arr('M-03'), 2000);
select t.eq('চন্দনের বকেয়া মাসভিত্তিক', (select count(*) from arrears where member_id = 'M-03' and year = 2026 and month in (5, 11)), 2);
select t.eq('বকেয়ার উৎস লেখা', (select count(*) from arrears where source = '২০২৬ বছর শেষ'), 3);
select t.eq('নিষ্ক্রিয়ের নতুন বকেয়া নেই', (select count(*) from arrears where member_id = 'M-05' and year = 2026), 0);
select t.eq('নিষ্ক্রিয়ের পুরোনো বকেয়া ০', t.arr('M-05'), 0);
select t.eq('বকেয়া বাদের কারণ লেখা', (select jsonb_array_length(edits) from arrears where id = 'AE'), 1);
-- জরিমানা
select t.eq('পরিশোধিত জরিমানা আর্কাইভে', t.closed('FP'), 2026);
select t.eq('নিষ্ক্রিয়ের বাকি জরিমানা আর্কাইভে', t.closed('FE'), 2026);
select t.eq('সক্রিয়ের বাকি জরিমানা চলতি তালিকায়', coalesce(t.closed('FD'), 0), 0);
select t.eq('বাতিল জরিমানা ছোঁয়া হয়নি', coalesce(t.closed('FV'), 0), 0);
-- হিসাব খাতা: আয় → পূর্ববর্তী তহবিল, এক ভাউচার
select t.eq('শেষ ভাউচার বছর শেষের', (t.last_act() = 'year_close')::int, 1);
select t.eq('ভাউচারে ডেবিট = ক্রেডিট', t.last_diff(), 0);
select t.eq('চাঁদার আয় খাত শূন্য', coalesce(t.bal('4100'), 0), 0);
select t.eq('বিশেষ চাঁদার আয় খাত শূন্য', coalesce(t.bal('4200'), 0), 0);
select t.eq('জরিমানার আয় খাত শূন্য', coalesce(t.bal('4300'), 0), 0);
select t.eq('পূর্ববর্তী তহবিল খাত', t.bal('3100'), 85300);
select t.eq('খাতা = টেবিলের অবস্থা', jsonb_array_length(journal_view()->'diff'), 0);
-- বিজ্ঞপ্তি
select t.eq('সবাইকে নতুন বছরের খবর', t.n_notif('📅 নতুন বছর ২০২৭'), 1);
-- আবার চালানো যায় না (বছর বদলে গেছে)
select t.must_fail('একই বছর দুবার নয়', $q$select year_close(2026)$q$, 'সঠিক বছর');

-- ===================== ৪. নতুন বছরে বকেয়া =====================
select set_config('uif.now', '2027-01-02 12:00+06', false);
select t.eq('বীণার বকেয়ায় আগের বছর', t.pk_n('M-02', 'arrears'), 1);
select t.eq('বীণার চলতি জরিমানা', t.pk_n('M-02', 'fine'), 1);
select t.eq('বীণার জানুয়ারি', t.pk_n('M-02', 'contribution'), 1);
select t.who('00000000-0000-0000-0000-00000000000b');
select t.eq('বীণা একসাথে দেবেন: ২,০০০ + ৪০০ + ২,০০০', (my_dues()->>'total')::int, 4400);
select t.who('00000000-0000-0000-0000-00000000000c');
select t.eq('চন্দন একসাথে দেবেন: ২,০০০ + ১,০০০', (my_dues()->>'total')::int, 3000);
select t.who('00000000-0000-0000-0000-00000000000a');
select t.eq('নিষ্ক্রিয়ের কাছে বকেয়া নেই', jsonb_array_length(t.pk('M-05')), 0);
-- ইমন আবার সক্রিয় হলেও আর্কাইভের জরিমানা ও বাদ দেওয়া বকেয়া ফেরে না
select member_set_active('M-05', true);
select t.eq('আর্কাইভের জরিমানা ফেরে না', t.pk_n('M-05', 'fine'), 0);
select t.eq('বাদ দেওয়া বকেয়া ফেরে না', t.pk_n('M-05', 'arrears'), 0);
select member_set_active('M-05', false);
select t.eq('জানুয়ারির শেষ সময় স্বাভাবিক (ডিসেম্বরেই বন্ধ)', (t.dl(2027, 0) = '2027-01-05 21:00+00')::int, 1);

-- ===================== ৫. দেরিতে বন্ধ (১০ জানুয়ারি ২০২৮) =====================
select set_config('uif.now', '2028-01-10 12:00+06', false);
-- ২০২৭-এ কেউ কিছু দেননি: বীণা ১২ × ২,০০০, চন্দন ১২ × ১,০০০
select t.eq('দেরিতে: তহবিলে কিছু যোগ নয়', (year_close(2027)->>'added')::int, 0);
select t.eq('তহবিল অপরিবর্তিত', t.prev(), 85300);
select t.eq('বীণার বকেয়া', t.arr('M-02'), 2000 + 24000);
select t.eq('চন্দনের বকেয়া', t.arr('M-03'), 2000 + 12000);
select t.eq('বীণার বাকি জরিমানা এখনো চলতি', coalesce(t.closed('FD'), 0), 0);
select t.eq('নতুন বছর ২০২৮', t.year(), 2028);
-- জানুয়ারির শেষ সময় = বন্ধের দিন (সৌদি) + ৫ দিনের রাত ১২টা
select t.eq('জানুয়ারির শেষ সময় বাড়ল', (t.dl(2028, 0) = '2028-01-15 21:00+00')::int, 1);
select t.eq('ফেব্রুয়ারি বদলায় না', (t.dl(2028, 1) = '2028-02-05 21:00+00')::int, 1);
select t.eq('খাতা = টেবিলের অবস্থা (দ্বিতীয় বছর)', jsonb_array_length(journal_view()->'diff'), 0);

reset role;
select 'বছর শেষের সব পরীক্ষা পাস ✅';
