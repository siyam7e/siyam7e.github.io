-- =====================================================================
-- UIF → Supabase: হিসাব খাতা (Double-Entry Journal), সার্ভার 9.21-এর jState/jSync থেকে
-- টেবিলগুলোর বর্তমান অবস্থা থেকে প্রতিটি খাতের ব্যালান্স হিসাব হয়; খাতার সঙ্গে পার্থক্যটুকু
-- একটি ভাউচারে ডেবিট/ক্রেডিট হিসেবে লেখা হয়। নগদ (1100) = বাকি সব খাতের ভারসাম্য, তাই ভাউচার সবসময় সমান।
-- খাতা থেকে কিছু মোছা হয় না; ভুল হলে উল্টো ভাউচার পড়ে।
-- মেলানো হয় লেনদেন শেষ হওয়ার মুহূর্তে (deferred trigger): একটি কাজে কয়েকটি টেবিল বদলালেও একটিই ভাউচার।
-- =====================================================================

-- কাজের নাম (৯.২১-এর J_ACT)
create or replace function private.j_act(a text) returns text language sql immutable set search_path = '' as $$
  select case a
    when 'contrib_set' then 'চাঁদা এন্ট্রি'            when 'pay_cash' then 'ক্যাশ জমা'
    when 'pay_set' then 'টাকার রিকোয়েস্ট যাচাই'       when 'pay_del' then 'রিকোয়েস্ট বাতিল (অ্যাডমিন)'
    when 'fine_add' then 'জরিমানা যোগ'                 when 'fine_edit' then 'জরিমানা সংশোধন'
    when 'fine_void' then 'জরিমানা বাতিল'              when 'fine_auto' then 'স্বয়ংক্রিয় জরিমানা (হাতে)'
    when 'fine_autorun' then 'স্বয়ংক্রিয় জরিমানা'      when 'arr_edit' then 'বকেয়া চাঁদা সংশোধন'
    when 'inv_add' then 'বিনিয়োগ যোগ'                 when 'inv_edit' then 'বিনিয়োগ সংশোধন'
    when 'inv_void' then 'বিনিয়োগ বাতিল'              when 'inv_ret' then 'গিরবি/বিনিয়োগ ফেরত'
    when 'sum_set' then 'সারসংক্ষেপের অঙ্ক বদল'         when 'led_add' then 'আয়-ব্যয় এন্ট্রি'
    when 'led_void' then 'আয়-ব্যয় বাতিল'               when 'spc_add' then 'বিশেষ চাঁদা যোগ'
    when 'spc_void' then 'বিশেষ চাঁদা বাতিল'            when 'year_close' then 'বছর শেষে হিসাব বন্ধ (আয় → তহবিল)'
    when 'migrate' then 'প্রারম্ভিক ব্যালান্স (Sheets থেকে)'
    when 'auto_check' then 'সরাসরি বদল ধরা পড়েছে'      when 'mem_add' then 'নতুন সদস্য'
    when 'mem_edit' then 'সদস্যের তথ্য বদল'            when 'mem_leave' then 'সদস্যকে ফেরত দিয়ে নিষ্ক্রিয়'
    when 'ns_add' then 'নতুন নাম যোগ'
    else a end $$;

-- টেবিলগুলোর অবস্থা থেকে খাতের ব্যালান্স (স্বাভাবিক দিকে ধনাত্মক)
create or replace function private.j_state() returns table (code text, bal numeric)
language plpgsql stable security definer set search_path = '' as $$
declare y int := private.cur_year(); b jsonb := '{}'; r record; c numeric := 0; d numeric := 0; k text;
begin
  for r in select a.code from public.accounts a loop b := b || jsonb_build_object(r.code, 0); end loop;
  -- চলতি বছরের চাঁদা, বিশেষ চাঁদা, পরিশোধিত জরিমানা (বছর শেষে এগুলো "পূর্ববর্তী তহবিলে" যায়)
  b := jsonb_set(b, '{4100}', to_jsonb((select coalesce(sum(amount), 0) from public.contributions where year = y)));
  b := jsonb_set(b, '{4200}', to_jsonb((select coalesce(sum(amount), 0) from public.special_contributions where year = y and voided_at is null)));
  b := jsonb_set(b, '{4300}', to_jsonb((select coalesce(sum(amount), 0) from public.fines where status = 'paid' and voided_at is null and closed_year is null)));
  -- বিনিয়োগ (ফেরত আসেনি ও বাতিল নয়)
  b := jsonb_set(b, '{1200}', to_jsonb((select coalesce(sum(amount), 0) from public.investments where voided_at is null and returned_on is null)));
  -- সারসংক্ষেপের অঙ্ক
  for r in select s.key, s.value from public.summary s loop
    k := case r.key when 'prev' then '3100' when 'jisan' then '2100' when 'tax' then '5100' when 'profit' then '4400' when 'irr' then '5200' end;
    if k is not null then b := jsonb_set(b, array[k], to_jsonb((b->>k)::numeric + r.value)); end if;
  end loop;
  -- আয়-ব্যয় (হাত ↔ ব্যাংক বদল হিসাবে ধরা হয় না: দুটোই নগদ)
  for r in select l.type, l.category, l.amount from public.ledger l where l.voided_at is null and l.type in ('in','out') loop
    k := case when r.type = 'in' then case when r.category ~ 'লাভ|নাফা' then '4400' else '4900' end
              when trim(r.category) = 'সদস্যকে ফেরত' then '3200'
              when r.category ~ 'ট্যাক্স|চার্জ' then '5100'
              when r.category ~ 'সেচ|চাষ' then '5200' else '5900' end;
    b := jsonb_set(b, array[k], to_jsonb((b->>k)::numeric + r.amount));
  end loop;
  for r in select a.code, a.side from public.accounts a where a.code <> '1100' loop
    if r.side = 'C' then c := c + (b->>r.code)::numeric; else d := d + (b->>r.code)::numeric; end if;
  end loop;
  b := jsonb_set(b, '{1100}', to_jsonb(c - d));
  return query select a.code, (b->>a.code)::numeric from public.accounts a order by a.code;
end $$;

-- খাতা থেকে খাতের ব্যালান্স
create or replace function private.j_book() returns table (code text, bal numeric)
language sql stable security definer set search_path = '' as $$
  select a.code, coalesce(sum(case when a.side = 'D' then j.debit - j.credit else j.credit - j.debit end), 0)
    from public.accounts a left join public.journal j on j.account = a.code
   group by a.code order by a.code $$;

-- অবস্থা আর খাতা মেলানো; পার্থক্য থাকলে একটি ভাউচার। ফেরত: ভাউচার আইডি বা null
create or replace function private.j_sync(p_act text, p_desc text default '') returns text
language plpgsql security definer set search_path = '' as $$
declare v text; who text; dsc text; n int := 0; r record;
begin
  perform pg_advisory_xact_lock(hashtext('uif_journal'));        -- একসাথে দুটি কাজ এলে একটির পর আরেকটি
  for r in select s.code, a.name, a.side, round(s.bal - b.bal) d
             from private.j_state() s join private.j_book() b using (code) join public.accounts a using (code)
            where round(s.bal - b.bal) <> 0
            order by case when (a.side = 'D') = (round(s.bal - b.bal) > 0) then 0 else 1 end, s.code loop   -- ডেবিট আগে
    if v is null then
      v := 'J' || to_char(clock_timestamp() at time zone 'UTC', 'YYMMDDHH24MISS') || upper(substr(md5(random()::text), 1, 4));
      select display_name into who from public.profiles where user_id = auth.uid();
      dsc := left(private.j_act(p_act) || case when coalesce(p_desc, '') <> '' then ' · ' || p_desc else '' end, 300);
    end if;
    insert into public.journal (voucher, account, debit, credit, description, action, who)
    values (v, r.code,
            case when (r.side = 'D') = (r.d > 0) then abs(r.d) else 0 end,
            case when (r.side = 'D') = (r.d > 0) then 0 else abs(r.d) end,
            dsc, p_act, coalesce(who, 'সিস্টেম'));
    n := n + 1;
  end loop;
  return v;
end $$;

-- টাকার কাজের নাম ও বিবরণ রেখে দেওয়া; লেনদেন শেষে খাতা মেলানোর সময় ভাউচারে বসে
create or replace function private.after_fin(p_action text, p_desc text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('uif.jact', coalesce(p_action, ''), true);
  perform set_config('uif.jdesc', left(coalesce(p_desc, ''), 200), true);
end $$;

-- লেনদেন শেষে একবার মেলানো (প্রথম ট্রিগারটি মেলায়, বাকিগুলো পার্থক্য পায় না)
create or replace function private.j_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.j_sync(coalesce(nullif(current_setting('uif.jact', true), ''), tg_argv[0]),
                         coalesce(current_setting('uif.jdesc', true), ''));
  return null;
end $$;

do $$ declare t text; a text; begin
  for t, a in select * from (values ('contributions','contrib_set'), ('special_contributions','spc_add'), ('fines','fine_edit'),
                                    ('summary','sum_set'), ('investments','inv_edit'), ('ledger','led_add')) x loop
    execute format('drop trigger if exists j_sync on public.%I', t);
    execute format('create constraint trigger j_sync after insert or update or delete on public.%I
                    deferrable initially deferred for each row execute function private.j_trg(%L)', t, a);
  end loop;
end $$;

-- প্রতি ঘণ্টার যাচাই (pg_cron): কেউ ড্যাশবোর্ড থেকে সরাসরি বদলালে ধরা পড়ে
create or replace function private.j_check() returns text
language sql security definer set search_path = '' as $$ select private.j_sync('auto_check', '') $$;

-- অ্যাপের জন্য (অ্যাডমিন/ক্যাশিয়ার): খাতের ব্যালান্স, ডেবিট = ক্রেডিট যাচাই, অবস্থার সঙ্গে অমিল, সাম্প্রতিক ভাউচার
create or replace function public.journal_view() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin
  if a.role not in ('admin','cashier') then perform private.fail('শুধু ক্যাশিয়ার বা অ্যাডমিন'); end if;
  return jsonb_build_object(
    'acc',  (select jsonb_agg(jsonb_build_array(c.code, c.name, c.side, b.bal) order by c.code)
               from public.accounts c join private.j_book() b using (code)),
    'dr',   (select coalesce(sum(debit), 0) from public.journal),
    'cr',   (select coalesce(sum(credit), 0) from public.journal),
    'lines', (select count(*) from public.journal),
    'diff', (select coalesce(jsonb_agg(s.code), '[]') from private.j_state() s join private.j_book() b using (code) where round(s.bal - b.bal) <> 0),
    'rows', (select coalesce(jsonb_agg(jsonb_build_array(voucher, at, account, debit, credit, description, action, who) order by id desc), '[]')
               from (select * from public.journal order by id desc limit 400) j));
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.journal_view() from public, anon;
grant execute on function public.journal_view() to authenticated;
