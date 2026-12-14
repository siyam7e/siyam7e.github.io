-- =====================================================================
-- UIF → Supabase: নির্ধারিত সময়ের কাজ (সার্ভার 9.21-এর bkRun / dailyRun / remHour থেকে)
-- প্রতি ঘণ্টায় private.hourly_run() চলে (17_cron.sql-এ pg_cron দিয়ে বসানো)। প্রতিটি কাজ আলাদা:
-- একটিতে ভুল হলে বাকিগুলো চলে, আর ভুলটা job_log-এ থাকে (অ্যাডমিন jobs_status()-এ দেখেন)।
--
--  প্রতি ঘণ্টায়:   মেয়াদ শেষ হওয়া স্থগিত চালু · পুরোনো সেশন বের · স্বয়ংক্রিয় জরিমানা (অপেক্ষার তালিকাসহ)
--                  · হিসাব খাতা মেলানো · পেন্ডিং রিকোয়েস্টের রিমাইন্ডার · গিরবির মেয়াদ · লক্ষ্যের ধাপ
--  সকাল ১০টা (ঢাকা): চাঁদার রিমাইন্ডার (১, ৩, ৪, ৫ তারিখ) · বছর বন্ধের তাগিদ · কাল শেষ হওয়া ভোট · পুরোনো লগ মোছা
--  ৫ তারিখ বিকেল ৫টা (সৌদি): শেষ সময়ের আগের রিমাইন্ডার
-- নোটিফিকেশনগুলো notifications টেবিলে যায়; ফোনে push পাঠানো আলাদা কাজ (পরের ধাপ)।
-- =====================================================================

create table if not exists private.job_state (
  k   text primary key,
  v   text not null default '',
  at  timestamptz not null default now()
);
create table if not exists private.job_log (
  id    bigint generated always as identity primary key,
  at    timestamptz not null default now(),
  job   text not null,
  ok    boolean not null,
  info  text not null default ''
);
create index if not exists job_log_at on private.job_log (at desc);

create or replace function private.js_get(p_k text) returns text language sql stable security definer set search_path = '' as $$
  select v from private.job_state where k = p_k $$;
create or replace function private.js_set(p_k text, p_v text) returns void language sql security definer set search_path = '' as $$
  insert into private.job_state (k, v) values (p_k, p_v) on conflict (k) do update set v = excluded.v, at = now() $$;

-- ===================== ক) পেন্ডিং রিকোয়েস্টের রিমাইন্ডার (ক্যাশিয়ার ও অ্যাডমিন) =====================
-- যত পুরোনো ও যত বেশি, তত ঘন ঘন; একটাই বার্তা (নতুনটি পুরোনোটার জায়গা নেয়); রাত ১১টা–সকাল ৯টা চুপ
create or replace function private.pend_gap(n int, age_h numeric) returns int language sql immutable set search_path = '' as $$
  select case when age_h < 6 then 0
              else least(case when age_h < 24 then 12 when age_h < 72 then 6 when age_h < 168 then 3 else 2 end,
                         case when n >= 5 then 3 else 99 end) end $$;

create or replace function private.rem_pend() returns text
language plpgsql security definer set search_path = '' as $$
declare t timestamptz := private.clock(); h int := extract(hour from t at time zone 'Asia/Dhaka');
        n int; old timestamptz; age numeric; g int; last text; fb int; age_t text;
begin
  select count(*) filter (where group_id is null or group_id = id), min(created_at) into n, old
    from public.payments where status = 'pending';
  if n = 0 or not public.cash_on() then delete from private.job_state where k = 'pend_last'; return 'নেই'; end if;
  if h < 9 or h >= 23 then return 'চুপের সময়'; end if;
  age := extract(epoch from t - old) / 3600;
  g := private.pend_gap(n, age);
  if g = 0 then return 'এখনো নতুন'; end if;
  last := private.js_get('pend_last');
  if last is not null and t - last::timestamptz < make_interval(hours => g) - interval '5 minutes' then return 'আগেই জানানো'; end if;
  -- যাচাইয়ের অপেক্ষায় জরিমানা আটকে আছে এমন রিকোয়েস্ট
  select count(*) into fb from public.payments p
   where p.status = 'pending' and p.kind in ('contribution', 'special')
     and exists (select 1 from public.fine_wait w where w.member_id = p.member_id and w.year = private.cur_year() and w.month = p.month);
  age_t := case when age < 24 then private.bn(floor(age)::text) || ' ঘণ্টা' else private.bn(floor(age / 24)::text) || ' দিন' end;
  perform private.notify(private.staff_users(),
    case when age >= 72 or fb > 0 then '🔴 ' else '⏳ ' end || private.bn(n::text) || 'টি রিকোয়েস্ট অপেক্ষায়',
    'সবচেয়ে পুরোনোটি ' || age_t || ' ধরে পেন্ডিং। যাচাই করে "জমা হয়েছে" বা "হয়নি" দিন।' ||
    case when fb > 0 then ' এর মধ্যে ' || private.bn(fb::text) || 'টির যাচাইয়ের অপেক্ষায় জরিমানা আটকে আছে।' else '' end,
    'cash', 'req', null, 'pend');
  perform private.js_set('pend_last', t::text);
  return private.bn(n::text) || 'টি জানানো';
end $$;

-- ===================== খ) চাঁদার রিমাইন্ডার (যাঁদের এ মাসের চাঁদা বাকি) =====================
-- ১, ৩, ৪ তারিখ সকাল ১০টা; ৫ তারিখ সকাল ১০টা ও বিকেল ৫টা (সৌদি)। যাচাই হওয়া + পেন্ডিং মিলিয়ে পূরণ হলে নয়।
create or replace function private.rem_dues(p_day int, p_late boolean, p_mo int) returns int
language plpgsql security definer set search_path = '' as $$
declare m record; d private.due; due int; pend int; amt text; fa int; fx text; ttl text; body text; n int := 0;
        mon text := private.mon_full(p_mo); y int := private.cur_year(); wh text := '৫ তারিখ রাত ১২টা (আপনার দেশের সময়)';
begin
  for m in select id from public.members where active order by id loop
    d := private.mon_due(m.id, p_mo);
    if d is null then continue; end if;
    due := greatest(0, d.exp - d.paid);
    if due = 0 then continue; end if;
    select coalesce(sum(amount), 0) into pend from public.payments
     where member_id = m.id and kind in ('contribution', 'special') and year = y and month = p_mo and status = 'pending';
    if d.paid + pend >= d.exp then continue; end if;
    amt := case when d.paid > 0 then 'আরও ' || private.tk(due) || ' বাকি' else private.tk(due) end;
    fa := private.fine_calc(m.id, p_mo);
    fx := case when fa > 0 then ' সময়মতো না দিলে জরিমানা ' || private.tk(fa) || '।' else '' end;
    if p_day = 1 then ttl := '📅 চাঁদার সময় শুরু'; body := mon || ' মাসের চাঁদা ' || amt || ' — অনুগ্রহ করে ৫ তারিখের মধ্যে পাঠান।' || fx;
    elsif p_day = 3 then ttl := '⏳ ২ দিন বাকি'; body := mon || ' মাসের চাঁদা: ' || amt || '। দেরি না করে পাঠিয়ে দিন।' || fx;
    elsif p_day = 4 then ttl := '⚠️ কাল শেষ দিন'; body := mon || ' মাসের চাঁদা: ' || amt || '। যত তাড়াতাড়ি সম্ভব পাঠান।' || fx;
    elsif p_late then ttl := '⏰ শেষ সময় ঘনিয়ে এসেছে'; body := mon || ' মাসের চাঁদা: ' || amt || '। শেষ সময় ' || wh || '।' || fx;
    else ttl := '🚨 আজ শেষ দিন'; body := mon || ' মাসের চাঁদা: ' || amt || '। শেষ সময় ' || wh || '।' || fx;
    end if;
    perform private.notify(private.users_of(array[m.id]), ttl, body, 'pay', 'due', null, 'due-' || p_mo);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ===================== গ) বছর বন্ধের তাগিদ ও কাল শেষ হওয়া ভোট =====================
create or replace function private.rem_year() returns int
language plpgsql security definer set search_path = '' as $$
declare y int := private.cur_year();
begin
  if extract(year from private.clock() at time zone 'Asia/Dhaka') <= y then return 0; end if;
  perform private.notify(private.admin_users(), '🗓️ বছর বন্ধ করুন',
    private.bn(y::text) || ' সালের হিসাব এখনো বন্ধ হয়নি। ৫ জানুয়ারির আগে বছর শেষ করুন — দেরি হলে জানুয়ারির শেষ সময় বন্ধের দিন থেকে ৫ দিন বাড়বে।',
    'admin', 'not', null, 'year-close');
  return 1;
end $$;

create or replace function private.rem_polls() returns int
language plpgsql security definer set search_path = '' as $$
declare tm date := (private.clock() at time zone 'Asia/Dhaka')::date + 1; p record; who uuid[]; n int := 0;
begin
  for p in select id, question from public.polls where is_open and ends_on = tm loop
    select coalesce(array_agg(pr.user_id), '{}') into who
      from public.profiles pr join public.members mb on mb.id = pr.member_id
     where pr.active and mb.active and not exists (select 1 from public.votes v where v.poll_id = p.id and v.user_id = pr.user_id);
    if cardinality(who) = 0 then continue; end if;
    perform private.notify(who, '🗳️ কাল ভোট শেষ', left(p.question, 150) || ' — আপনি এখনো ভোট দেননি।', 'vote', 'vote', null, 'poll-' || p.id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ===================== ঘ) গিরবির মেয়াদ (অ্যাডমিনকে ৩০/৭/১/০ দিন আগে একবার করে) =====================
create or replace function private.inv_remind() returns int
language plpgsql security definer set search_path = '' as $$
declare today date := (private.clock() at time zone 'Asia/Dhaka')::date; r record; d int; th int; k text; n int := 0;
begin
  for r in select id, sector, owner, until_date from public.investments
            where voided_at is null and returned_on is null and until_date is not null loop
    d := r.until_date - today;
    th := case when d <= 0 then 0 when d <= 1 then 1 when d <= 7 then 7 when d <= 30 then 30 else -1 end;
    if th < 0 then continue; end if;
    k := 'invn_' || r.id || '_' || r.until_date || '_' || th;
    if private.js_get(k) is not null then continue; end if;
    perform private.js_set(k, '1');
    perform private.notify(private.admin_users(), '⏰ গিরবির মেয়াদ',
      r.sector || case when r.owner <> '' then ' (' || r.owner || ')' else '' end || ' — ' ||
      case when d < 0 then 'মেয়াদ পেরিয়ে গেছে' when d = 0 then 'আজ শেষ দিন' else private.bn(d::text) || ' দিন বাকি' end ||
      ' · ' || private.bn(to_char(r.until_date, 'DD-MM-YYYY')), 'inv', 'inv');
    n := n + 1;
  end loop;
  return n;
end $$;

-- ===================== ঙ) লক্ষ্য ও অগ্রগতি =====================
-- লক্ষ্য = বছরের শুরুর ফান্ড (পূর্ববর্তী তহবিল + জিসানের সঞ্চয়) + এ বছরের সব নির্ধারিত চাঁদা (নাম × (১,০০০ + বিশেষ হার));
-- নিষ্ক্রিয়ের শুধু যা দিয়েছেন। অগ্রগতি = মোট ফান্ড (নগদ + বিনিয়োগ)।
create or replace function private.goal_calc() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare y int := private.cur_year(); st jsonb; ex numeric := 0; m record; goal numeric; tot numeric; p numeric; ms int := 0;
begin
  select jsonb_object_agg(code, bal) into st from private.j_state();
  for m in select id, active from public.members loop
    if not m.active then
      ex := ex + coalesce((select sum(amount) from public.contributions where member_id = m.id and year = y), 0);
    else
      for mo in 0 .. 11 loop ex := ex + greatest(0, private.shares_at(m.id, y, mo)) * (1000 + private.sp_rate(y, mo)); end loop;
    end if;
  end loop;
  goal := (st->>'3100')::numeric + (st->>'2100')::numeric + ex;
  if ex <= 0 or goal <= 0 then return null; end if;
  tot := (st->>'1100')::numeric + (st->>'1200')::numeric;
  p := tot / goal * 100;
  ms := case when p >= 100 then 100 when p >= 90 then 90 when p >= 75 then 75 when p >= 50 then 50 else 0 end;
  return jsonb_build_object('year', y, 'goal', round(goal), 'tot', round(tot), 'p', round(p, 1), 'ms', ms);
end $$;

-- অ্যাপের হোম পাতার জন্য (লগইন করা সবাই)
create or replace function public.goal_view() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_read() then perform private.fail('login_required'); end if;
  return private.goal_calc();
end $$;

-- ৫০/৭৫/৯০/১০০% পার হলে সবাইকে একবার। প্রথমবার চুপচাপ বর্তমান ধাপ রাখা; অগ্রগতি নামলে চুপচাপ নামানো
create or replace function private.goal_run() returns text
language plpgsql security definer set search_path = '' as $$
declare g jsonb := private.goal_calc(); k text; v text; ms int; yy text; is_full boolean;
begin
  if g is null then return 'লক্ষ্য নেই'; end if;
  k := 'gl_' || (g->>'year'); v := private.js_get(k); ms := (g->>'ms')::int;
  if v is null or ms < v::int then perform private.js_set(k, ms::text); return 'ধাপ রাখা: ' || ms; end if;
  if ms = v::int then return 'একই ধাপ'; end if;
  perform private.js_set(k, ms::text);
  yy := private.bn(g->>'year'); is_full := ms >= 100;
  perform private.notify(private.all_users(),
    case when is_full then '🏆 লক্ষ্য পূরণ!' else 'লক্ষ্যের ' || private.bn(ms::text) || '% পূরণ' end,
    case when is_full then yy || '-এর লক্ষ্য ' || private.tk((g->>'goal')::numeric) || ' পূরণ হয়েছে — সবাইকে অভিনন্দন! ঐক্য • বিনিয়োগ • উন্নয়ন'
         else yy || '-এর লক্ষ্য ' || private.tk((g->>'goal')::numeric) || '-এর ' || private.bn(ms::text) || '% জমা হয়েছে — আর ' ||
              private.tk(greatest(0, (g->>'goal')::numeric - (g->>'tot')::numeric)) || ' বাকি। চলুন এগিয়ে যাই!' end,
    'home', 'gl', null, 'goal-' || (g->>'year') || '-' || ms);
  insert into public.activity_log (who, role, action, details)
  values ('সিস্টেম', 'system', 'goal_step', ms || '% · লক্ষ্য ' || (g->>'goal') || ' · জমা ' || (g->>'tot'));
  return 'জানানো: ' || ms || '%';
end $$;

-- ===================== চ) পুরোনো রেকর্ড মোছা =====================
create or replace function private.prune() returns text
language plpgsql security definer set search_path = '' as $$
declare a int; b int; c int;
begin
  delete from public.login_history where at < private.clock() - interval '90 days'; get diagnostics a = row_count;
  delete from private.job_log where at < now() - interval '30 days'; get diagnostics b = row_count;
  delete from private.kicks where at < now() - interval '1 day';
  delete from private.login_attempts where at < now() - interval '2 days';
  delete from private.job_state where (k like 'daily_%' or k like 'rc_%') and at < now() - interval '40 days'; get diagnostics c = row_count;
  delete from public.notifications where at < now() - interval '365 days';
  if to_regclass('private.push_queue') is not null then
    execute 'delete from private.push_queue where sent_at < now() - interval ''7 days'' or (tries >= 5 and at < now() - interval ''7 days'')';
  end if;
  return 'লগইন ' || a || ', লগ ' || b || ', অবস্থা ' || c;
end $$;

-- ===================== প্রতি ঘণ্টার কাজ =====================
create or replace function private.job(p_name text, p_sql text) returns void
language plpgsql security definer set search_path = '' as $$
declare r text;
begin
  begin
    execute p_sql into r;
    insert into private.job_log (job, ok, info) values (p_name, true, left(coalesce(r, ''), 300));
  exception when others then
    insert into private.job_log (job, ok, info) values (p_name, false, left(sqlerrm, 300));
  end;
end $$;

create or replace function private.hourly_run() returns void
language plpgsql security definer set search_path = '' as $$
declare t timestamptz := private.clock();
        bd timestamp := t at time zone 'Asia/Dhaka'; sa timestamp := t at time zone 'Asia/Riyadh';
        bh int := extract(hour from bd); bday int := extract(day from bd); bmo int := extract(month from bd) - 1;
        y int := private.cur_year(); dk text;
begin
  perform private.job('sus_expire',     'select private.sus_expire()::text');
  perform private.job('session_expire', 'select private.session_expire()::text');
  perform private.job('fine_auto',      'select private.fine_auto_run()::text');
  perform private.job('journal_check',  'select coalesce(private.j_check(), '''')');
  perform private.job('pend_remind',    'select private.rem_pend()');
  perform private.job('inv_remind',     'select private.inv_remind()::text');
  perform private.job('goal',           'select private.goal_run()');
  if to_regprocedure('private.push_retry()') is not null then
    perform private.job('push_retry',   'select private.push_retry()');   -- 18_push.sql
  end if;
  if to_regprocedure('private.backup_watch()') is not null then
    perform private.job('backup_watch', 'select private.backup_watch()');  -- 19_backup.sql
  end if;
  if to_regprocedure('private.rc_hourly()') is not null then
    perform private.job('rc_clean',     'select private.rc_hourly()');     -- 20_storage_clean.sql
  end if;
  -- সকাল ১০টা (ঢাকা), দিনে একবার
  dk := 'daily_' || to_char(bd, 'YYYY-MM-DD');
  if bh >= 10 and private.js_get(dk) is null then
    perform private.js_set(dk, '1');
    if bday in (1, 3, 4, 5) and extract(year from bd) = y then
      perform private.job('due_remind', format('select private.rem_dues(%s, false, %s)::text', bday, bmo));
    end if;
    perform private.job('year_remind', 'select private.rem_year()::text');
    perform private.job('poll_remind', 'select private.rem_polls()::text');
    perform private.job('prune',       'select private.prune()');
  end if;
  -- ৫ তারিখ বিকেল ৫টা (সৌদি), একবার
  dk := 'late_' || to_char(sa, 'YYYY-MM');
  if extract(day from sa) = 5 and extract(hour from sa) >= 17 and extract(year from sa) = y and private.js_get(dk) is null then
    perform private.js_set(dk, '1');
    perform private.job('due_remind_late', format('select private.rem_dues(5, true, %s)::text', extract(month from sa)::int - 1));
  end if;
end $$;

-- অ্যাডমিন: কোন কাজ শেষ কখন চলেছে, ভুল হয়েছে কি না
create or replace function public.jobs_status() returns table (job text, at timestamptz, ok boolean, info text, fails_24h bigint)
language plpgsql stable security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin
  perform private.need_admin(a);
  return query
    select distinct on (l.job) l.job, l.at, l.ok, l.info,
           (select count(*) from private.job_log x where x.job = l.job and not x.ok and x.at > now() - interval '24 hours')
      from private.job_log l order by l.job, l.at desc;
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.goal_view(), public.jobs_status() from public, anon;
grant execute on function public.goal_view(), public.jobs_status() to authenticated;
