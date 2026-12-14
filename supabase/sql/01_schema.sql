-- =====================================================================
-- UIF → Supabase, ধাপ ২ক: টেবিল (সার্ভার 9.21-এর সাথে মেলানো)
-- Supabase Dashboard → SQL Editor-এ ক্রমানুসারে চালান: 01, 02, 03, 04।
-- কোনো আসল ডাটা ঢোকানোর আগে চারটি ফাইলই চালাতে হবে।
--
-- শিট → টেবিল:
--   Contributions (+ Contributions_YYYY)  → members + contributions
--   Members                               → members (সবার দেখার কলাম) + member_private (ব্যক্তিগত)
--   MemberIDs                             → members.id, members.former_names
--   Users                                 → profiles (+ পুরনো পাসওয়ার্ড: private.legacy_passwords)
--   Fines (+ Fines_YYYY)                  → fines
--   Payments                              → payments
--   Summary, Investments, Notices, Rules,
--   Images, Ledger, Polls, Votes, Log     → একই নামের টেবিল
--   Push                                  → push_devices
--   Special (+ Special_YYYY)              → special_contributions
--   Arrears                               → arrears
--   Journal                               → journal (+ accounts)
--   InvValues                             → inv_values
--   Transfers, Refunds, NewShares         → transfers, refunds, new_shares
--   BankDeposits, Receipts                → bank_deposits, receipts (ছবি Supabase Storage-এ)
--   Notifs                                → notifications, notification_state
--   Photos                                → member_photos (ছবি Storage-এ)
--   Logins, Suspensions                   → login_history, suspensions
--   Voided                                → প্রতিটি টেবিলে voided_at / voided_by / void_reason
--   Script Properties (সেটিং)             → settings
-- টাকা সবসময় পূর্ণ সংখ্যায় (৳), ঋণাত্মক নয়।
-- =====================================================================

-- API দিয়ে দেখা যায় না এমন স্কিমা: শুধু সার্ভার (service_role / Edge Function) ব্যবহার করে
create schema if not exists private;
revoke all on schema private from public;

-- ---------- সদস্য ----------
create table public.members (
  id            text primary key check (id ~ '^[MX]-[0-9]{2,}$'),       -- M-01 … বর্তমান, X-01 … প্রাক্তন
  name          text not null unique check (length(trim(name)) between 1 and 80),
  name_en       text not null default '' check (length(name_en) <= 80),  -- ইংরেজি মোডের নাম (Members ঘর N)
  shares        numeric(6,1) not null check (shares >= 0 and shares * 2 = trunc(shares * 2)),   -- নাম সংখ্যা (অর্ধেক চলে); সব নাম হস্তান্তরে ০
  active        boolean not null default true,                          -- নিষ্ক্রিয় = টাকা ফেরত নিয়ে বের হয়েছেন; আর সক্রিয় হন না
  left_on       date,
  former_names  text[] not null default '{}',                           -- আগের নাম
  -- সবাই দেখতে পারেন এমন তথ্য (Members শিটের কলাম A, B, H, L, M)
  full_name     text,
  profession    text,
  join_date     text,
  monthly_note  text,
  created_at    timestamptz not null default now()
);

-- ব্যক্তিগত তথ্য: আগের অ্যাপের মতো সব সক্রিয় সদস্য দেখেন (সিদ্ধান্ত ১৪-১২-২০২৬); পুরো NID শুধু অ্যাডমিন (member_nid)
create table public.member_private (
  member_id          text primary key references public.members(id) on update cascade on delete cascade,
  father_name        text,
  mother_name        text,
  present_address    text,
  permanent_address  text,
  birth_date         text,
  nid_last4          text check (nid_last4 is null or nid_last4 ~ '^[0-9]{0,4}$'),   -- NID-এর শুধু শেষ ৪ সংখ্যা
  mobile             text,
  email              text
);
-- পুরো NID: শুধু অ্যাডমিন। অন্যরা member_private.nid_last4 দেখেন
create table public.member_nid (
  member_id  text primary key references public.members(id) on update cascade on delete cascade,
  nid        text not null check (nid ~ '^[0-9]{4,20}$')
);
-- সদস্যের ছবি: ফাইল Storage-এর photos বাকেটে (<member_id>.jpg); এখানে শুধু সংস্করণ
create table public.member_photos (
  member_id   text primary key references public.members(id) on update cascade on delete cascade,
  version     int  not null default 1,
  updated_by  text not null default '',
  updated_at  timestamptz not null default now()
);

-- ---------- ব্যবহারকারী (লগইন) ----------
-- প্রতিটি লগইন একটি Supabase Auth ব্যবহারকারী; ইমেইল হবে <username>@uif.invalid (কৃত্রিম, কোথাও মেইল যায় না)
create table public.profiles (
  user_id         uuid primary key references auth.users(id) on delete cascade,
  member_id       text unique references public.members(id) on update cascade on delete set null,
  display_name    text not null,                                        -- Users শিটের নাম
  username        text not null unique check (username ~ '^[a-z0-9._]{3,20}$'),
  role            text not null default 'member' check (role in ('admin','cashier','member')),
  active          boolean not null default true,
  must_change_pw  boolean not null default true,                        -- অ্যাডমিনের দেওয়া পাসওয়ার্ড → আগে নিজেরটা দিতে হবে
  suspended_until timestamptz,                                          -- সাময়িক স্থগিত (এই সময়ের পর নিজে থেকে চালু)
  suspend_reason  text not null default '' check (length(suspend_reason) <= 200),
  last_seen       timestamptz,
  created_at      timestamptz not null default now()
);
-- একসাথে একজনই ক্যাশিয়ার
create unique index profiles_one_cashier on public.profiles ((true)) where role = 'cashier';

-- পুরনো Apps Script পাসওয়ার্ড। প্রথম সফল লগইনে Supabase-এ সরিয়ে এখান থেকে মুছে যায়।
--   sha256: SHA-256(লবণ + পাসওয়ার্ড)   ("sha256$লবণ$হ্যাশ")
--   s2:     পাসওয়ার্ডকে চাবি করে HMAC-SHA256, iters বার ("s2$বার$লবণ$হ্যাশ")
-- শিটে সাধারণ লেখায় থাকা পাসওয়ার্ড আনার সময়ই sha256 করে আনা হয়; সাধারণ লেখা কখনো এখানে আসে না।
create table private.legacy_passwords (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  kind     text not null default 'sha256' check (kind in ('sha256','s2')),
  iters    int  not null default 1 check (iters between 1 and 100000),
  salt     text not null,
  hash     text not null check (hash ~ '^[0-9a-f]{64}$')
);

-- লগইনের ব্যর্থ চেষ্টা (ইউজারনেম ও IP অনুযায়ী সীমা)
create table private.login_attempts (
  id        bigint generated always as identity primary key,
  username  text not null,
  ip        text not null,
  ok        boolean not null,
  at        timestamptz not null default now()
);
create index on private.login_attempts (username, at);
create index on private.login_attempts (ip, at);

-- ---------- সাধারণ সেটিং ----------
create table public.settings (
  key        text primary key,
  value      text not null default '',
  is_public  boolean not null default true          -- false = শুধু অ্যাডমিন/স্টাফ
);
insert into public.settings (key, value, is_public) values
  ('year',       '2026', true),
  ('est',        '০২ | ২০২৫', true),
  ('slogan',     'ঐক্য • বিনিয়োগ • উন্নয়ন', true),
  ('msgr',       '', true),
  ('cash_on',    'true', true),
  ('pay_num',    '', true),
  ('pay_type',   '', true),
  ('pay_wa',     '', true),
  ('rem_tpl',    '', false),
  ('fcm_cfg',    '', true),      -- Firebase web config: পাবলিক-ই (অ্যাপকে জানতে হয়)
  ('fcm_vapid',  '', true),      -- Service account কখনো এখানে নয়: Edge Function secret-এ
  -- মাসিক বিশেষ চাঁদার হার: [{r: প্রতি নামে, f: "YYYY-MM", t: "YYYY-MM"}]
  ('spr', '[{"r":4000,"f":"2025-12","t":"2025-12"},{"r":1000,"f":"2026-03","t":"2026-03"},{"r":4000,"f":"2026-06","t":"2026-06"},{"r":1000,"f":"2026-09","t":"2026-09"},{"r":4000,"f":"2026-12","t":"2026-12"},{"r":3000,"f":"2027-01","t":"2027-12"}]', true),
  ('mnt_on',  'false', true),    -- রক্ষণাবেক্ষণ: চালু থাকলে শুধু অ্যাডমিন
  ('mnt_bn',  'অ্যাপের রক্ষণাবেক্ষণের কাজ চলছে। কিছুক্ষণ পর আবার চেষ্টা করুন।', true),
  ('mnt_en',  'The app is under maintenance. Please try again a little later.', true),
  ('mnt_at',  '', true),         -- রক্ষণাবেক্ষণ কখন চালু হলো
  ('nf_lock', '{}', true),       -- অ্যাডমিনের লক করা নোটিফিকেশনের ধরন
  ('pi_req',  '', false),        -- ক্যাশিয়ারের নাম্বার-বদলের রিকোয়েস্ট (json)
  ('year_closed_at', '', true);  -- আগের বছর বন্ধের সময় (জানুয়ারির শেষ সময় বাড়ানোর জন্য)

-- ---------- চাঁদা ----------
create table public.contributions (
  member_id  text not null references public.members(id) on update cascade on delete restrict,
  year       int  not null check (year between 2020 and 2100),
  month      smallint not null check (month between 0 and 11),          -- ০ = জানুয়ারি
  amount     int  not null check (amount > 0),                          -- শুধু নিয়মিত অংশ (নাম × ১,০০০ পর্যন্ত)
  primary key (member_id, year, month)
);

-- বিশেষ চাঁদা: মাসযুক্ত হলে সেই মাসের জমা; month null = মাস ছাড়া (অতিরিক্ত/পুরোনো)
create table public.special_contributions (
  id           text primary key default ('S' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  entry_date   date not null default (now() at time zone 'Asia/Dhaka')::date,
  member_id    text not null references public.members(id) on update cascade on delete restrict,
  year         int  not null check (year between 2020 and 2100),
  month        smallint check (month between 0 and 11),
  amount       int  not null check (amount > 0),
  note         text not null default '' check (length(note) <= 200),
  source       text not null default '' check (length(source) <= 60),   -- যেমন "মাসিক P…" (রিকোয়েস্ট থেকে ভাগ হওয়া অংশ)
  created_by   text not null default '',
  created_at   timestamptz not null default now(),
  voided_at    timestamptz, voided_by text, void_reason text
);
create index on public.special_contributions (member_id, year, month);

-- আগের বছরের বকেয়া চাঁদা (বছর শেষে সক্রিয় সদস্যের বাকি; মাফ নেই, শুধু কারণসহ সংশোধন)
create table public.arrears (
  id          text primary key default ('A' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  member_id   text not null references public.members(id) on update cascade on delete restrict,
  year        int  not null check (year between 2020 and 2100),
  month       smallint not null check (month between 0 and 11),
  amount      int  not null check (amount >= 0),
  status      text not null default 'due' check (status in ('due','paid')),
  source      text not null default '' check (length(source) <= 120),   -- কোথা থেকে (হস্তান্তর হলে তার বিবরণ)
  origin      text not null default '',                                  -- হস্তান্তরে এলে আসল সদস্যের আইডি
  edits       jsonb not null default '[]',                               -- সংশোধনের ইতিহাস (কারণসহ)
  created_at  timestamptz not null default now()
);
create index on public.arrears (member_id, status);

-- ---------- জরিমানা ----------
create table public.fines (
  id           text primary key default ('F' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  member_id    text not null references public.members(id) on update cascade on delete restrict,
  year         int  not null check (year between 2020 and 2100),
  month        smallint check (month between 0 and 11),                 -- null = "পুরোনো"
  amount       int  not null check (amount > 0),
  status       text not null default 'due' check (status in ('due','paid')),
  reason       text not null default '' check (length(reason) <= 200),
  auto         boolean not null default false,                          -- স্বয়ংক্রিয় (সময় পেরোনো) জরিমানা
  closed_year  int,                                                     -- বছর শেষে পরিশোধিতগুলো এই বছরের আর্কাইভে যায়
  created_at   timestamptz not null default now(),
  voided_at    timestamptz, voided_by text, void_reason text,
  no_fault     boolean not null default false,                          -- বাতিলের কারণ "সদস্যের দোষ ছিল না"
  superseded_at timestamptz                                             -- "দোষ ছিল না" বাতিলের পর আবার জরিমানা বসলে
);
create index on public.fines (member_id);
-- এক সদস্যের এক মাসে একটির বেশি জরিমানা নয় (বাতিলগুলো বাদে)
create unique index fines_one_per_month on public.fines (member_id, year, month) where voided_at is null and month is not null;

-- স্বয়ংক্রিয় জরিমানা: কোন মাসে চলেছে, আর সময়মতো পাঠানো রিকোয়েস্ট যাচাইয়ের অপেক্ষায় কারা
create table public.fine_runs (
  year   int not null, month smallint not null check (month between 0 and 11),
  ran_at timestamptz not null default now(), count int not null default 0, skipped boolean not null default false,
  primary key (year, month)
);
create table public.fine_wait (
  member_id text not null references public.members(id) on update cascade on delete cascade,
  year int not null, month smallint not null check (month between 0 and 11),
  primary key (member_id, year, month)
);

-- ---------- টাকা জমার রিকোয়েস্ট ----------
create table public.payments (
  id           text primary key default ('P' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  created_at   timestamptz not null default now(),
  member_id    text not null references public.members(id) on update cascade on delete restrict,
  last4        text not null default '' check (last4 ~ '^([0-9]{4})?$'),
  amount       int  not null check (amount > 0),
  sent_date    text not null,
  kind         text not null check (kind in ('contribution','special','fine','arrears')),
  year         int  not null,
  month        smallint check (month between 0 and 11),                 -- চাঁদা/বিশেষ/জরিমানার মাস
  fine_id      text references public.fines(id) on delete set null,     -- জরিমানা হলে কোনটি
  arrears_id   text references public.arrears(id) on delete set null,   -- আগের বছরের বকেয়া হলে কোনটি
  method       text not null default 'MFS' check (length(method) <= 30),
  status       text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  verified_by  text,
  verified_at  timestamptz,
  cash         boolean not null default false,                          -- ক্যাশিয়ারের ক্যাশ জমা (সরাসরি জমা হয়েছে)
  tz_offset    smallint check (tz_offset between -720 and 840),        -- পাঠানোর সময় ফোনের সময় অঞ্চল (মিনিট); শেষ সময়ের হিসাবে
  group_id     text,                                                    -- "বকেয়া একসাথে": দলের প্রথম রিকোয়েস্টের আইডি
  receipt      text not null default '' check (receipt in ('','1','x')),   -- ব্যাংক রশিদ: 1 = আছে, x = মুছে গেছে
  history      jsonb not null default '[]',
  void_reason  text,                                                    -- অ্যাডমিনের কারণসহ বাতিল
  check ((kind in ('contribution','special') and month is not null) or (kind = 'fine' and fine_id is not null) or (kind = 'arrears' and arrears_id is not null))
);
create index on public.payments (member_id);
create index on public.payments (status);
create index on public.payments (group_id);

-- ব্যাংক রশিদের ছবি (ফাইল Storage-এর receipts বাকেটে); ছবি মুছলেও ছাপ থাকে, যাতে একই ছবি আবার না আসে
create table public.receipts (
  payment_id   text primary key,                                        -- পেমেন্ট বা ব্যাংক জমার আইডি (BD-…)
  member_id    text references public.members(id) on update cascade on delete set null,
  path         text,                                                    -- Storage-এ ফাইলের পথ; মুছলে null
  sha256       text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  dhash        text not null default '' check (dhash ~ '^[0-9a-f]*$'),  -- ৩২×৩২ ধূসর ছাপ (প্রায়-একই ছবি ধরতে)
  size_bytes   int  not null default 0,
  created_at   timestamptz not null default now(),
  deleted_note text not null default '',
  similar_to   text not null default ''                                 -- দেখতে প্রায় একই আগের রশিদের আইডি
);
create index receipts_sha on public.receipts (sha256);   -- বাতিল রিকোয়েস্টের ছবি আবার দেওয়া যায়, তাই unique নয়

-- ক্যাশিয়ারের ব্যাংক জমা (হাতের নগদ → ব্যাংক); মোট ফান্ড বদলায় না
create table public.bank_deposits (
  id           text primary key,                                        -- BD-001 …
  entry_date   date not null,
  amount       int  not null check (amount > 0),
  note         text not null default '' check (length(note) <= 200),
  created_by   text not null default '',
  created_at   timestamptz not null default now(),
  verified_by  text, verified_at timestamptz,
  voided_at    timestamptz, voided_by text, void_reason text,
  receipt      text not null default '' check (receipt in ('','1','x'))
);

-- কাকে কখন WhatsApp রিমাইন্ডার পাঠানো হলো
create table public.reminders (
  member_id  text primary key references public.members(id) on update cascade on delete cascade,
  sent_at    timestamptz not null default now()
);

-- ---------- সারাংশ, বিনিয়োগ, নোটিশ, নিয়ম, ছবি ----------
create table public.summary (
  key    text primary key check (key in ('prev','jisan','tax','profit','irr')),
  value  numeric not null default 0 check (value >= 0)
);

create table public.investments (
  id             text primary key default ('I' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  sector         text not null check (length(sector) between 1 and 120),
  amount         int  not null check (amount > 0),
  invest_date    text not null default '',
  current_value  int  not null default 0 check (current_value >= 0),    -- শুধু দেখানো, হিসাবে ধরা হয় না
  value_date     text not null default '',
  note           text not null default '',
  owner          text not null default '' check (length(owner) <= 60),  -- গিরবি রেজিস্টার: মালিক
  land           text not null default '' check (length(land) <= 40),   -- জমির পরিমাণ
  until_date     date,                                                  -- মেয়াদ শেষ
  returned_on    date,                                                  -- মূলধন নগদে ফেরত এলে
  created_at     timestamptz not null default now(),
  voided_at      timestamptz, voided_by text, void_reason text
);
-- বিনিয়োগের বর্তমান মূল্যের ইতিহাস
create table public.inv_values (
  id             bigint generated always as identity primary key,
  investment_id  text not null references public.investments(id) on delete cascade,
  value_date     text not null,
  value          int  not null check (value >= 0),
  created_by     text not null default '',
  created_at     timestamptz not null default now()
);

create table public.notices (
  id          bigint generated always as identity primary key,
  notice_date text not null default '',
  title       text not null default '' check (length(title) <= 200),
  body        text not null default '' check (length(body) <= 5000),
  created_at  timestamptz not null default now()
);

create table public.rules (
  id        bigint generated always as identity primary key,
  title     text not null check (length(trim(title)) between 1 and 200),
  body      text not null default '' check (length(body) <= 5000),
  position  int  not null default 0
);

create table public.images (
  id    bigint generated always as identity primary key,
  url   text not null check (url ~* '^https?://' and length(url) <= 1000),
  note  text not null default ''
);

-- ---------- আয়-ব্যয়ের খাতা ----------
create table public.ledger (
  id          text primary key default ('L' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  entry_date  text not null default '',
  type        text not null check (type in ('in','out','tr')),
  category    text not null default '' check (length(category) <= 60),
  amount      int  not null check (amount > 0),
  from_acc    text check (from_acc in ('hand','bank')),
  to_acc      text check (to_acc in ('hand','bank')),
  note        text not null default '' check (length(note) <= 200),
  investment_id text not null default '' check (length(investment_id) <= 30),   -- আয় হলে কোন বিনিয়োগের লাভ
  created_by  text not null default '',
  created_at  timestamptz not null default now(),
  voided_at   timestamptz, voided_by text, void_reason text,
  check (
    (type = 'in'  and from_acc is null and to_acc is not null) or
    (type = 'out' and from_acc is not null and to_acc is null) or
    (type = 'tr'  and from_acc is not null and to_acc is not null and from_acc <> to_acc)
  )
);

-- ---------- হিসাব খাতা (Double-Entry) ----------
create table public.accounts (
  code  text primary key,
  name  text not null,
  side  char(1) not null check (side in ('D','C'))                     -- স্বাভাবিক দিক
);
insert into public.accounts values
  ('1100','নগদ (ক্যাশিয়ারের হাতে)','D'), ('1200','বিনিয়োগ (গিরবি ইত্যাদি)','D'),
  ('2100','জিসানের সঞ্চয় (দায়)','C'),   ('3100','পূর্ববর্তী বছরের তহবিল','C'),
  ('3200','সদস্যকে ফেরত','D'),            ('4100','নিয়মিত চাঁদা','C'),
  ('4200','বিশেষ চাঁদা','C'),             ('4300','জরিমানা','C'),
  ('4400','বিনিয়োগের লাভ','C'),          ('4900','অন্যান্য আয়','C'),
  ('5100','ব্যাংক ট্যাক্স','D'),          ('5200','সেচ খরচ','D'),
  ('5900','অন্যান্য ব্যয়','D');
-- প্রতিটি ভাউচারের ডেবিট = ক্রেডিট; কিছু মোছা হয় না, ভুল হলে উল্টো ভাউচার
create table public.journal (
  id          bigint generated always as identity primary key,
  voucher     text not null,
  at          timestamptz not null default now(),
  account     text not null references public.accounts(code),
  debit       numeric(14,2) not null default 0 check (debit >= 0),
  credit      numeric(14,2) not null default 0 check (credit >= 0),
  description text not null default '',
  action      text not null default '',
  who         text not null default '',
  check ((debit > 0) <> (credit > 0))
);
create index on public.journal (voucher);
create index on public.journal (account);

-- ---------- শেয়ার হস্তান্তর, নতুন নাম, ফেরত ----------
create table public.transfers (
  id            text primary key default ('T' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  entry_date    date not null,
  year          int  not null,
  month         smallint not null check (month between 0 and 11),      -- এই মাস থেকে নতুন নাম সংখ্যা
  from_member   text not null references public.members(id) on update cascade,
  to_member     text not null references public.members(id) on update cascade,
  shares        numeric(6,1) not null check (shares > 0),
  moved_amount  int  not null default 0,                               -- স্থানান্তরিত জমা (৳)
  reason        text not null default '' check (length(reason) <= 200),
  new_member    boolean not null default false,                        -- গ্রহীতা নতুন সদস্য
  donor_prev_id text not null default '',
  recv_due_months jsonb not null default '[]',                         -- গ্রহীতার দায়ে আসা মাস
  fine_changes  jsonb not null default '{}',                           -- জরিমানা ও বকেয়ার বদল (বাতিলে ফেরাতে)
  donor_paid_months jsonb not null default '[]',                       -- দাতার আগে দেওয়া মাস
  created_by    text not null default '',
  created_at    timestamptz not null default now(),
  voided_at     timestamptz, voided_by text, void_reason text,
  check (from_member <> to_member)
);
create table public.new_shares (
  id           text primary key default ('N' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  entry_date   date not null,
  member_id    text not null references public.members(id) on update cascade,
  shares       numeric(6,1) not null check (shares > 0),
  prev_years   int  not null default 0,                                -- পূর্ববর্তী তহবিলে
  this_year    int  not null default 0,
  total        int  not null,
  received_in  text not null check (received_in in ('hand','bank')),
  created_by   text not null default '',
  created_at   timestamptz not null default now()
);
create table public.refunds (
  id           text primary key default ('R' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  entry_date   date not null,
  member_id    text not null references public.members(id) on update cascade,
  deposit      int  not null default 0,
  profit       int  not null default 0,
  total        int  not null,
  paid_from    text not null check (paid_from in ('hand','bank')),
  ledger_id    text references public.ledger(id),
  created_by   text not null default '',
  created_at   timestamptz not null default now()
);

-- ---------- ভোট ----------
create table public.polls (
  id           text primary key default ('V' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  question     text not null check (length(trim(question)) between 1 and 500),
  options      text[] not null check (cardinality(options) between 2 and 8),
  rule         smallint not null default 50 check (rule in (50, 75)),
  ends_on      date,                                                    -- ওই দিন রাত ১১:৫৯ (ঢাকা) পর্যন্ত খোলা
  is_open      boolean not null default true,
  description  text not null default '' check (length(description) <= 300),
  created_at   timestamptz not null default now(),
  edited_at    timestamptz
);

create table public.votes (
  poll_id     text not null references public.polls(id) on delete cascade,
  user_id     uuid not null references public.profiles(user_id) on delete cascade,
  member_id   text references public.members(id) on update cascade on delete set null,
  choice      smallint not null check (choice between 0 and 7),
  created_at  timestamptz not null default now(),
  primary key (poll_id, user_id)                                        -- একজন একবারই
);

-- ---------- পুশ নোটিফিকেশন ----------
create table public.push_devices (
  token       text primary key check (length(token) between 20 and 4096),
  user_id     uuid not null references public.profiles(user_id) on delete cascade,
  device      text not null default '' check (length(device) <= 60),
  created_at  timestamptz not null default now()
);
create table public.push_prefs (
  user_id  uuid primary key references public.profiles(user_id) on delete cascade,
  prefs    jsonb not null default '{}'
);

-- ---------- নোটিফিকেশন সেন্টার ----------
-- যত বার্তা পাঠানো হয় (ফোনে push বন্ধ থাকলেও) সব এখানে জমা থাকে
create table public.notifications (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  recipients  uuid[] not null,
  title       text not null check (length(title) <= 120),
  body        text not null default '' check (length(body) <= 500),
  page        text not null default '',                                -- অ্যাপের কোন পাতা খুলবে
  kind        text not null default 'msg' check (kind in ('pay','not','vote','rule','due','msg','req','sys','inv','gl')),
  sent_by     uuid,
  grp         text not null default ''                                 -- একই দলের নতুনটি পুরোনোটার জায়গা নেয় (যেমন "pend")
);
create index on public.notifications using gin (recipients);
-- প্রত্যেকের পড়া ও সরানো
create table public.notification_state (
  user_id          uuid not null references public.profiles(user_id) on delete cascade,
  notification_id  bigint not null references public.notifications(id) on delete cascade,
  read_at          timestamptz,
  hidden           boolean not null default false,
  primary key (user_id, notification_id)
);

-- ---------- লগইন ইতিহাস ও স্থগিত ----------
create table public.login_history (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  user_id   uuid references public.profiles(user_id) on delete cascade,
  kind      text not null default 'login' check (kind in ('login','use')),   -- use = দিনের প্রথম ব্যবহার
  device    text not null default '' check (length(device) <= 120)
);
create index on public.login_history (at desc);
create table public.suspensions (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  user_id     uuid not null references public.profiles(user_id) on delete cascade,
  reason      text not null check (length(reason) between 1 and 200),
  until       timestamptz not null,
  by_name     text not null default '',
  lifted_at   timestamptz,
  lifted_how  text not null default ''
);

-- ---------- কার্যক্রমের ইতিহাস (ট্রিগার নিজে লেখে; কেউ এডিট করতে পারে না) ----------
create table public.activity_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  user_id    uuid,
  who        text not null default '',
  role       text not null default '',
  action     text not null,
  details    text not null default ''
);
create index on public.activity_log (at desc);
