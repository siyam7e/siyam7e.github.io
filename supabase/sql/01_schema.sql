-- =====================================================================
-- UIF → Supabase, ধাপ ২ক: টেবিল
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
--   Script Properties (সেটিং)             → settings
-- টাকা সবসময় পূর্ণ সংখ্যায় (৳), ঋণাত্মক নয়।
-- =====================================================================

-- API দিয়ে দেখা যায় না এমন স্কিমা: শুধু সার্ভার (service_role / Edge Function) ব্যবহার করে
create schema if not exists private;
revoke all on schema private from public;

-- ---------- সদস্য ----------
create table public.members (
  id            text primary key check (id ~ '^M-[0-9]{2,}$'),          -- M-01, M-02 …
  name          text not null unique check (length(trim(name)) between 1 and 80),
  shares        numeric(6,2) not null check (shares > 0),               -- নাম সংখ্যা (মাসিক চাঁদা = নাম × ১০০০)
  active        boolean not null default true,                          -- নিষ্ক্রিয় হলে হিসাব থাকে, লগইন বন্ধ
  former_names  text[] not null default '{}',                           -- আগের নাম
  -- সবাই দেখতে পারেন এমন তথ্য (Members শিটের কলাম A, B, H, L, M)
  full_name     text,
  profession    text,
  join_date     text,
  monthly_note  text,
  created_at    timestamptz not null default now()
);

-- ব্যক্তিগত তথ্য: শুধু নিজে, অ্যাডমিন ও মডারেটর (মোবাইল ক্যাশিয়ারও, আলাদা ফাংশনে)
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

-- ---------- ব্যবহারকারী (লগইন) ----------
-- প্রতিটি লগইন একটি Supabase Auth ব্যবহারকারী; ইমেইল হবে <username>@uif.invalid (কৃত্রিম, কোথাও মেইল যায় না)
create table public.profiles (
  user_id         uuid primary key references auth.users(id) on delete cascade,
  member_id       text unique references public.members(id) on update cascade on delete set null,
  display_name    text not null,                                        -- Users শিটের নাম
  username        text not null unique check (username ~ '^[a-z0-9._]{3,20}$'),
  role            text not null default 'member' check (role in ('admin','moderator','cashier','member')),
  active          boolean not null default true,
  must_change_pw  boolean not null default true,                        -- অ্যাডমিনের দেওয়া পাসওয়ার্ড → আগে নিজেরটা দিতে হবে
  last_seen       timestamptz,
  created_at      timestamptz not null default now()
);
-- একসাথে একজনই ক্যাশিয়ার
create unique index profiles_one_cashier on public.profiles ((true)) where role = 'cashier';

-- পুরনো Apps Script পাসওয়ার্ড (sha256$লবণ$হ্যাশ)। প্রথম সফল লগইনে Supabase-এ সরিয়ে এখান থেকে মুছে যায়।
create table private.legacy_passwords (
  user_id  uuid primary key references auth.users(id) on delete cascade,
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
  ('fcm_vapid',  '', true);      -- Service account কখনো এখানে নয়: Edge Function secret-এ

-- ---------- চাঁদা ----------
create table public.contributions (
  member_id  text not null references public.members(id) on update cascade on delete restrict,
  year       int  not null check (year between 2020 and 2100),
  month      smallint not null check (month between 0 and 11),          -- ০ = জানুয়ারি
  amount     int  not null check (amount > 0),
  primary key (member_id, year, month)
);

-- ---------- জরিমানা ----------
create table public.fines (
  id           text primary key default ('F' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  member_id    text not null references public.members(id) on update cascade on delete restrict,
  year         int  not null check (year between 2020 and 2100),
  month        smallint check (month between 0 and 11),                 -- null = "পুরোনো"
  amount       int  not null check (amount > 0),
  status       text not null default 'due' check (status in ('due','paid')),
  closed_year  int,                                                     -- বছর শেষে পরিশোধিতগুলো এই বছরের আর্কাইভে যায়
  created_at   timestamptz not null default now()
);
create index on public.fines (member_id);
-- একই সদস্যের একই মাসে একটির বেশি খোলা জরিমানা নয়
create unique index fines_one_open on public.fines (member_id, year, month) where closed_year is null and month is not null;

-- ---------- টাকা জমার রিকোয়েস্ট ----------
create table public.payments (
  id           text primary key default ('P' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  created_at   timestamptz not null default now(),
  member_id    text not null references public.members(id) on update cascade on delete restrict,
  last4        text not null default '' check (last4 ~ '^([0-9]{4})?$'),
  amount       int  not null check (amount > 0),
  sent_date    text not null,
  kind         text not null check (kind in ('contribution','fine')),
  year         int  not null,
  month        smallint check (month between 0 and 11),                 -- চাঁদার মাস
  fine_id      text references public.fines(id) on delete set null,     -- জরিমানা হলে কোনটি
  method       text not null default 'MFS' check (length(method) <= 30),
  status       text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  verified_by  text,
  verified_at  timestamptz,
  history      jsonb not null default '[]',
  check ((kind = 'contribution' and month is not null) or (kind = 'fine'))
);
create index on public.payments (member_id);
create index on public.payments (status);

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
  current_value  int  not null default 0 check (current_value >= 0),
  note           text not null default '',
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
  created_by  text not null default '',
  created_at  timestamptz not null default now(),
  check (
    (type = 'in'  and from_acc is null and to_acc is not null) or
    (type = 'out' and from_acc is not null and to_acc is null) or
    (type = 'tr'  and from_acc is not null and to_acc is not null and from_acc <> to_acc)
  )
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
  created_at  timestamptz not null default now()
);
create table public.push_prefs (
  user_id  uuid primary key references public.profiles(user_id) on delete cascade,
  prefs    jsonb not null default '{}'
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
