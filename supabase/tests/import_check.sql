-- শিট থেকে আনার পরীক্ষা (tests/import_test.sh চালায়): নকল ওয়ার্কবুকের প্রত্যাশিত ফল
create or replace function pg_temp.eq(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL %: পাওয়া % , চাই %', what, got, want; end if;
end $$;
select pg_temp.eq('সদস্য', (select count(*) from public.members), 4::bigint);
select pg_temp.eq('আগের নাম', (select former_names from public.members where id = 'M-02'), array['করিম উদ্দিন']);
select pg_temp.eq('প্রাক্তন নিষ্ক্রিয়', (select active::text || left_on from public.members where id = 'X-01'), 'false2025-02-15');
select pg_temp.eq('পুরো NID শুধু আলাদা টেবিলে', (select nid_last4 from public.member_private where member_id = 'M-02'), '6789');
select pg_temp.eq('লগইন', (select string_agg(username || ':' || role, ',' order by username) from public.profiles), 'admin1:admin,karim:cashier,rahim:member,salam:member');
select pg_temp.eq('auth ব্যবহারকারী', (select count(*) from auth.users), 4::bigint);
select pg_temp.eq('সাধারণ লেখার পাসওয়ার্ড হ্যাশ', (select l.hash = encode(sha256(convert_to(l.salt || 'plainPw#9', 'UTF8')), 'hex')
  from private.legacy_passwords l join public.profiles p using (user_id) where p.username = 'rahim'), true);
select pg_temp.eq('s2 পাসওয়ার্ড', (select kind || iters from private.legacy_passwords l join public.profiles p using (user_id) where p.username = 'admin1'), 's21500');
select pg_temp.eq('পাসওয়ার্ড নেই', (select count(*) from private.legacy_passwords l join public.profiles p using (user_id) where p.username = 'salam'), 0::bigint);
select pg_temp.eq('স্থগিত', (select suspended_until from public.profiles where username = 'rahim'), '2026-12-31 18:00:00+00'::timestamptz);
select pg_temp.eq('চাঁদা ২০২৬', (select sum(amount) from public.contributions where year = 2026), 3500::bigint);
select pg_temp.eq('চাঁদা ২০২৫ (আগের নামে)', (select sum(amount) from public.contributions where year = 2025 and member_id = 'M-02'), 22000::bigint);
select pg_temp.eq('টেনে আনা জরিমানা', (select year || '-' || month || '-' || coalesce(closed_year::text, 'open') from public.fines where id = 'F25A'), '2025-2-open');
select pg_temp.eq('আর্কাইভের জরিমানা', (select closed_year from public.fines where id = 'F25B'), 2025);
select pg_temp.eq('বাতিল জরিমানা, দোষ ছিল না', (select voided_at is not null and no_fault from public.fines where id = 'F26X'), true);
select pg_temp.eq('জরিমানার রিকোয়েস্ট', (select fine_id from public.payments where id = 'P2'), 'F25A');
select pg_temp.eq('বকেয়ার রিকোয়েস্ট', (select arrears_id || cash::text from public.payments where id = 'P3'), 'A2true');
select pg_temp.eq('বাতিলের কারণ', (select void_reason from public.payments where id = 'P4'), 'ভুল টাকা');
select pg_temp.eq('ইতিহাস', (select history->1->>'status' from public.payments where id = 'P4'), 'cancelled: ভুল টাকা');
select pg_temp.eq('আগের বছরের রিকোয়েস্ট', (select year from public.payments where id = 'P0'), 2025);
select pg_temp.eq('বকেয়ার সংশোধন', (select (edits->0->>'old')::int from public.arrears where id = 'A1'), 2000);
select pg_temp.eq('রশিদের ছাপ', (select count(*) || coalesce(max(path), '-') from public.receipts), '2-');
select pg_temp.eq('ব্যাংক জমা বাতিল', (select void_reason from public.bank_deposits where id = 'BD-002'), 'ভুল');
select pg_temp.eq('বাতিল খরচ', (select voided_at is not null from public.ledger where id = 'L9'), true);
select pg_temp.eq('ফেরত দেওয়া বিনিয়োগ', (select returned_on from public.investments where id = 'I2'), '2025-10-01'::date);
select pg_temp.eq('হস্তান্তর বাতিল', (select void_reason from public.transfers where id = 'T1'), 'ভুল');
select pg_temp.eq('ভোট (একজন একবার)', (select count(*) from public.votes), 2::bigint);
select pg_temp.eq('নোটিফিকেশন (অচেনা বাদ)', (select string_agg(cardinality(recipients)::text, ',' order by id) from public.notifications), '2,1');
select pg_temp.eq('পড়া', (select count(*) from public.notification_state s join public.profiles p using (user_id) where p.username = 'karim' and read_at is not null), 1::bigint);
select pg_temp.eq('সরানো', (select count(*) from public.notification_state where hidden), 1::bigint);
select pg_temp.eq('পুশ পছন্দ', (select prefs->>'vote' from public.push_prefs), '0');
select pg_temp.eq('নোটিশের ক্রম', (select title from public.notices order by id desc limit 1), 'নতুনটা');
select pg_temp.eq('খারাপ লিংক বাদ', (select count(*) from public.images), 1::bigint);
select pg_temp.eq('তারিখের ঘর', (select count(*) from public.login_history where at = '2026-12-11 02:30:00+00'), 1::bigint);
select pg_temp.eq('জরিমানা চালানোর চিহ্ন', (select string_agg(month || ':' || skipped, ',' order by month) from public.fine_runs), '0:false,1:true');
select pg_temp.eq('অপেক্ষার তালিকা', (select count(*) from public.fine_wait), 1::bigint);
select pg_temp.eq('সেটিং', (select string_agg(value, ',' order by key) from public.settings where key in ('year', 'cash_on', 'pay_num')), 'false,01700000000,2026');
select pg_temp.eq('খাতা মেলানো', private.j_check(), null::text);
select pg_temp.eq('ব্যালান্স সমান', (select sum(debit) = sum(credit) from public.journal), true);
select pg_temp.eq('ইমপোর্টের চিহ্ন', (select count(*) from private.job_state where k = 'import_at'), 1::bigint);
select 'আনার পরীক্ষা পাস ✅';
