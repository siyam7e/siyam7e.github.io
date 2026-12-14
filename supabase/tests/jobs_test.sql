-- নির্ধারিত সময়ের কাজের পরীক্ষা: রিমাইন্ডার, গিরবির মেয়াদ, লক্ষ্য, বছর বন্ধের তাগিদ, কাজের লগ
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
create function t.body(title_like text, who uuid default null) returns text language sql as $$
  select body from notifications where title like title_like and (who is null or who = any (recipients)) order by id desc limit 1 $$;
create function t.title(g text) returns text language sql as $$ select title from notifications where grp = g order by id desc limit 1 $$;
grant execute on all functions in schema t to authenticated;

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
update settings set value = '[]' where key = 'spr';
insert into summary (key, value) values ('prev', 50000);
-- বীণা জানু–মার্চ, চন্দন জানু–এপ্রিল দিয়েছেন; ইমন (নিষ্ক্রিয়) শুধু জানুয়ারি
insert into contributions values ('M-02',2026,0,2000), ('M-02',2026,1,2000), ('M-02',2026,2,2000),
  ('M-03',2026,0,1000), ('M-03',2026,1,1000), ('M-03',2026,2,1000), ('M-03',2026,3,1000), ('M-05',2026,0,1000);
-- আগের মাসগুলোর জরিমানা হিসাব হয়ে গেছে (স্বয়ংক্রিয় জরিমানা এই পরীক্ষার বিষয় নয়)
insert into fine_runs (year, month, skipped) select 2026, m, true from generate_series(0, 11) m;

-- ===================== ১. পেন্ডিং রিকোয়েস্টের রিমাইন্ডার =====================
select t.at('2026-03-10 12:00+06');
select t.is('রিকোয়েস্ট না থাকলে কিছু নয়', private.rem_pend(), 'নেই');
insert into payments (id, member_id, amount, sent_date, kind, year, month, last4, created_at)
values ('P1', 'M-03', 1000, '10-03-2026', 'contribution', 2026, 4, '1234', '2026-03-10 09:00+06');
select t.is('৬ ঘণ্টার কম পুরোনো হলে এখনো নয়', private.rem_pend(), 'এখনো নতুন');
update payments set created_at = '2026-03-10 05:00+06' where id = 'P1';
select t.is('৭ ঘণ্টা পুরোনো: জানানো', private.rem_pend(), '১টি জানানো');
select t.eq('ক্যাশিয়ার ও অ্যাডমিন দুজনেই পান', (select cardinality(recipients) from notifications where grp = 'pend'), 2);
select t.has('কত পুরোনো লেখা', t.body('⏳ ১টি রিকোয়েস্ট অপেক্ষায়'), '৭ ঘণ্টা');
select t.is('একটু পরে আবার নয়', private.rem_pend(), 'আগেই জানানো');
select t.at('2026-03-10 23:30+06');
select t.is('রাতে চুপ', private.rem_pend(), 'চুপের সময়');
select t.at('2026-03-11 10:00+06');
insert into fine_wait values ('M-03', 2026, 4);
select t.is('পরের দিন আবার', private.rem_pend(), '১টি জানানো');
select t.eq('পুরোনো বার্তার জায়গায় নতুনটি (একটিই থাকে)', (select count(*) from notifications where grp = 'pend'), 1);
select t.is('জরিমানা আটকে থাকলে লাল', t.title('pend'), '🔴 ১টি রিকোয়েস্ট অপেক্ষায়');
select t.has('জরিমানা আটকে থাকার কথা', t.body('🔴%'), 'জরিমানা আটকে আছে');
select t.has('দিনে লেখা', t.body('🔴%'), '১ দিন');
-- ক্যাশিয়ার প্যানেল বন্ধ থাকলে কাউকে জানানো হয় না
update settings set value = 'false' where key = 'cash_on';
select t.is('ক্যাশিয়ার প্যানেল বন্ধ', private.rem_pend(), 'নেই');
update settings set value = 'true' where key = 'cash_on';
delete from fine_wait;
update payments set status = 'cancelled' where id = 'P1';

-- ===================== ২. চাঁদার রিমাইন্ডার (এপ্রিল) =====================
-- ১ এপ্রিল সকাল ১০টা: বীণার এপ্রিল বাকি; চন্দন দিয়েছেন; ইমন নিষ্ক্রিয়
select t.at('2026-04-01 09:05+06');
select private.hourly_run();
select t.eq('সকাল ১০টার আগে নয়', t.n('📅 চাঁদার সময় শুরু'), 0);
select t.at('2026-04-01 10:05+06');
select private.hourly_run();
select t.eq('বীণা পেলেন', t.n('📅 চাঁদার সময় শুরু', '00000000-0000-0000-0000-00000000000b'), 1);
select t.eq('শুধু বীণা', t.n('📅 চাঁদার সময় শুরু'), 1);
select t.is('পুরো টাকা ও জরিমানার কথা', t.body('📅 চাঁদার সময় শুরু'),
  'এপ্রিল মাসের চাঁদা ২,০০০ ৳ — অনুগ্রহ করে ৫ তারিখের মধ্যে পাঠান। সময়মতো না দিলে জরিমানা ৪০০ ৳।');
select t.at('2026-04-01 11:05+06');
select private.hourly_run();
select t.eq('দিনে একবারই', t.n('📅 চাঁদার সময় শুরু'), 1);
-- ২ তারিখে কিছু নয়
select t.at('2026-04-02 10:05+06');
select private.hourly_run();
select t.eq('২ তারিখে রিমাইন্ডার নয়', (select count(*) from notifications where grp = 'due-3'), 1);
-- ৩ তারিখ: আংশিক দিয়েছেন
insert into contributions values ('M-02', 2026, 3, 1000);
select t.at('2026-04-03 10:05+06');
select private.hourly_run();
select t.is('৩ তারিখ', t.title('due-3'), '⏳ ২ দিন বাকি');
select t.has('বাকিটুকু লেখা', t.body('⏳ ২ দিন বাকি'), 'আরও ১,০০০ ৳ বাকি');
select t.eq('বীণার কাছে একটিই চাঁদার বার্তা', (select count(*) from notifications where grp = 'due-3'), 1);
-- ৪ তারিখ: বাকিটুকুর রিকোয়েস্ট যাচাইয়ের অপেক্ষায় → রিমাইন্ডার নয়
insert into payments (id, member_id, amount, sent_date, kind, year, month, last4, created_at)
values ('P2', 'M-02', 1000, '04-04-2026', 'contribution', 2026, 3, '1234', '2026-04-04 08:00+06');
select t.at('2026-04-04 10:05+06');
select private.hourly_run();
select t.is('পেন্ডিং দিয়ে পূরণ হলে নয়', t.title('due-3'), '⏳ ২ দিন বাকি');
update payments set status = 'cancelled' where id = 'P2';
-- ৫ তারিখ সকাল ১০টা ও সৌদি বিকেল ৫টা
select t.at('2026-04-05 10:05+06');
select private.hourly_run();
select t.is('৫ তারিখ সকাল', t.title('due-3'), '🚨 আজ শেষ দিন');
select t.at('2026-04-05 16:59+03');
select private.hourly_run();
select t.is('সৌদি বিকেল ৫টার আগে নয়', t.title('due-3'), '🚨 আজ শেষ দিন');
select t.at('2026-04-05 17:02+03');
select private.hourly_run();
select t.is('সৌদি বিকেল ৫টা', t.title('due-3'), '⏰ শেষ সময় ঘনিয়ে এসেছে');
select t.has('শেষ সময় লেখা', t.body('⏰ শেষ সময় ঘনিয়ে এসেছে'), '৫ তারিখ রাত ১২টা');
select t.at('2026-04-05 18:02+03');
select private.hourly_run();
select t.eq('বিকেলেরটা একবারই', (select count(*) from notifications where title = '⏰ শেষ সময় ঘনিয়ে এসেছে'), 1);

-- ===================== ৩. কাল শেষ হওয়া ভোট =====================
insert into polls (id, question, options, ends_on) values ('V1', 'নতুন জমি কেনা হবে?', array['হ্যাঁ','না'], '2026-04-11');
insert into polls (id, question, options, ends_on, is_open) values ('V2', 'বন্ধ ভোট', array['হ্যাঁ','না'], '2026-04-11', false);
insert into votes (poll_id, user_id, member_id, choice) values ('V1', '00000000-0000-0000-0000-00000000000b', 'M-02', 0);
select t.at('2026-04-10 10:05+06');
select private.hourly_run();
select t.eq('যাঁরা ভোট দেননি (অ্যাডমিন ও চন্দন)', (select cardinality(recipients) from notifications where grp = 'poll-V1'), 2);
select t.eq('ভোট দেওয়া বীণা পাননি', t.n('🗳️ কাল ভোট শেষ', '00000000-0000-0000-0000-00000000000b'), 0);
select t.eq('বন্ধ ভোটের কথা নয়', (select count(*) from notifications where grp = 'poll-V2'), 0);

-- ===================== ৪. গিরবির মেয়াদ =====================
insert into investments (id, sector, amount, owner, until_date) values ('I1', 'বাড়ির পাশের জমি', 50000, 'করিম', '2026-05-01');
insert into investments (id, sector, amount, until_date, returned_on) values ('I2', 'ফেরত আসা জমি', 10000, '2026-04-15', '2026-04-01');
insert into investments (id, sector, amount, until_date, voided_at) values ('I3', 'বাতিল', 10000, '2026-04-15', now());
select t.at('2026-04-10 12:00+06');
select t.eq('৩০ দিনের মধ্যে: একবার', private.inv_remind(), 1);
select t.eq('একই ধাপে আবার নয়', private.inv_remind(), 0);
select t.is('মালিক ও দিন লেখা', t.body('⏰ গিরবির মেয়াদ'), 'বাড়ির পাশের জমি (করিম) — ২১ দিন বাকি · ০১-০৫-২০২৬');
select t.eq('শুধু অ্যাডমিন পান', (select cardinality(recipients) from notifications where title = '⏰ গিরবির মেয়াদ' limit 1), 1);
select t.at('2026-04-25 12:00+06');
select t.eq('৭ দিনের মধ্যে আবার', private.inv_remind(), 1);
select t.at('2026-04-30 12:00+06');
select t.eq('১ দিন আগে', private.inv_remind(), 1);
select t.at('2026-05-03 12:00+06');
select t.eq('মেয়াদ পেরোলে একবার', private.inv_remind(), 1);
select t.has('মেয়াদ পেরিয়ে গেছে', t.body('⏰ গিরবির মেয়াদ'), 'মেয়াদ পেরিয়ে গেছে');
select t.eq('তারপর আর নয়', private.inv_remind(), 0);
delete from investments;

-- ===================== ৫. লক্ষ্য ও অগ্রগতি =====================
-- লক্ষ্য = ৫০,০০০ + (বীণা ২ + চন্দন ১) × ১,০০০ × ১২ + ইমনের দেওয়া ১,০০০ = ৮৭,০০০
-- জমা = ৫০,০০০ + চাঁদা (৭,০০০ + ৪,০০০ + ১,০০০) = ৬২,০০০ → ৭১.৩%
select t.eq('লক্ষ্য', (private.goal_calc()->>'goal')::int, 87000);
select t.eq('জমা', (private.goal_calc()->>'tot')::int, 62000);
select t.eq('ধাপ ৫০%', (private.goal_calc()->>'ms')::int, 50);
delete from private.job_state where k like 'gl_%';
select t.is('প্রথমবার চুপচাপ ধাপ রাখা', private.goal_run(), 'ধাপ রাখা: 50');
select t.eq('প্রথমবার কাউকে জানানো হয় না', t.n('লক্ষ্যের%'), 0);
insert into contributions select 'M-03', 2026, m, 1000 from generate_series(4, 8) m;   -- ৬৭,০০০ → ৭৭%
select t.is('৭৫% পার', private.goal_run(), 'জানানো: 75%');
select t.eq('সবাই পান (সক্রিয় ৩ জন)', (select cardinality(recipients) from notifications where title = 'লক্ষ্যের ৭৫% পূরণ'), 3);
select t.has('বাকি টাকা লেখা', t.body('লক্ষ্যের ৭৫% পূরণ'), 'আর ২০,০০০ ৳ বাকি');
select t.is('একই ধাপে আবার নয়', private.goal_run(), 'একই ধাপ');
delete from contributions where member_id = 'M-03' and month between 4 and 8;
select t.is('নামলে চুপচাপ', private.goal_run(), 'ধাপ রাখা: 50');
insert into contributions select 'M-03', 2026, m, 1000 from generate_series(4, 8) m;
select t.is('আবার পার হলে আবার জানানো', private.goal_run(), 'জানানো: 75%');
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000b');
select t.eq('সদস্য লক্ষ্য দেখেন', (goal_view()->>'goal')::int, 87000);
select t.who('00000000-0000-0000-0000-00000000000e');
select t.must_fail('বন্ধ অ্যাকাউন্ট দেখেন না', $q$select goal_view()$q$, 'login_required');
reset role;

-- ===================== ৬. বছর বন্ধের তাগিদ =====================
select t.at('2026-12-31 10:05+06');
select private.hourly_run();
select t.eq('বছরের মধ্যে তাগিদ নয়', t.n('🗓️ বছর বন্ধ করুন'), 0);
select t.at('2027-01-02 10:05+06');
select private.hourly_run();
select t.eq('নতুন বছরে বন্ধ না হলে অ্যাডমিনকে', t.n('🗓️ বছর বন্ধ করুন', '00000000-0000-0000-0000-00000000000a'), 1);
select t.at('2027-01-03 10:05+06');
select private.hourly_run();
select t.eq('প্রতিদিন, তবে একটিই থাকে', t.n('🗓️ বছর বন্ধ করুন'), 1);
select t.eq('নতুন বছরে আগের বছরের চাঁদার রিমাইন্ডার নয়', (select count(*) from notifications where grp = 'due-0'), 0);

-- ===================== ৭. কাজের লগ =====================
select private.job('ভুল পরীক্ষা', 'select (1/0)::text');
insert into login_history (user_id, kind, at) values ('00000000-0000-0000-0000-00000000000b', 'use', '2026-09-01');
select t.has('পুরোনো রেকর্ড মোছা', private.prune(), 'লগইন 1');
set role authenticated;
select t.who('00000000-0000-0000-0000-00000000000a');
select t.eq('ভুল ধরা পড়ে', (select fails_24h from jobs_status() where job = 'ভুল পরীক্ষা'), 1);
select t.has('ভুলের কারণ', (select info from jobs_status() where job = 'ভুল পরীক্ষা'), 'division by zero');
select t.eq('সব কাজ চলেছে', (select count(*) from jobs_status() where job in
  ('sus_expire','session_expire','fine_auto','journal_check','pend_remind','inv_remind','goal','due_remind','due_remind_late','year_remind','poll_remind','prune')), 12);
select t.eq('আসল কাজগুলোতে ভুল নেই', (select count(*) from jobs_status() where job <> 'ভুল পরীক্ষা' and not ok), 0);
select t.who('00000000-0000-0000-0000-00000000000c');
select t.must_fail('ক্যাশিয়ার কাজের লগ দেখেন না', $q$select * from jobs_status()$q$, 'admin_only');
select t.must_fail('অ্যাপ থেকে ঘণ্টার কাজ চালানো যায় না', $q$select private.hourly_run()$q$, 'permission denied');
reset role;

select 'নির্ধারিত সময়ের সব কাজের পরীক্ষা পাস ✅';
