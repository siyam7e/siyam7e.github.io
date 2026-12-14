-- =====================================================================
-- UIF → Supabase: টাকার হিসাবের নিয়ম (সার্ভার 9.21 থেকে হুবহু)
-- ভাগ: ক) সাহায্যকারী  খ) মাসের নির্ধারিত চাঁদা  গ) শেষ সময়  ঘ) জরিমানার ইঞ্জিন
--      ঙ) টাকা জমা ও যাচাই  চ) অ্যাডমিনের হাতের এন্ট্রি
-- প্রতিটি public ফাংশন একটি লেনদেন: মাঝপথে ভুল হলে কিছুই বদলায় না।
-- অবস্থা: pending = পেন্ডিং, approved = জমা হয়েছে, rejected = হয়নি, cancelled = বাতিল
-- =====================================================================

-- ===================== ক) সাহায্যকারী =====================
create or replace function private.mon_short(m int) returns text language sql immutable set search_path = '' as $$
  select (array['জানু','ফেব্রু','মার্চ','এপ্রি','মে','জুন','জুলা','আগ','সেপ্টে','অক্টো','নভে','ডিসে'])[m + 1] $$;
create or replace function private.mon_full(m int) returns text language sql immutable set search_path = '' as $$
  select (array['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'])[m + 1] $$;
create or replace function private.bn(t text) returns text language sql immutable set search_path = '' as $$
  select translate(t, '0123456789', '০১২৩৪৫৬৭৮৯') $$;
-- টাকা: "১২,৩৪,৫৬৭ ৳" (ভারতীয় দলবদ্ধতা)
create or replace function private.tk(n numeric) returns text language plpgsql immutable set search_path = '' as $$
declare s text := abs(round(coalesce(n, 0)))::bigint::text; h text; r text;
begin
  if length(s) > 3 then
    h := left(s, length(s) - 3); r := right(s, 3);
    while length(h) > 2 loop r := right(h, 2) || ',' || r; h := left(h, length(h) - 2); end loop;
    s := h || ',' || r;
  end if;
  return private.bn(case when n < 0 then '-' else '' end || s) || ' ৳';
end $$;

-- এখনকার সময়। শুধু স্থানীয় পরীক্ষায় (সরাসরি ডাটাবেস সংযোগে) uif.now দিয়ে সময় বসানো যায়;
-- অ্যাপ (PostgREST, session_user = authenticator) থেকে কখনো নয়
create or replace function private.clock() returns timestamptz language sql stable set search_path = '' as $$
  select case when session_user not in ('authenticator', 'supabase_admin') and nullif(current_setting('uif.now', true), '') is not null
              then current_setting('uif.now', true)::timestamptz else now() end $$;

create or replace function private.setting(k text) returns text language sql stable security definer set search_path = '' as $$
  select value from public.settings where key = k $$;

-- সক্রিয় ব্যবহারকারী (লগইন চালু) — নোটিফিকেশনের প্রাপক
create or replace function private.users_of(p_members text[]) returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}') from public.profiles where active and member_id = any (p_members) $$;
create or replace function private.admin_users() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}') from public.profiles where active and role = 'admin' $$;
create or replace function private.staff_users() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}') from public.profiles
   where active and (role = 'admin' or (role = 'cashier' and public.cash_on())) $$;
create or replace function private.all_users() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}') from public.profiles where active $$;

-- নোটিফিকেশন সেন্টারে লেখা (ফোনে push পরে আলাদা কাজ পাঠায়); p_except = যিনি কাজটি করলেন, তাঁকে নয়
-- p_grp: একই দলের (একই প্রাপকদের) আগের বার্তা সরিয়ে নতুনটি — যেমন "৩টি রিকোয়েস্ট অপেক্ষায়" স্তূপ হয় না
create or replace function private.notify(p_to uuid[], p_title text, p_body text, p_page text, p_kind text, p_except uuid default null, p_grp text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare r uuid[] := array(select distinct x from unnest(coalesce(p_to, '{}')) x where p_except is null or x <> p_except);
begin
  if cardinality(r) = 0 then return; end if;
  if coalesce(p_grp, '') <> '' then
    delete from public.notifications where grp = p_grp and recipients @> r and r @> recipients;
  end if;
  insert into public.notifications (recipients, title, body, page, kind, sent_by, grp)
  values (r, left(p_title, 120), left(coalesce(p_body, ''), 500), coalesce(p_page, ''), p_kind, auth.uid(), coalesce(p_grp, ''));
end $$;

create or replace function private.need_reason(p text) returns text language plpgsql immutable set search_path = '' as $$
begin
  if length(trim(coalesce(p, ''))) < 3 then perform private.fail('কারণ লিখুন (কমপক্ষে ৩ অক্ষর)'); end if;
  return left(trim(p), 200);
end $$;

-- যিনি ডাকছেন তিনি কি স্টাফ (অ্যাডমিন, বা ক্যাশিয়ার প্যানেল চালু থাকলে ক্যাশিয়ার)
create or replace function private.staff(a public.profiles) returns boolean language sql stable security definer set search_path = '' as $$
  select a.role = 'admin' or (a.role = 'cashier' and public.cash_on()) $$;
create or replace function private.need_admin(a public.profiles) returns void language plpgsql stable set search_path = '' as $$
begin if a.role <> 'admin' then perform private.fail('admin_only'); end if; end $$;
create or replace function private.need_staff(a public.profiles) returns void language plpgsql stable security definer set search_path = '' as $$
begin if not private.staff(a) then perform private.fail('শুধু ক্যাশিয়ার বা অ্যাডমিন'); end if; end $$;

create or replace function private.member_name(p_id text) returns text language sql stable security definer set search_path = '' as $$
  select name from public.members where id = p_id $$;

-- টাকার কাজের পর হিসাব খাতা মেলানো (ভাগ ৪-এ পূর্ণ হবে)
create or replace function private.after_fin(p_action text, p_desc text default '') returns void
language plpgsql security definer set search_path = '' as $$ begin null; end $$;

-- ===================== খ) মাসের নির্ধারিত চাঁদা =====================
-- মাসিক বিশেষ চাঁদার হার (প্রতি নামে), settings.spr = [{r, f:"YYYY-MM", t:"YYYY-MM"}]; পরের নিয়ম আগেরটার ওপর বসে
create or replace function private.sp_rate(y int, m int) returns int language plpgsql stable security definer set search_path = '' as $$
declare k text := y::text || '-' || lpad((m + 1)::text, 2, '0'); x jsonb; r int := 0;
begin
  for x in select * from jsonb_array_elements(coalesce(nullif(private.setting('spr'), ''), '[]')::jsonb) loop
    if k >= x->>'f' and k <= x->>'t' then r := coalesce((x->>'r')::int, 0); end if;
  end loop;
  return r;
end $$;

-- বছরের কোনো মাসে কারও নাম সংখ্যা: এখনকার সংখ্যা থেকে পরের মাসগুলোর হস্তান্তর উল্টে (shAt)
-- recv_due_months: গ্রহীতার দায়ের মাস (নাম আগেই গ্রহীতার); donor_paid_months: দাতা আগেই পুরো দিয়েছিলেন (নাম দাতার)
create or replace function private.shares_at(p_member text, y int, m int) returns numeric
language plpgsql stable security definer set search_path = '' as $$
declare s numeric; t record;
begin
  select shares into s from public.members where id = p_member;
  if s is null then return 0; end if;
  for t in select * from public.transfers where year = y and voided_at is null loop
    if t.month <= m and not (t.donor_paid_months @> to_jsonb(m)) then continue; end if;
    if t.recv_due_months @> to_jsonb(m) then continue; end if;
    if t.from_member = p_member then s := s + t.shares; end if;
    if t.to_member = p_member then s := s - t.shares; end if;
  end loop;
  return greatest(0, s);
end $$;

-- এই মাসে কতটি নাম হস্তান্তর থেকে পাওয়া "দায়ের নাম" (এগুলোর বাকি চাঁদায় জরিমানা হয় না)
create or replace function private.tr_inh(p_member text, m int) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(shares), 0) from public.transfers
   where year = private.cur_year() and voided_at is null and to_member = p_member and recv_due_months @> to_jsonb(m) $$;

do $$ begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'private' and t.typname = 'due') then
    create type private.due as (s numeric, rate int, exp_reg int, exp int, reg int, sp int, paid int);
  end if;
end $$;

-- একজনের চলতি বছরের এক মাসের নির্ধারিত ও জমা (নিয়মিত + সেই মাসের বিশেষ)
create or replace function private.mon_due(p_member text, m int) returns private.due
language plpgsql stable security definer set search_path = '' as $$
declare y int := private.cur_year(); d private.due;
begin
  if not exists (select 1 from public.members where id = p_member) then return null; end if;
  d.s := private.shares_at(p_member, y, m);
  d.rate := private.sp_rate(y, m);
  d.exp_reg := round(d.s * 1000);
  d.exp := round(d.s * (1000 + d.rate));
  select coalesce(sum(amount), 0) into d.reg from public.contributions where member_id = p_member and year = y and month = m;
  d.sp := 0;
  if d.rate > 0 then
    select coalesce(sum(amount), 0) into d.sp from public.special_contributions
     where member_id = p_member and year = y and month = m and voided_at is null;
  end if;
  d.paid := d.reg + d.sp;
  return d;
end $$;

-- এক মাসে নির্ধারিতের বেশি নয় (যাচাই হওয়া + পেন্ডিং); exact = ঠিক বাকি টাকাই
create or replace function private.mon_cap(p_member text, m int, p_amt int, p_pend boolean, p_excl text, p_exact boolean)
returns void language plpgsql stable security definer set search_path = '' as $$
declare d private.due := private.mon_due(p_member, m); pn int := 0; lft int;
begin
  if d is null then return; end if;
  if p_pend then
    select coalesce(sum(amount), 0) into pn from public.payments
     where member_id = p_member and kind = 'contribution' and year = private.cur_year() and month = m
       and status = 'pending' and id is distinct from p_excl;
  end if;
  lft := greatest(0, d.exp - d.paid - pn);
  if p_amt > lft and lft = 0 then
    perform private.fail(private.mon_full(m) || ' মাসের চাঁদা ' ||
      case when d.paid >= d.exp then 'পুরো জমা হয়ে গেছে' else 'যাচাইয়ের অপেক্ষায় থাকা রিকোয়েস্টসহ পূরণ হয়ে গেছে' end ||
      ' (নির্ধারিত ' || d.exp || ' ৳, জমা ' || d.paid || ' ৳' || case when pn > 0 then ', অপেক্ষায় ' || pn || ' ৳' else '' end ||
      ')। একই মাসে আবার দেওয়া যাবে না।');
  end if;
  if p_amt > lft then
    perform private.fail(private.mon_full(m) || ' মাসের নির্ধারিত ' || d.exp || ' ৳, জমা ' || d.paid || ' ৳' ||
      case when pn > 0 then ', যাচাইয়ের অপেক্ষায় ' || pn || ' ৳' else '' end || ' — এ মাসে সর্বোচ্চ ' || lft || ' ৳ দেওয়া যাবে।');
  end if;
  if p_exact and p_amt <> lft then
    perform private.fail(private.mon_full(m) || ' মাসের চাঁদা ঠিক ' || lft || ' ৳ — কম বা বেশি দেওয়া যাবে না। অ্যাপ নিজে টাকার পরিমাণ বসিয়ে দেয়।');
  end if;
end $$;

-- এই মাসের চাঁদার রিকোয়েস্ট যাচাইয়ের অপেক্ষায় থাকলে হাতে এন্ট্রি নয়
create or replace function private.ch_lock(p_member text, m int) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.payments where member_id = p_member and kind in ('contribution','special')
              and year = private.cur_year() and month = m and status = 'pending') then
    perform private.fail('এই মাসের চাঁদার একটি রিকোয়েস্ট যাচাইয়ের অপেক্ষায় আছে — আগে রিকোয়েস্টটি যাচাই করুন (জমা হয়েছে / হয়নি), তারপর হাতে এন্ট্রি দিন।');
  end if;
end $$;

-- ===================== গ) শেষ সময় =====================
-- সবার শেষ সময় ৫ তারিখ সৌদি রাত ১২টা (UTC ২১:০০)। বছর দেরিতে বন্ধ হলে জানুয়ারির শেষ সময় = বন্ধের দিন (সৌদি) + ৫ দিনের রাত ১২টা
create or replace function private.fn_dl(y int, m int) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare d timestamptz := make_timestamptz(y, m + 1, 5, 21, 0, 0, 'UTC'); c timestamptz; x timestamptz;
begin
  if m <> 0 then return d; end if;
  c := nullif(private.setting('year_closed_at'), '')::timestamptz;
  if c is null or extract(year from c at time zone 'Asia/Riyadh') <> y then return d; end if;
  x := (((c at time zone 'Asia/Riyadh')::date + 5)::timestamp + interval '21 hours') at time zone 'UTC';
  return greatest(d, x);
end $$;

-- প্রত্যেকের শেষ সময় = নিজের দেশের ৫ তারিখ রাত ১২টা (রিকোয়েস্টের সময় অঞ্চল), তবে সৌদি রাত ১২টার পরে নয়
create or replace function private.own_dl(y int, m int, p_off int) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare d timestamptz := private.fn_dl(y, m);
begin
  if p_off is null or d > make_timestamptz(y, m + 1, 5, 21, 0, 0, 'UTC') then return d; end if;
  return least(d, make_timestamptz(y, m + 1, 6, 0, 0, 0, 'UTC') - make_interval(mins => p_off));
end $$;

-- "৬ ডিসেম্বর সকাল ৯:১৫" (সময়টা নিজের দেশের)
create or replace function private.bn_clock(t timestamptz, p_off int) returns text
language plpgsql immutable set search_path = '' as $$
declare l timestamp := (t at time zone 'UTC') + make_interval(mins => p_off); h int := extract(hour from l); mi int := extract(minute from l);
begin
  return private.bn(extract(day from l)::int::text) || ' ' || private.mon_full(extract(month from l)::int - 1) || ' ' ||
    case when h < 4 then 'রাত' when h < 6 then 'ভোর' when h < 12 then 'সকাল' when h < 15 then 'দুপুর'
         when h < 18 then 'বিকেল' when h < 20 then 'সন্ধ্যা' else 'রাত' end || ' ' ||
    private.bn(((h + 11) % 12 + 1)::text || ':' || lpad(mi::text, 2, '0'));
end $$;
-- শেষ সময়: ঠিক রাত ১২টা হলে আগের দিনের "রাত ১২টা"
create or replace function private.bn_dl(t timestamptz, p_off int) returns text
language plpgsql immutable set search_path = '' as $$
declare l timestamp := (t at time zone 'UTC') + make_interval(mins => p_off); p timestamp;
begin
  if extract(hour from l) <> 0 or extract(minute from l) <> 0 then return private.bn_clock(t, p_off); end if;
  p := l - interval '1 minute';
  return private.bn(extract(day from p)::int::text) || ' ' || private.mon_full(extract(month from p)::int - 1) || ' রাত ১২টা';
end $$;

-- ===================== ঘ) জরিমানার ইঞ্জিন =====================
-- স্বয়ংক্রিয় জরিমানার কারণগুলো (হুবহু আগের লেখা)
create or replace function private.fn_txt(k text) returns text language sql immutable set search_path = '' as $$
  select case k
    when 'why'  then 'শেষ সময়ের মধ্যে পুরো চাঁদা আসেনি'
    when 'rej'  then 'সময়মতো পাঠানো রিকোয়েস্ট যাচাইয়ে মেলেনি (হয়নি)'
    when 'cxl'  then 'সময়মতো পাঠানো রিকোয়েস্ট বাতিল করা হয়েছে'
    when 'undo' then 'সময়মতো পাঠানো রিকোয়েস্ট পরে "জমা হয়েছে" — সদস্যের দোষ ছিল না' end $$;

-- শেষ সময়ের পরে আসা (যাচাই হওয়া) টাকা — জরিমানার হিসাবে ধরা হয় না
create or replace function private.fn_late(p_member text, m int) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(amount), 0)::int from public.payments
   where member_id = p_member and kind in ('contribution','special') and year = private.cur_year() and month = m
     and status = 'approved' and created_at > private.own_dl(year, m, tz_offset) $$;

-- শেষ সময়ের আগে পাঠানো রিকোয়েস্ট পেন্ডিং → জরিমানা অপেক্ষায়
create or replace function private.fn_wait(p_member text, m int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.payments
   where member_id = p_member and kind in ('contribution','special') and year = private.cur_year() and month = m
     and status = 'pending' and created_at <= private.own_dl(year, m, tz_offset)) $$;

-- এক মাসের জরিমানা (নাম প্রতি ২০০ ৳); ০ = জরিমানা নয়
create or replace function private.fine_calc(p_member text, m int) returns int
language plpgsql stable security definer set search_path = '' as $$
declare d private.due := private.mon_due(p_member, m); ih numeric;
begin
  if d is null or d.s = 0 then return 0; end if;
  ih := private.tr_inh(p_member, m);
  if ih > 0 then
    d.s := greatest(0, d.s - ih); if d.s = 0 then return 0; end if;
    d.exp := round(d.s * (1000 + d.rate));
  end if;
  d.paid := d.paid - private.fn_late(p_member, m);
  if d.paid >= d.exp then return 0; end if;
  return round(d.s * 200);
end $$;

-- কারণ: সময়মতো রিকোয়েস্ট "হয়নি" → সেটাই; তারপর দেরিতে আসা টাকা; তারপর সময়মতো রিকোয়েস্ট বাতিল; নইলে সাধারণ
create or replace function private.fn_why(p_member text, m int) returns text
language plpgsql stable security definer set search_path = '' as $$
declare y int := private.cur_year(); rj boolean; cx boolean; b record; o int;
begin
  select bool_or(status = 'rejected'), bool_or(status = 'cancelled') into rj, cx from public.payments
   where member_id = p_member and kind in ('contribution','special') and year = y and month = m
     and created_at <= private.own_dl(y, m, tz_offset);
  if rj then return private.fn_txt('rej'); end if;
  select created_at, tz_offset, cash, private.own_dl(y, m, tz_offset) dl into b from public.payments
   where member_id = p_member and kind in ('contribution','special') and year = y and month = m
     and status in ('approved','pending') and created_at > private.own_dl(y, m, tz_offset)
   order by created_at limit 1;
  if found then
    o := coalesce(b.tz_offset, 180);
    return case when b.cash then 'ক্যাশ জমা হয়েছে ' else 'রিকোয়েস্ট পাঠানো হয়েছে ' end ||
           private.bn_clock(b.created_at, o) || '-এ, শেষ সময় ছিল ' || private.bn_dl(b.dl, o);
  end if;
  return case when cx then private.fn_txt('cxl') else private.fn_txt('why') end;
end $$;

-- আগে বাতিল করা জরিমানা আর বসে না
create or replace function private.fine_blocked(p_member text, y int, m int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.fines where member_id = p_member and year = y and month = m
                  and voided_at is not null and superseded_at is null) $$;
create or replace function private.fine_exists(p_member text, y int, m int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.fines where member_id = p_member and year = y and month = m and voided_at is null) $$;

create or replace function private.fine_put(p_member text, m int, p_amt int, p_why text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.fines (member_id, year, month, amount, status, reason, auto)
  values (p_member, private.cur_year(), m, p_amt, 'due', left(p_why, 200), true);
  perform private.notify(private.users_of(array[p_member]), '⚖️ নতুন জরিমানা',
    private.mon_full(m) || ' মাসের জরিমানা ' || private.tk(p_amt) || ' — ' || p_why, 'pay', 'due');
end $$;

-- "জমা হয়েছে" উল্টে গেলে আবার হিসাব (শুধু সেই মাসের স্বয়ংক্রিয় জরিমানার কাজ চলে যাওয়ার পর)
create or replace function private.fn_recheck(p_member text, m int) returns void
language plpgsql security definer set search_path = '' as $$
declare y int := private.cur_year(); v record; famt int;
begin
  if m is null or not exists (select 1 from public.fine_runs where year = y and month = m and not skipped) then return; end if;
  if private.fine_exists(p_member, y, m) then return; end if;
  if private.fine_blocked(p_member, y, m) then
    select * into v from public.fines where member_id = p_member and year = y and month = m
       and voided_at is not null and superseded_at is null order by voided_at desc limit 1;
    if v.void_reason is distinct from private.fn_txt('undo') then return; end if;   -- অ্যাডমিনের বাতিল: আর বসে না
    update public.fines set superseded_at = now() where id = v.id;
    delete from public.fine_wait where member_id = p_member and year = y and month = m;
  end if;
  if not exists (select 1 from public.members where id = p_member and active) then return; end if;
  famt := private.fine_calc(p_member, m); if famt <= 0 then return; end if;
  if private.fn_wait(p_member, m) then
    insert into public.fine_wait values (p_member, y, m) on conflict do nothing; return;
  end if;
  perform private.fine_put(p_member, m, famt, private.fn_why(p_member, m));
end $$;

-- সময়মতো পাঠানো রিকোয়েস্ট পরে "জমা হয়েছে" → সেই মাসের স্বয়ংক্রিয় জরিমানা নিজে থেকে বাতিল
create or replace function private.fn_undo(p_member text, m int, p_by text) returns void
language plpgsql security definer set search_path = '' as $$
declare y int := private.cur_year(); f record; fp boolean; nm text := private.member_name(p_member);
begin
  if private.fine_calc(p_member, m) > 0 then return; end if;
  select * into f from public.fines where member_id = p_member and year = y and month = m and voided_at is null and auto
   order by created_at desc limit 1;
  if not found then return; end if;
  if f.status = 'paid' then
    perform private.notify(private.admin_users(), '⚖️ জরিমানা দেখুন', nm || '-এর ' || private.mon_full(m) ||
      ' মাসের রিকোয়েস্ট সময়মতো ছিল, এখন "জমা হয়েছে"। কিন্তু জরিমানা ' || private.tk(f.amount) || ' আগেই পরিশোধিত — ফেরত বা সমন্বয় আপনার সিদ্ধান্ত।', 'fin', 'due');
    return;
  end if;
  update public.fines set voided_at = now(), voided_by = coalesce(p_by, 'সিস্টেম'), void_reason = private.fn_txt('undo'), no_fault = true where id = f.id;
  fp := exists (select 1 from public.payments where fine_id = f.id and status = 'pending');
  perform private.notify(private.users_of(array[p_member]), '✅ জরিমানা বাতিল',
    private.mon_full(m) || ' মাসের জরিমানা ' || private.tk(f.amount) || ' বাতিল — কারণ: ' || private.fn_txt('undo') ||
    case when fp then '। জরিমানার টাকা পাঠিয়ে থাকলে ক্যাশিয়ারের সাথে যোগাযোগ করুন।' else '' end, 'pay:r', 'pay', auth.uid());
  perform private.notify(private.admin_users(), '✅ জরিমানা নিজে থেকে বাতিল',
    nm || ' · ' || private.mon_full(m) || ' · ' || private.tk(f.amount) || ' — ' || private.fn_txt('undo') ||
    case when fp then '। এই জরিমানার একটি পরিশোধ রিকোয়েস্ট পেন্ডিং আছে — সেটিতে "হয়নি" দিন ও টাকা ফেরত দিন।' else '' end, 'fin', 'due', auth.uid());
end $$;

-- প্রতি ঘণ্টার কাজ: ৬ তারিখ (সৌদি) থেকে মাসের স্বয়ংক্রিয় জরিমানা, মাসে একবার
create or replace function private.fine_auto_run() returns int
language plpgsql security definer set search_path = '' as $$
declare t timestamp := private.clock() at time zone 'Asia/Riyadh'; y int := extract(year from t); mo int := extract(month from t) - 1;
        d int := extract(day from t); c record; famt int; why text; n int := 0; outs text[] := '{}'; waits text[] := '{}';
begin
  if not exists (select 1 from public.fine_runs) then           -- প্রথমবার চালু হওয়ার মাস বাদ
    if d >= 6 then insert into public.fine_runs (year, month, skipped) values (y, mo, true); end if;
    return 0;
  end if;
  perform private.fn_wait_run();
  if d < 6 or y <> private.cur_year() or exists (select 1 from public.fine_runs where year = y and month = mo) then return 0; end if;
  if private.clock() <= private.fn_dl(y, mo) then return 0; end if;
  for c in select id, name from public.members where active order by id loop
    if private.fine_exists(c.id, y, mo) or private.fine_blocked(c.id, y, mo) then continue; end if;
    famt := private.fine_calc(c.id, mo); if famt <= 0 then continue; end if;
    if private.fn_wait(c.id, mo) then
      insert into public.fine_wait values (c.id, y, mo) on conflict do nothing; waits := waits || c.name; continue;
    end if;
    why := private.fn_why(c.id, mo);
    perform private.fine_put(c.id, mo, famt, why); n := n + 1; outs := outs || (c.name || ' ' || private.tk(famt));
  end loop;
  insert into public.fine_runs (year, month, count) values (y, mo, n);
  perform private.notify(private.admin_users(), '⚖️ ' || private.mon_full(mo) || '-এর জরিমানা',
    case when n > 0 then private.bn(n::text) || ' জন: ' || array_to_string(outs, ', ') || '।' else 'কোনো নতুন জরিমানা নেই।' end ||
    case when cardinality(waits) > 0 then ' যাচাই বাকি ' || private.bn(cardinality(waits)::text) || ' জন: ' || array_to_string(waits, ', ') || '।' else '' end,
    'fin', 'due');
  perform private.after_fin('fine_autorun');
  return n;
end $$;

-- অপেক্ষার তালিকা: রিকোয়েস্ট যাচাই হলে হিসাব করে জরিমানা বসে বা বাদ যায়
create or replace function private.fn_wait_run() returns int
language plpgsql security definer set search_path = '' as $$
declare w record; famt int; n int := 0;
begin
  delete from public.fine_wait where year <> private.cur_year();
  for w in select * from public.fine_wait loop
    if private.fn_wait(w.member_id, w.month) then continue; end if;
    delete from public.fine_wait where member_id = w.member_id and year = w.year and month = w.month;
    if private.fine_exists(w.member_id, w.year, w.month) or private.fine_blocked(w.member_id, w.year, w.month) then continue; end if;
    if not exists (select 1 from public.members where id = w.member_id and active) then continue; end if;
    famt := private.fine_calc(w.member_id, w.month);
    if famt > 0 then perform private.fine_put(w.member_id, w.month, famt, private.fn_why(w.member_id, w.month)); n := n + 1; end if;
  end loop;
  return n;
end $$;

-- ===================== ঙ) টাকা জমা ও যাচাই =====================
-- বকেয়া থাকলে সব একসাথে: আগের বছরের বকেয়া → পেরোনো ও চলতি মাসের চাঁদা → বাকি জরিমানা; বকেয়া না থাকলে null
-- প্রতিটি ভাগ: {kind, month, fine_id, arrears_id, year, amount}
create or replace function private.pk_calc(p_member text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare y int := private.cur_year(); sa timestamp := private.clock() at time zone 'Asia/Riyadh';
        ny int := extract(year from sa); nm int := extract(month from sa) - 1; lst int; it jsonb := '[]'; trig boolean := false;
        r record; d private.due; pc int; lft int;
begin
  if not exists (select 1 from public.members where id = p_member and active) then return null; end if;   -- নিষ্ক্রিয়ের কাছে বকেয়া নয়
  lst := case when ny > y then 11 when ny < y then -1 else nm end;
  for r in select a.* from public.arrears a where a.member_id = p_member and a.status = 'due' and a.amount > 0
            and not exists (select 1 from public.payments p where p.arrears_id = a.id and p.status = 'pending')
            order by a.year, a.month, a.id loop
    it := it || jsonb_build_object('kind','arrears','arrears_id',r.id,'year',r.year,'month',r.month,'amount',r.amount); trig := true;
  end loop;
  for m in 0 .. lst loop
    d := private.mon_due(p_member, m);
    select coalesce(sum(amount), 0) into pc from public.payments
     where member_id = p_member and kind = 'contribution' and year = y and month = m and status = 'pending';
    lft := greatest(0, d.exp - d.paid - pc); if lft <= 0 then continue; end if;
    it := it || jsonb_build_object('kind','contribution','year',y,'month',m,'amount',lft);
    if m < lst or ny > y or private.clock() > private.fn_dl(y, m) then trig := true; end if;
  end loop;
  for r in select f.* from public.fines f where f.member_id = p_member and f.status = 'due' and f.voided_at is null and f.closed_year is null and f.amount > 0
            and not exists (select 1 from public.payments p where p.fine_id = f.id and p.status = 'pending')
            order by f.year, f.month nulls first, f.created_at loop
    it := it || jsonb_build_object('kind','fine','fine_id',r.id,'year',r.year,'month',r.month,'amount',r.amount); trig := true;
  end loop;
  return case when trig then it else null end;
end $$;

-- অ্যাপের জন্য: আমার এখনকার বকেয়া (থাকলে একসাথে দিতে হবে)
create or replace function public.my_dues() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.profiles := private.actor(); pk jsonb;
begin
  pk := private.pk_calc(a.member_id);
  return jsonb_build_object('all_together', pk is not null, 'items', coalesce(pk, '[]'),
    'total', coalesce((select sum((x->>'amount')::int) from jsonb_array_elements(pk) x), 0));
end $$;

-- "অক্টোবর ও নভেম্বর মাসের চাঁদা + অক্টোবর মাসের জরিমানা"
create or replace function private.pk_what(its jsonb) returns text
language plpgsql immutable set search_path = '' as $$
declare a text[] := '{}'; c text[] := '{}'; f text[] := '{}'; x jsonb; o text[] := '{}';
begin
  for x in select * from jsonb_array_elements(its) loop
    case x->>'kind'
      when 'arrears' then a := a || (private.mon_full((x->>'month')::int) || ' ' || private.bn(x->>'year'));
      when 'contribution' then c := c || private.mon_full((x->>'month')::int);
      when 'special' then c := c || private.mon_full((x->>'month')::int);
      when 'fine' then f := f || coalesce(private.mon_full((x->>'month')::int), 'আগের');
    end case;
  end loop;
  if cardinality(a) > 0 then o := o || (private.join_and(a) || ' মাসের বকেয়া চাঁদা'); end if;
  if cardinality(c) > 0 then o := o || (private.join_and(c) || ' মাসের চাঁদা'); end if;
  if cardinality(f) > 0 then o := o || (private.join_and(f) || ' মাসের জরিমানা'); end if;
  return array_to_string(o, ' + ');
end $$;
create or replace function private.join_and(a text[]) returns text language sql immutable set search_path = '' as $$
  select case when cardinality(a) > 1 then array_to_string(a[1:cardinality(a) - 1], ', ') || ' ও ' || a[cardinality(a)] else a[1] end $$;

-- জরিমানার পুরো টাকা (exact = ঠিক জরিমানার টাকাই); pend = আগের পেন্ডিং রিকোয়েস্ট থাকলে নয়
create or replace function private.check_fine(p_fine text, p_member text, p_amt int, p_exact boolean, p_pend boolean)
returns void language plpgsql stable security definer set search_path = '' as $$
declare f record;
begin
  select * into f from public.fines where id = p_fine and member_id = p_member and voided_at is null and closed_year is null and status <> 'paid';
  if not found then perform private.fail('বাকি জরিমানা পাওয়া যায়নি'); end if;
  if p_amt < f.amount then perform private.fail('জরিমানার পুরো টাকা (' || f.amount || ' ৳) না পাঠালে জরিমানা জমা হবে না'); end if;
  if p_exact and p_amt <> f.amount then perform private.fail('জরিমানার টাকা ঠিক ' || f.amount || ' ৳ — কম বা বেশি দেওয়া যাবে না।'); end if;
  if p_pend and exists (select 1 from public.payments where fine_id = p_fine and status = 'pending') then
    perform private.fail('এই জরিমানার একটি রিকোয়েস্ট আগেই যাচাইয়ের অপেক্ষায় আছে — আবার পাঠানো যাবে না।');
  end if;
end $$;

create or replace function private.arr_check(p_arr text, p_amt int) returns void
language plpgsql stable security definer set search_path = '' as $$
declare a record;
begin
  select * into a from public.arrears where id = p_arr;
  if not found or a.status = 'paid' then
    perform private.fail('বকেয়া চাঁদা আর বাকি নেই — রিকোয়েস্টটিতে "হয়নি" দিন, সদস্য নতুন মোট টাকা পাঠাবেন।');
  end if;
  if a.amount <> p_amt then
    perform private.fail(private.mon_full(a.month) || ' ' || private.bn(a.year::text) || ' মাসের বকেয়া চাঁদা এখন ' || a.amount ||
      ' ৳ — রিকোয়েস্টটিতে "হয়নি" দিন, সদস্য নতুন মোট টাকা পাঠাবেন।');
  end if;
end $$;

-- "জমা হয়েছে" হলে হিসাবে যোগ (sign = 1), সিদ্ধান্ত বদলালে বিয়োগ (sign = -1)
create or replace function private.apply_pay(p public.payments, sign int) returns void
language plpgsql security definer set search_path = '' as $$
declare a record; cur int; cap int; reg int := p.amount; sv record; nv int; who text := coalesce(p.verified_by, '');
begin
  if p.kind = 'arrears' then       -- আদায়: বকেয়া paid, পূর্ববর্তী তহবিলে যোগ, আগের বছরের ছকে যিনি দিলেন তাঁর জমা
    select * into a from public.arrears where id = p.arrears_id;
    if not found then return; end if;
    update public.arrears set status = case when sign > 0 then 'paid' else 'due' end where id = a.id;
    insert into public.summary (key, value) values ('prev', greatest(0, sign * p.amount))
      on conflict (key) do update set value = greatest(0, public.summary.value + sign * p.amount);
    select amount into cur from public.contributions where member_id = p.member_id and year = a.year and month = a.month;
    nv := greatest(0, coalesce(cur, 0) + sign * p.amount);
    if nv > 0 then
      insert into public.contributions values (p.member_id, a.year, a.month, nv)
        on conflict (member_id, year, month) do update set amount = excluded.amount;
    else delete from public.contributions where member_id = p.member_id and year = a.year and month = a.month; end if;
    return;
  end if;
  if p.kind = 'special' then
    if sign > 0 then
      insert into public.special_contributions (member_id, year, month, amount, note, source, created_by)
      values (p.member_id, p.year, p.month, p.amount, p.method, 'পেমেন্ট ' || p.id, who);
    else
      update public.special_contributions set voided_at = now(), voided_by = 'সিস্টেম', void_reason = 'পেমেন্টের সিদ্ধান্ত বদল / বাতিল (' || p.id || ')'
       where id = (select id from public.special_contributions where source = 'পেমেন্ট ' || p.id and voided_at is null order by created_at desc limit 1);
    end if;
    return;
  end if;
  if p.kind = 'fine' then
    update public.fines set status = case when sign > 0 then 'paid' else 'due' end where id = p.fine_id;
    return;
  end if;
  -- চাঁদা: মাসিক বিশেষ চালু থাকলে আগে নিয়মিত (নাম × ১,০০০) পূরণ, বাকিটা সেই মাসের বিশেষ চাঁদা
  select amount into cur from public.contributions where member_id = p.member_id and year = p.year and month = p.month;
  cur := coalesce(cur, 0);
  if sign > 0 then
    if private.sp_rate(p.year, p.month) > 0 then
      cap := greatest(0, round(private.shares_at(p.member_id, p.year, p.month) * 1000)::int - cur);
      reg := least(p.amount, cap);
      if p.amount - reg > 0 then
        insert into public.special_contributions (member_id, year, month, amount, note, source, created_by)
        values (p.member_id, p.year, p.month, p.amount - reg, 'মাসিক বিশেষ চাঁদা (পেমেন্ট ' || p.id || ')', 'মাসিক ' || p.id, who);
      end if;
    end if;
  else
    for sv in select id, amount from public.special_contributions where source = 'মাসিক ' || p.id and voided_at is null loop
      reg := reg - sv.amount;
      update public.special_contributions set voided_at = now(), voided_by = 'সিস্টেম', void_reason = 'পেমেন্টের সিদ্ধান্ত বদল / বাতিল (' || p.id || ')' where id = sv.id;
    end loop;
    reg := greatest(0, reg);
  end if;
  if reg = 0 then return; end if;
  nv := greatest(0, cur + sign * reg);
  if nv > 0 then
    insert into public.contributions values (p.member_id, p.year, p.month, nv)
      on conflict (member_id, year, month) do update set amount = excluded.amount;
  else delete from public.contributions where member_id = p.member_id and year = p.year and month = p.month; end if;
end $$;

-- কী পরিশোধ (নোটিফিকেশনের লেখা)
create or replace function private.pay_what(p public.payments) returns text
language sql stable security definer set search_path = '' as $$
  select case p.kind
    when 'arrears' then (select private.mon_full(month) || ' ' || private.bn(year::text) from public.arrears where id = p.arrears_id) || ' মাসের বকেয়া চাঁদা'
    when 'special' then private.mon_full(p.month) || ' মাসের বিশেষ চাঁদা'
    when 'fine' then coalesce(private.mon_full(p.month) || ' মাসের', 'আগের') || ' জরিমানা'
    else private.mon_full(p.month) || ' মাসের চাঁদা' end $$;

-- রিকোয়েস্টের দল (দল না হলে শুধু সেটিই)
create or replace function private.pay_group(p public.payments) returns setof public.payments
language sql stable security definer set search_path = '' as $$
  select * from public.payments where (p.group_id is not null and group_id = p.group_id) or (p.group_id is null and id = p.id)
   order by created_at, id $$;

-- রশিদের ছবি: একই ছবি দুবার নয় (বাতিল রিকোয়েস্টের ছবি বাদে); প্রায়-একই ছবি থাকলে তার আইডি ফেরত
create or replace function private.rc_ham(a text, b text) returns int
language plpgsql immutable set search_path = '' as $$
declare x bytea; y bytea; m int := 0; d int;
begin
  if a is null or b is null or length(a) <> length(b) or length(a) = 0 then return 999; end if;
  x := decode(a, 'hex'); y := decode(b, 'hex');
  for i in 0 .. length(x) - 1 loop
    d := abs(get_byte(x, i) - get_byte(y, i));
    if d > m then m := d; if m > 6 then return m; end if; end if;
  end loop;
  return m;
end $$;
create or replace function private.rc_check(p_sha text, p_dhash text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare r record; best int := 999; sim text := ''; d int;
begin
  if p_sha !~ '^[0-9a-f]{64}$' then perform private.fail('ছবিটি পড়া যায়নি — আবার ছবি দিন'); end if;
  for r in select rc.payment_id, rc.sha256, rc.dhash from public.receipts rc
            where not exists (select 1 from public.payments p where p.id = rc.payment_id and p.status = 'cancelled')
              and not exists (select 1 from public.bank_deposits b where b.id = rc.payment_id and b.voided_at is not null) loop
    if r.sha256 = p_sha then perform private.fail('এই ছবি আগেই ব্যবহার হয়েছে — নতুন ছবি দিন'); end if;
    if length(p_dhash) = 2048 and p_dhash ~ '^[0-9a-f]+$' and r.dhash <> '' then
      d := private.rc_ham(p_dhash, r.dhash);
      if d <= 6 and d < best then best := d; sim := r.payment_id; end if;
    end if;
  end loop;
  return sim;
end $$;

-- নিজের টাকা নিজে যাচাই বা নিজের ক্যাশ জমা নিলে অ্যাডমিনদের জানানো
create or replace function private.self_push(a public.profiles, p_member text, p_what text, p_amt int, p_cash boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if a.member_id is distinct from p_member then return; end if;
  perform private.notify(private.admin_users(), '👁️ নিজের টাকা নিজে যাচাই', a.display_name || ' নিজের ' || p_what || ' ' || private.tk(p_amt) ||
    case when p_cash then ' ক্যাশ জমা নিয়েছেন' else ' নিজেই "জমা হয়েছে" করেছেন' end || ' — দেখে নিন।', 'cash', 'req', a.user_id);
end $$;

-- একটি রিকোয়েস্ট / ক্যাশ জমার সারি লেখা
create or replace function private.pay_insert(p_member text, it jsonb, p_last4 text, p_date text, p_method text, p_status text,
  p_by text, p_off int, p_group text, p_receipt text) returns public.payments
language plpgsql security definer set search_path = '' as $$
declare r public.payments;
begin
  insert into public.payments (member_id, last4, amount, sent_date, kind, year, month, fine_id, arrears_id, method, status,
                               verified_by, verified_at, cash, tz_offset, group_id, receipt, history)
  values (p_member, coalesce(p_last4, ''), (it->>'amount')::int, p_date, it->>'kind',
          case when it->>'kind' = 'arrears' then private.cur_year() else coalesce((it->>'year')::int, private.cur_year()) end,
          (it->>'month')::smallint, it->>'fine_id', it->>'arrears_id', p_method, p_status,
          case when p_status = 'approved' then p_by end, case when p_status = 'approved' then now() end,
          p_status = 'approved' and p_method = 'ক্যাশ' and p_by is not null, p_off, p_group, coalesce(p_receipt, ''),
          private.hist('[]', coalesce(p_by, private.member_name(p_member)), p_status))
  returning * into r;
  return r;
end $$;

-- সদস্যের টাকা জমার রিকোয়েস্ট।
-- p_type: 'all' (বকেয়া একসাথে) | 'contribution' | 'fine'; ব্যাংক হলে রশিদ (sha, dhash, path, size) বাধ্যতামূলক
create or replace function public.submit_payment(p_type text, p_month int, p_fine_id text, p_amount int, p_sent_date text,
  p_method text, p_last4 text, p_tz_offset int default null,
  p_rc_sha text default null, p_rc_dhash text default null, p_rc_path text default null, p_rc_size int default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); meth text := left(trim(coalesce(p_method, '')), 30);
        is_cash boolean; is_bank boolean; l4 text; pk jsonb; tot int; x jsonb; r public.payments; first_id text; sim text := '';
        off int := case when p_tz_offset between -720 and 840 then p_tz_offset end; f record; n int := 0;
begin
  if meth = '' then meth := 'MFS'; end if;
  is_cash := meth = 'ক্যাশ'; is_bank := meth = 'ব্যাংক';
  l4 := case when is_cash or is_bank then '' else regexp_replace(coalesce(p_last4, ''), '\D', '', 'g') end;
  if not is_cash and not is_bank and length(l4) <> 4 then perform private.fail('নাম্বারের শেষ ৪ সংখ্যা লিখুন'); end if;
  if coalesce(p_amount, 0) <= 0 then perform private.fail('টাকার পরিমাণ লিখুন'); end if;
  if trim(coalesce(p_sent_date, '')) = '' then perform private.fail('তারিখ দিন'); end if;
  if a.member_id is null or not exists (select 1 from public.members where id = a.member_id) then
    perform private.fail('চাঁদার তালিকায় আপনার নাম নেই — অ্যাডমিনকে জানান');
  end if;
  if is_bank then
    if p_rc_path is null then perform private.fail('ব্যাংকের রশিদের ছবি দিন'); end if;
    sim := private.rc_check(lower(p_rc_sha), lower(coalesce(p_rc_dhash, '')));
  end if;
  pk := private.pk_calc(a.member_id);
  if pk is not null or p_type = 'all' then                        -- বকেয়া থাকলে সব একসাথে, ঠিক মোট টাকা
    if pk is null then perform private.fail('এখন কোনো বকেয়া নেই — মাস বাছাই করে পাঠান। অ্যাপটি আবার খুলে চেষ্টা করুন।'); end if;
    select sum((y->>'amount')::int) into tot from jsonb_array_elements(pk) y;
    if p_type <> 'all' then perform private.fail('বকেয়া আছে — চাঁদা ও জরিমানা মিলিয়ে পুরো ' || tot || ' ৳ একসাথে দিতে হবে। অ্যাপটি আবার খুলে চেষ্টা করুন।'); end if;
    if p_amount <> tot then perform private.fail('মোট বকেয়া ঠিক ' || tot || ' ৳ — কম বা বেশি দেওয়া যাবে না। অ্যাপটি আবার খুলে চেষ্টা করুন।'); end if;
    for x in select * from jsonb_array_elements(pk) loop
      r := private.pay_insert(a.member_id, x, l4, p_sent_date, meth, 'pending', null, off,
                              case when jsonb_array_length(pk) > 1 then first_id end, case when first_id is null and is_bank then '1' end);
      if first_id is null then
        first_id := r.id;
        if jsonb_array_length(pk) > 1 then update public.payments set group_id = r.id where id = r.id; end if;
      end if;
      n := n + 1;
    end loop;
    perform private.notify(private.staff_users(), '💸 নতুন রিকোয়েস্ট',
      a.display_name || ' · ' || private.tk(tot) || ' · ' || private.pk_what(pk) || case when meth <> 'MFS' then ' (' || meth || ')' else '' end, 'cash', 'req', a.user_id);
  else
    if p_type = 'special' then perform private.fail('অতিরিক্ত চাঁদা অ্যাপ থেকে পাঠানো যায় না — দরকার হলে অ্যাডমিনকে জানান'); end if;
    if p_type = 'fine' then
      select * into f from public.fines where id = p_fine_id;
      perform private.check_fine(p_fine_id, a.member_id, p_amount, true, true);
      x := jsonb_build_object('kind','fine','fine_id',p_fine_id,'year',f.year,'month',f.month,'amount',p_amount);
    elsif p_type = 'contribution' then
      if p_month is null or p_month not between 0 and 11 then perform private.fail('মাস সঠিক নয়'); end if;
      perform private.mon_cap(a.member_id, p_month, p_amount, true, null, true);
      x := jsonb_build_object('kind','contribution','month',p_month,'amount',p_amount);
    else perform private.fail('ধরন সঠিক নয়'); end if;
    r := private.pay_insert(a.member_id, x, l4, p_sent_date, meth, 'pending', null, off, null, case when is_bank then '1' end);
    first_id := r.id; n := 1;
    perform private.notify(private.staff_users(), '💸 নতুন রিকোয়েস্ট',
      a.display_name || ' · ' || private.tk(p_amount) || ' · ' || private.pay_what(r) || case when meth <> 'MFS' then ' (' || meth || ')' else '' end, 'cash', 'req', a.user_id);
  end if;
  if is_bank then
    insert into public.receipts (payment_id, member_id, path, sha256, dhash, size_bytes, similar_to)
    values (first_id, a.member_id, p_rc_path, lower(p_rc_sha), lower(coalesce(p_rc_dhash, '')), coalesce(p_rc_size, 0), sim);
  end if;
  return jsonb_build_object('id', first_id, 'n', n);
end $$;

-- ক্যাশিয়ার/অ্যাডমিনের ক্যাশ জমা: সরাসরি "জমা হয়েছে"; শেষ সময় বাংলাদেশের ৫ তারিখ রাত ১২টা
create or replace function public.cash_payment(p_member text, p_type text, p_month int, p_fine_id text, p_amount int, p_date text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); pk jsonb; tot int; x jsonb; r public.payments; first_id text; f record; n int := 0;
        d text := coalesce(nullif(trim(p_date), ''), to_char(now() at time zone 'Asia/Dhaka', 'DD-MM-YYYY')); w text;
begin
  perform private.need_staff(a);
  if not exists (select 1 from public.members where id = p_member) then perform private.fail('সদস্য পাওয়া যায়নি'); end if;
  if coalesce(p_amount, 0) <= 0 then perform private.fail('টাকার পরিমাণ লিখুন'); end if;
  pk := private.pk_calc(p_member);
  if pk is not null or p_type = 'all' then
    if pk is null then perform private.fail('এই সদস্যের এখন কোনো বকেয়া নেই — মাস বাছাই করে জমা নিন। অ্যাপটি আবার খুলে চেষ্টা করুন।'); end if;
    select sum((y->>'amount')::int) into tot from jsonb_array_elements(pk) y;
    if p_type <> 'all' then perform private.fail('এই সদস্যের বকেয়া আছে — চাঁদা ও জরিমানা মিলিয়ে পুরো ' || tot || ' ৳ একসাথে নিতে হবে। অ্যাপটি আবার খুলে চেষ্টা করুন।'); end if;
    if p_amount <> tot then perform private.fail('মোট বকেয়া ঠিক ' || tot || ' ৳ — কম বা বেশি নেওয়া যাবে না। অ্যাপটি আবার খুলে চেষ্টা করুন।'); end if;
    for x in select * from jsonb_array_elements(pk) loop
      r := private.pay_insert(p_member, x, '', d, 'ক্যাশ', 'approved', a.display_name, 360,
                              case when jsonb_array_length(pk) > 1 then first_id end, null);
      if first_id is null then
        first_id := r.id;
        if jsonb_array_length(pk) > 1 then update public.payments set group_id = r.id where id = r.id; select * into r from public.payments where id = first_id; end if;
      end if;
      perform private.apply_pay(r, 1); n := n + 1;
    end loop;
    w := private.pk_what(pk);
  else
    if p_type = 'special' then perform private.fail('অতিরিক্ত চাঁদা এখানে নয় — অ্যাডমিন "বিশেষ চাঁদা" থেকে লিখবেন'); end if;
    if p_type = 'fine' then
      select * into f from public.fines where id = p_fine_id;
      perform private.check_fine(p_fine_id, p_member, p_amount, true, true);
      x := jsonb_build_object('kind','fine','fine_id',p_fine_id,'year',f.year,'month',f.month,'amount',p_amount);
    elsif p_type = 'contribution' then
      if p_month is null or p_month not between 0 and 11 then perform private.fail('মাস সঠিক নয়'); end if;
      perform private.mon_cap(p_member, p_month, p_amount, true, null, true);
      x := jsonb_build_object('kind','contribution','month',p_month,'amount',p_amount);
    else perform private.fail('ধরন সঠিক নয়'); end if;
    r := private.pay_insert(p_member, x, '', d, 'ক্যাশ', 'approved', a.display_name, 360, null, null);
    perform private.apply_pay(r, 1); first_id := r.id; n := 1; tot := p_amount; w := private.pay_what(r);
  end if;
  perform private.self_push(a, p_member, w, tot, true);
  perform private.notify(private.users_of(array[p_member]), '✅ ক্যাশ জমা', w || ' ' || private.tk(tot) || ' জমা হয়েছে — ' || a.display_name, 'pay:r', 'pay', a.user_id);
  perform private.after_fin('pay_cash', w);
  return jsonb_build_object('id', first_id, 'n', n);
end $$;

-- চাঁদা/বিশেষের সারির সিদ্ধান্ত বদলের পর জরিমানার হিসাব (সময়মতো হলে বাতিল, উল্টালে আবার হিসাব)
create or replace function private.pay_after(p public.payments, p_old text, p_new text, p_by text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p.kind not in ('contribution','special') or p.year <> private.cur_year() then return; end if;
  if p_old = 'approved' and p_new <> 'approved' then perform private.fn_recheck(p.member_id, p.month); end if;
  if p_new = 'approved' and p.created_at <= private.own_dl(p.year, p.month, p.tz_offset) then
    perform private.fn_undo(p.member_id, p.month, p_by);
  end if;
end $$;

-- ক্যাশিয়ার/অ্যাডমিন: জমা হয়েছে / হয়নি / পেন্ডিং (দলের সব সারি একসাথে; একটি না মিললে কিছুই বদলায় না)
create or replace function public.set_payment_status(p_id text, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); p public.payments; g public.payments; tot int := 0; its jsonb := '[]'; w text; old text;
begin
  perform private.need_staff(a);
  if p_status not in ('approved','rejected','pending') then perform private.fail('অবস্থা সঠিক নয়'); end if;
  select * into p from public.payments where id = p_id for update;
  if not found then perform private.fail('রিকোয়েস্ট পাওয়া যায়নি'); end if;
  if p.status = 'cancelled' then perform private.fail('বাতিল রিকোয়েস্ট বদলানো যাবে না'); end if;
  if a.role <> 'admin' then                                       -- ক্যাশিয়ার একবারই সিদ্ধান্ত দেন
    if p_status = 'pending' then perform private.fail('"জমা হয়েছে" বা "হয়নি" বাছাই করুন'); end if;
    if p.status <> 'pending' then perform private.fail('সিদ্ধান্ত আগেই দেওয়া — বদলাতে অ্যাডমিনকে জানান'); end if;
  end if;
  if p.status = p_status then return; end if;
  if p_status = 'approved' then                                    -- আগে সব যাচাই, তারপর লেখা
    for g in select * from private.pay_group(p) loop
      if g.status = 'approved' then continue; end if;
      if g.kind = 'fine' then perform private.check_fine(g.fine_id, g.member_id, g.amount, true, false);
      elsif g.kind = 'contribution' then perform private.mon_cap(g.member_id, g.month, g.amount, false, null, false);
      elsif g.kind = 'arrears' then perform private.arr_check(g.arrears_id, g.amount); end if;
    end loop;
  end if;
  for g in select * from private.pay_group(p) loop
    tot := tot + g.amount; its := its || jsonb_build_object('kind', g.kind, 'month', g.month, 'year', g.year);
    if g.status = p_status or g.status = 'cancelled' then continue; end if;
    old := g.status;
    if old = 'approved' then perform private.apply_pay(g, -1); end if;
    update public.payments set status = p_status, verified_by = a.display_name, verified_at = now(),
           history = private.hist(history, a.display_name, p_status) where id = g.id returning * into g;
    if p_status = 'approved' then perform private.apply_pay(g, 1); end if;
    perform private.pay_after(g, old, p_status, a.display_name);
  end loop;
  w := case when jsonb_array_length(its) > 1 then private.pk_what(its) else private.pay_what(p) end;
  if p_status = 'approved' then perform private.self_push(a, p.member_id, w, tot, false); end if;
  if p_status in ('approved','rejected') then
    perform private.notify(private.users_of(array[p.member_id]),
      case when p_status = 'approved' then '✅ টাকা জমা' else '❌ রিকোয়েস্ট মেলেনি' end,
      w || ' ' || private.tk(tot) || case when p_status = 'approved' then ' — যাচাই করেছেন ' || a.display_name
        else ' — ক্যাশিয়ার মেলাতে পারেননি। তথ্য দেখে ক্যাশিয়ারের সাথে যোগাযোগ করুন।' end, 'pay:r', 'pay', a.user_id);
  end if;
  perform private.after_fin('pay_set', w);
end $$;

-- সদস্য নিজের পেন্ডিং রিকোয়েস্ট বাতিল (দল হলে সবগুলো)
create or replace function public.cancel_payment(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); p public.payments; g public.payments;
begin
  select * into p from public.payments where id = p_id for update;
  if not found then perform private.fail('রিকোয়েস্ট পাওয়া যায়নি'); end if;
  if p.member_id is distinct from a.member_id and a.role <> 'admin' then perform private.fail('শুধু নিজের রিকোয়েস্ট বাতিল করা যাবে'); end if;
  if p.status <> 'pending' then perform private.fail('শুধু পেন্ডিং রিকোয়েস্ট বাতিল করা যাবে'); end if;
  for g in select * from private.pay_group(p) loop
    if g.status <> 'pending' then continue; end if;
    update public.payments set status = 'cancelled', verified_by = a.display_name, verified_at = now(),
           history = private.hist(history, a.display_name, 'cancelled') where id = g.id;
  end loop;
end $$;

-- অ্যাডমিন: কারণসহ বাতিল (জমা হয়ে থাকলে হিসাব থেকে উল্টো, জরিমানা আবার হিসাব)
create or replace function public.delete_payment(p_id text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); why text := private.need_reason(p_reason); p public.payments; g public.payments; old text;
begin
  perform private.need_admin(a);
  select * into p from public.payments where id = p_id for update;
  if not found then perform private.fail('রিকোয়েস্ট পাওয়া যায়নি'); end if;
  if p.status = 'cancelled' then perform private.fail('আগেই বাতিল করা হয়েছে'); end if;
  for g in select * from private.pay_group(p) loop
    old := g.status; if old = 'cancelled' then continue; end if;
    if old = 'approved' then perform private.apply_pay(g, -1); end if;
    update public.payments set status = 'cancelled', void_reason = why, verified_by = a.display_name, verified_at = now(),
           history = private.hist(history, a.display_name, 'cancelled: ' || why) where id = g.id returning * into g;
    perform private.pay_after(g, old, 'cancelled', a.display_name);
  end loop;
  perform private.after_fin('pay_del', why);
end $$;

-- অ্যাডমিন: "বাতিল" বা "হয়নি" রিকোয়েস্ট পুরো মোছা (রশিদের সারিসহ; হিসাবে প্রভাব নেই, লগে থাকে)
create or replace function public.purge_payment(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); p public.payments; ids text[];
begin
  perform private.need_admin(a);
  select * into p from public.payments where id = p_id;
  if not found then perform private.fail('রিকোয়েস্ট পাওয়া যায়নি'); end if;
  select array_agg(id) into ids from private.pay_group(p);
  if exists (select 1 from public.payments where id = any (ids) and status not in ('cancelled','rejected')) then
    perform private.fail('শুধু "বাতিল" বা "হয়নি" রিকোয়েস্ট মোছা যায়');
  end if;
  update public.receipts set deleted_note = 'purge' where payment_id = any (ids);   -- ছবির ফাইল সময়সূচির কাজ মোছে
  delete from public.payments where id = any (ids);
end $$;

-- ===================== চ) অ্যাডমিনের হাতের এন্ট্রি =====================
-- মাসের মোট চাঁদা হাতে লেখা: নিয়মিত অংশ (নাম × ১,০০০) চাঁদার ঘরে, বাড়তিটা সেই মাসের বিশেষ চাঁদা ("হাতে এন্ট্রি")
create or replace function public.contrib_set(p_member text, p_month int, p_amount int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); y int := private.cur_year(); d private.due; src text; prev_sp int; other int;
        reg int; sp int; cur int;
begin
  perform private.need_admin(a);
  if p_month is null or p_month not between 0 and 11 then perform private.fail('মাস সঠিক নয়'); end if;
  if coalesce(p_amount, -1) < 0 then perform private.fail('টাকার পরিমাণ সঠিক নয় (০-এর বেশি লিখুন)'); end if;
  d := private.mon_due(p_member, p_month);
  if d is null then perform private.fail('সদস্য পাওয়া যায়নি'); end if;
  src := 'হাতে এন্ট্রি ' || p_member || ' ' || p_month;
  select coalesce(sum(amount), 0) into prev_sp from public.special_contributions where source = src and voided_at is null and year = y;
  other := d.sp - prev_sp;
  reg := case when d.rate > 0 then least(p_amount, d.exp_reg) else p_amount end;
  sp := p_amount - reg;
  if p_amount + other > d.exp then
    perform private.fail(private.mon_full(p_month) || ' মাসের নির্ধারিত ' || d.exp || ' ৳' ||
      case when other > 0 then ' (অন্যভাবে বিশেষ চাঁদা জমা ' || other || ' ৳)' else '' end ||
      ' — ' || greatest(0, d.exp - other) || ' ৳-এর বেশি লেখা যাবে না।');
  end if;
  select amount into cur from public.contributions where member_id = p_member and year = y and month = p_month;
  if coalesce(cur, 0) <> reg or prev_sp <> sp then perform private.ch_lock(p_member, p_month); end if;
  if reg > 0 then
    insert into public.contributions values (p_member, y, p_month, reg) on conflict (member_id, year, month) do update set amount = excluded.amount;
  else delete from public.contributions where member_id = p_member and year = y and month = p_month; end if;
  if prev_sp <> sp then
    update public.special_contributions set voided_at = now(), voided_by = a.display_name, void_reason = 'হাতে এন্ট্রি বদল'
     where source = src and voided_at is null and year = y;
    if sp > 0 then
      insert into public.special_contributions (member_id, year, month, amount, note, source, created_by)
      values (p_member, y, p_month, sp, 'মাসিক বিশেষ চাঁদা (হাতে এন্ট্রি)', src, a.display_name);
    end if;
  end if;
  perform private.after_fin('contrib_set');
  return jsonb_build_object('reg', reg, 'sp', sp);
end $$;

-- বিশেষ চাঁদা যোগ (মাস বাধ্যতামূলক — মাস ছাড়া "অতিরিক্ত চাঁদা" আর নেওয়া হয় না)
create or replace function public.special_add(p_member text, p_month int, p_amount int, p_date date default null, p_note text default '')
returns text language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); nid text;
begin
  perform private.need_admin(a);
  if not exists (select 1 from public.members where id = p_member) then perform private.fail('সদস্য পাওয়া যায়নি'); end if;
  if coalesce(p_amount, 0) <= 0 then perform private.fail('টাকার পরিমাণ সঠিক নয় (০-এর বেশি লিখুন)'); end if;
  if p_month is null or p_month not between 0 and 11 then perform private.fail('মাস বাছাই করুন — অতিরিক্ত চাঁদা (মাস ছাড়া) আর নেওয়া হয় না'); end if;
  perform private.ch_lock(p_member, p_month);
  insert into public.special_contributions (entry_date, member_id, year, month, amount, note, source, created_by)
  values (coalesce(p_date, (now() at time zone 'Asia/Dhaka')::date), p_member, private.cur_year(), p_month, p_amount, left(coalesce(p_note, ''), 200), 'অ্যাপ', a.display_name)
  returning id into nid;
  perform private.after_fin('spc_add');
  return nid;
end $$;

create or replace function public.special_void(p_id text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); why text := private.need_reason(p_reason);
begin
  perform private.need_admin(a);
  update public.special_contributions set voided_at = now(), voided_by = a.display_name, void_reason = why
   where id = p_id and voided_at is null;
  if not found then perform private.fail('পাওয়া যায়নি বা আগেই বাতিল'); end if;
  perform private.after_fin('spc_void', why);
end $$;

-- আগের বছরের বকেয়া চাঁদার ভুল সংশোধন (মাফ নয়, কারণ বাধ্যতামূলক; ০ = বাতিল)
create or replace function public.arrears_edit(p_id text, p_amount int, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); why text := trim(coalesce(p_reason, '')); r record;
begin
  perform private.need_admin(a);
  if length(why) < 3 then perform private.fail('সংশোধনের কারণ লিখুন (কমপক্ষে ৩ অক্ষর)'); end if;
  why := left(why, 200);
  select * into r from public.arrears where id = p_id for update;
  if not found then perform private.fail('সারি পাওয়া যায়নি'); end if;
  if r.status = 'paid' then perform private.fail('পরিশোধিত বকেয়া চাঁদা সংশোধন করা যায় না'); end if;
  if exists (select 1 from public.payments where arrears_id = p_id and status = 'pending') then
    perform private.fail('এই বকেয়া চাঁদার টাকা জমার একটি রিকোয়েস্ট যাচাইয়ের অপেক্ষায় আছে — আগে রিকোয়েস্টটি যাচাই করুন (জমা হয়েছে / হয়নি), তারপর সংশোধন করুন।');
  end if;
  if coalesce(p_amount, -1) < 0 then perform private.fail('টাকার পরিমাণ সঠিক নয় (০-এর বেশি লিখুন)'); end if;
  if p_amount = r.amount then perform private.fail('টাকার পরিমাণ একই — কিছু বদলায়নি'); end if;
  update public.arrears set amount = p_amount,
         edits = edits || jsonb_build_object('at', now(), 'by', a.display_name, 'old', r.amount, 'new', p_amount, 'why', why)
   where id = p_id;
  perform private.notify(private.users_of(array[r.member_id]), '✏️ বকেয়া চাঁদা সংশোধন',
    private.mon_full(r.month) || ' ' || private.bn(r.year::text) || ' মাসের বকেয়া চাঁদা ' || private.tk(r.amount) || ' → ' ||
    private.tk(p_amount) || ' — কারণ: ' || left(why, 120), 'pay', 'due', a.user_id);
  perform private.after_fin('arr_edit', why);
end $$;

-- ---------- জরিমানা: অ্যাডমিনের হাতে ----------
create or replace function private.fine_lock(p_fine text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.payments where fine_id = p_fine and status = 'pending') then
    perform private.fail('এই জরিমানার টাকা জমার একটি রিকোয়েস্ট যাচাইয়ের অপেক্ষায় আছে — আগে রিকোয়েস্টটি যাচাই করুন (জমা হয়েছে / হয়নি), তারপর জরিমানা বাতিল বা সংশোধন করুন।');
  end if;
end $$;
create or replace function private.fine_dup(p_member text, y int, m int, p_except text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if m is not null and exists (select 1 from public.fines where member_id = p_member and year = y and month = m
                                 and voided_at is null and id is distinct from p_except) then
    perform private.fail('এই সদস্যের এই মাসে আগেই একটি জরিমানা আছে — এক মাসে একটির বেশি জরিমানা নয়। দরকার হলে সেটির টাকা সংশোধন করুন।');
  end if;
end $$;
create or replace function private.fine_msg(p_member text, m int, p_amt int, p_paid boolean, p_edit boolean, p_by uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(private.users_of(array[p_member]), case when p_edit then '⚖️ জরিমানা সংশোধন' else '⚖️ নতুন জরিমানা' end,
    coalesce(private.mon_full(m) || ' মাসের ', '') || 'জরিমানা ' || private.tk(p_amt) ||
    case when p_paid then ' — পরিশোধিত ✓' else ' — অনুগ্রহ করে পরিশোধ করুন' end, 'pay', 'due', p_by);
end $$;

-- p_month null = "পুরোনো"
create or replace function public.fine_add(p_member text, p_month int, p_amount int, p_paid boolean default false, p_note text default '')
returns text language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); y int := private.cur_year(); nid text;
begin
  perform private.need_admin(a);
  if not exists (select 1 from public.members where id = p_member) then perform private.fail('সদস্য পাওয়া যায়নি'); end if;
  if coalesce(p_amount, 0) <= 0 then perform private.fail('টাকার পরিমাণ সঠিক নয় (০-এর বেশি লিখুন)'); end if;
  if p_month is not null and p_month not between 0 and 11 then perform private.fail('মাস সঠিক নয়'); end if;
  perform private.fine_dup(p_member, y, p_month, null);
  insert into public.fines (member_id, year, month, amount, status, reason)
  values (p_member, y, p_month, p_amount, case when p_paid then 'paid' else 'due' end,
          left(coalesce(nullif(trim(p_note), ''), 'অ্যাডমিন যোগ করেছেন'), 200))
  returning id into nid;
  perform private.fine_msg(p_member, p_month, p_amount, p_paid, false, a.user_id);
  perform private.after_fin('fine_add');
  return nid;
end $$;

create or replace function public.fine_edit(p_id text, p_member text, p_month int, p_amount int, p_paid boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); f record;
begin
  perform private.need_admin(a);
  select * into f from public.fines where id = p_id and voided_at is null for update;
  if not found then perform private.fail('সারি পাওয়া যায়নি'); end if;
  if coalesce(p_amount, 0) <= 0 then perform private.fail('টাকার পরিমাণ সঠিক নয় (০-এর বেশি লিখুন)'); end if;
  if not exists (select 1 from public.members where id = p_member) then perform private.fail('সদস্য পাওয়া যায়নি'); end if;
  if f.member_id <> p_member or f.amount <> p_amount or (f.status = 'paid') <> p_paid or f.month is distinct from p_month then
    perform private.fine_lock(p_id);
  end if;
  if f.member_id <> p_member or f.month is distinct from p_month then perform private.fine_dup(p_member, f.year, p_month, p_id); end if;
  update public.fines set member_id = p_member, month = p_month, amount = p_amount, status = case when p_paid then 'paid' else 'due' end,
         reason = case when nullif(trim(coalesce(p_note, '')), '') is not null then left(trim(p_note), 200) else reason end
   where id = p_id;
  perform private.fine_msg(p_member, p_month, p_amount, p_paid, true, a.user_id);
  perform private.after_fin('fine_edit');
end $$;

-- বাতিল (কারণ বাধ্যতামূলক); p_no_fault = "সদস্যের দোষ ছিল না"। সবাইকে জানানো হয়, যাতে জরিমানা হারিয়ে গেছে মনে না হয়
create or replace function public.fine_void(p_id text, p_reason text, p_no_fault boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); why text := private.need_reason(p_reason); f record; own uuid[]; mo text;
begin
  perform private.need_admin(a);
  select * into f from public.fines where id = p_id and voided_at is null for update;
  if not found then perform private.fail('সারি পাওয়া যায়নি'); end if;
  perform private.fine_lock(p_id);
  update public.fines set voided_at = now(), voided_by = a.display_name, void_reason = why, no_fault = coalesce(p_no_fault, false) where id = p_id;
  own := private.users_of(array[f.member_id]);
  mo := coalesce(private.mon_full(f.month) || ' মাসের ', '') || 'জরিমানা ' || private.tk(f.amount) || ' বাতিল — কারণ: ' || why;
  perform private.notify(own, '✅ জরিমানা বাতিল', mo, 'pay:r', 'pay', a.user_id);
  perform private.notify(array(select x from unnest(private.all_users()) x where not x = any (own)), '✅ জরিমানা বাতিল',
    private.member_name(f.member_id) || ' — ' || mo, 'fin', 'due', a.user_id);
  perform private.after_fin('fine_void', why);
end $$;

-- অ্যাডমিনের বাছাই করা সদস্যদের মাসের স্বয়ংক্রিয় জরিমানা হাতে বসানো
create or replace function public.fine_auto(p_month int, p_members text[]) returns int
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); y int := private.cur_year(); m text; famt int; n int := 0;
begin
  perform private.need_admin(a);
  if p_month is null or p_month not between 0 and 11 then perform private.fail('মাস সঠিক নয়'); end if;
  if coalesce(cardinality(p_members), 0) = 0 then perform private.fail('কাউকে বাছাই করা হয়নি'); end if;
  foreach m in array p_members loop
    if not exists (select 1 from public.members where id = m) then continue; end if;
    if private.fine_exists(m, y, p_month) or private.fine_blocked(m, y, p_month) or private.fn_wait(m, p_month) then continue; end if;
    famt := private.fine_calc(m, p_month); if famt <= 0 then continue; end if;
    perform private.fine_put(m, p_month, famt, private.fn_why(m, p_month)); n := n + 1;
  end loop;
  perform private.after_fin('fine_auto');
  return n;
end $$;

-- ---------- কে কোন ফাংশন ডাকতে পারবে ----------
revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function
  public.my_dues(), public.submit_payment(text, int, text, int, text, text, text, int, text, text, text, int),
  public.cash_payment(text, text, int, text, int, text), public.set_payment_status(text, text), public.cancel_payment(text),
  public.delete_payment(text, text), public.purge_payment(text), public.contrib_set(text, int, int),
  public.special_add(text, int, int, date, text), public.special_void(text, text), public.arrears_edit(text, int, text),
  public.fine_add(text, int, int, boolean, text), public.fine_edit(text, text, int, int, boolean, text),
  public.fine_void(text, text, boolean), public.fine_auto(int, text[])
from public, anon;
grant execute on function
  public.my_dues(), public.submit_payment(text, int, text, int, text, text, text, int, text, text, text, int),
  public.cash_payment(text, text, int, text, int, text), public.set_payment_status(text, text), public.cancel_payment(text),
  public.delete_payment(text, text), public.purge_payment(text), public.contrib_set(text, int, int),
  public.special_add(text, int, int, date, text), public.special_void(text, text), public.arrears_edit(text, int, text),
  public.fine_add(text, int, int, boolean, text), public.fine_edit(text, text, int, int, boolean, text),
  public.fine_void(text, text, boolean), public.fine_auto(int, text[])
to authenticated;
