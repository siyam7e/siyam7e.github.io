-- =====================================================================
-- UIF → Supabase: ব্যাংক জমা, বিনিয়োগ, আয়-ব্যয় ও সারসংক্ষেপের অঙ্ক (সার্ভার 9.21 থেকে)
-- এগুলো শুধু এই ফাংশন দিয়ে বদলায় (অ্যাডমিনও সরাসরি লেখেন না); হিসাব খাতা নিজে মেলে (11_journal.sql)।
-- =====================================================================

-- "০৫-০১-২০২৬", "5/1/2026" বা "2026-01-05" → "05-01-2026"; খালি হলে খালি
create or replace function private.dmy(v text) returns text language plpgsql immutable set search_path = '' as $$
declare s text := trim(coalesce(v, '')); m text[];
begin
  if s = '' then return ''; end if;
  m := regexp_match(s, '^(\d{4})-(\d{1,2})-(\d{1,2})$');
  if m is not null then return lpad(m[3], 2, '0') || '-' || lpad(m[2], 2, '0') || '-' || m[1]; end if;
  m := regexp_match(s, '^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$');
  if m is not null then return lpad(m[1], 2, '0') || '-' || lpad(m[2], 2, '0') || '-' || m[3]; end if;
  perform private.fail('তারিখ সঠিক নয় (দিন-মাস-বছর)');
end $$;
create or replace function private.dmy_date(v text) returns date language sql immutable set search_path = '' as $$
  select case when private.dmy(v) = '' then null else to_date(private.dmy(v), 'DD-MM-YYYY') end $$;
create or replace function private.today_bd() returns text language sql stable set search_path = '' as $$
  select to_char(private.clock() at time zone 'Asia/Dhaka', 'DD-MM-YYYY') $$;

-- ===================== হাতে ও ব্যাংকে =====================
-- ব্যাংকে = আয়-ব্যয়ের ব্যাংক এন্ট্রি (জমা/খরচ/স্থানান্তর) + বাতিল নয় এমন ব্যাংক জমা; হাতে = মোট নগদ − ব্যাংকে
create or replace function private.bank_bal() returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(case when to_acc = 'bank' then amount else 0 end) - sum(case when from_acc = 'bank' then amount else 0 end)
                     from public.ledger where voided_at is null), 0)
       + coalesce((select sum(amount) from public.bank_deposits where voided_at is null), 0) $$;
create or replace function private.hand_bal() returns numeric language sql stable security definer set search_path = '' as $$
  select round((select bal from private.j_book() where code = '1100') - private.bank_bal()) $$;

-- অ্যাপের জন্য: মোট নগদ, হাতে, ব্যাংকে, বিনিয়োগ
create or replace function public.cash_position() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a public.profiles := private.actor(); c numeric; b numeric := private.bank_bal();
begin
  select bal into c from private.j_book() where code = '1100';
  return jsonb_build_object('cash', round(c), 'bank', round(b), 'hand', round(c - b),
    'invest', (select round(bal) from private.j_book() where code = '1200'));
end $$;

-- ===================== ব্যাংক জমা =====================
-- ক্যাশিয়ার (প্যানেল চালু থাকলে) বা অ্যাডমিন: হাতের নগদ ব্যাংকে; রশিদের ছবি বাধ্যতামূলক। মোট ফান্ড ও খাতা বদলায় না
create or replace function public.bank_deposit_add(p_amount int, p_date text, p_note text, p_rc_sha text, p_rc_path text, p_rc_size int default 0)
returns text language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); hand numeric; nid text; d text;
begin
  perform private.need_staff(a);
  if coalesce(p_amount, 0) <= 0 then perform private.fail('টাকার পরিমাণ লিখুন'); end if;
  if p_rc_path is null or p_rc_sha is null then perform private.fail('ব্যাংকের রশিদের ছবি দিন'); end if;
  perform private.rc_check(lower(p_rc_sha), '');                 -- হুবহু একই ছবি আগে ব্যবহার হলে থামে
  d := coalesce(nullif(private.dmy(p_date), ''), private.today_bd());
  perform pg_advisory_xact_lock(hashtext('uif_bank_deposit'));
  hand := private.hand_bal();
  if p_amount > hand then perform private.fail('হাতের নগদ ' || private.tk(hand) || ' — এর বেশি জমা দেওয়া যায় না'); end if;
  select 'BD-' || lpad((coalesce(max(substring(id from '^BD-(\d+)$')::int), 0) + 1)::text, 3, '0') into nid from public.bank_deposits;
  insert into public.bank_deposits (id, entry_date, amount, note, created_by, receipt)
  values (nid, to_date(d, 'DD-MM-YYYY'), p_amount, left(trim(coalesce(p_note, '')), 200), a.display_name, '1');
  insert into public.receipts (payment_id, member_id, path, sha256, dhash, size_bytes)
  values (nid, a.member_id, p_rc_path, lower(p_rc_sha), '', coalesce(p_rc_size, 0));
  perform private.notify(private.all_users(), '🏛️ ব্যাংকে জমা', a.display_name || ' ব্যাংকে ' || private.tk(p_amount) || ' জমা দিয়েছেন — রশিদ দেখুন', 'bank', 'pay', a.user_id);
  return nid;
end $$;

create or replace function private.bd_get(p_id text) returns public.bank_deposits
language plpgsql security definer set search_path = '' as $$
declare r public.bank_deposits;
begin
  select * into r from public.bank_deposits where id = p_id for update;
  if not found then perform private.fail('জমা পাওয়া যায়নি'); end if;
  return r;
end $$;

-- অ্যাডমিন: রশিদ মিলিয়ে যাচাই
create or replace function public.bank_deposit_ok(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); r public.bank_deposits;
begin
  perform private.need_admin(a);
  r := private.bd_get(p_id);
  if r.voided_at is not null then perform private.fail('এই জমা আগেই বাতিল হয়েছে'); end if;
  if r.verified_at is not null then perform private.fail('এই জমা আগেই যাচাই হয়েছে'); end if;
  update public.bank_deposits set verified_by = a.display_name, verified_at = now() where id = p_id;
end $$;

-- অ্যাডমিন: কারণসহ বাতিল (টাকা আবার "হাতে" ধরা হয়)
create or replace function public.bank_deposit_void(p_id text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); why text := private.need_reason(p_reason); r public.bank_deposits;
begin
  perform private.need_admin(a);
  r := private.bd_get(p_id);
  if r.voided_at is not null then perform private.fail('এই জমা আগেই বাতিল হয়েছে'); end if;
  update public.bank_deposits set voided_at = now(), voided_by = a.display_name, void_reason = why where id = p_id;
end $$;

-- অ্যাডমিন: আগে বাতিল করা জমা পুরো মোছা (রশিদের ছাপসহ, যাতে ছবিটি আবার দেওয়া যায়)। ফেরত: Storage-এ মোছার ফাইল
create or replace function public.bank_deposit_purge(p_id text) returns text
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); r public.bank_deposits; pth text;
begin
  perform private.need_admin(a);
  r := private.bd_get(p_id);
  if r.voided_at is null then perform private.fail('শুধু বাতিল করা জমা মোছা যায় — আগে বাতিল করুন'); end if;
  delete from public.receipts where payment_id = p_id returning path into pth;
  delete from public.bank_deposits where id = p_id;
  return pth;
end $$;

-- ===================== সারসংক্ষেপের অঙ্ক =====================
-- null = বদলায় না; prev = পূর্ববর্তী তহবিল, jisan = জিসানের সঞ্চয়, tax = ব্যাংক ট্যাক্স, profit = বিনিয়োগের লাভ, irr = সেচ খরচ
create or replace function public.summary_set(p_values jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); k text; v numeric; ch text[] := '{}';
begin
  perform private.need_admin(a);
  for k in select jsonb_object_keys(coalesce(p_values, '{}')) loop
    if k not in ('prev','jisan','tax','profit','irr') then perform private.fail('অজানা অঙ্ক: ' || k); end if;
    begin v := (p_values->>k)::numeric; exception when others then v := null; end;
    if v is null or v < 0 then perform private.fail('সঠিক সংখ্যা লিখুন'); end if;
    insert into public.summary (key, value) values (k, v) on conflict (key) do update set value = excluded.value;
    ch := ch || (k || ' = ' || private.tk(v));
  end loop;
  perform private.after_fin('sum_set', array_to_string(ch, ', '));
end $$;

-- ===================== আয়-ব্যয় =====================
-- p_type: in (আয়, p_to-তে) | out (খরচ, p_from থেকে) | tr (হাত ↔ ব্যাংক); p_inv = আয় হলে কোন বিনিয়োগের লাভ
create or replace function public.ledger_add(p_type text, p_amount int, p_date text, p_cat text, p_from text default null,
  p_to text default null, p_note text default '', p_inv text default '') returns text
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); f text; t text; nid text;
begin
  perform private.need_admin(a);
  if p_type not in ('in','out','tr') then perform private.fail('ধরন সঠিক নয়'); end if;
  if coalesce(p_amount, 0) <= 0 then perform private.fail('টাকার পরিমাণ লিখুন'); end if;
  if p_type = 'in' then t := p_to; if t is null or t not in ('hand','bank') then perform private.fail('কোথায় জমা হলো বাছাই করুন'); end if; end if;
  if p_type = 'out' then f := p_from; if f is null or f not in ('hand','bank') then perform private.fail('কোথা থেকে খরচ হলো বাছাই করুন'); end if; end if;
  if p_type = 'tr' then
    f := p_from; t := p_to;
    if f is null or t is null or f not in ('hand','bank') or t not in ('hand','bank') or f = t then perform private.fail('স্থানান্তরের জায়গা সঠিক নয়'); end if;
  end if;
  insert into public.ledger (entry_date, type, category, amount, from_acc, to_acc, note, investment_id, created_by)
  values (private.dmy(p_date), p_type, left(trim(coalesce(p_cat, '')), 60), p_amount, f, t, left(trim(coalesce(p_note, '')), 200),
          case when p_type = 'in' then left(trim(coalesce(p_inv, '')), 30) else '' end, a.display_name)
  returning id into nid;
  perform private.after_fin('led_add', trim(coalesce(p_cat, '')) || ' · ' || private.tk(p_amount));
  return nid;
end $$;

create or replace function public.ledger_void(p_id text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); why text := private.need_reason(p_reason); r public.ledger;
begin
  perform private.need_admin(a);
  select * into r from public.ledger where id = p_id and voided_at is null for update;
  if not found then perform private.fail('সারি পাওয়া যায়নি'); end if;
  if trim(r.category) = 'সদস্যকে ফেরত' then perform private.fail('সদস্যকে ফেরতের এন্ট্রি বাতিল করা যায় না'); end if;
  if trim(r.category) = 'নতুন নাম' and r.type = 'tr' then perform private.fail('নতুন নামের ব্যাংক-স্থানান্তর বাতিল করা যায় না'); end if;
  update public.ledger set voided_at = now(), voided_by = a.display_name, void_reason = why where id = p_id;
  perform private.after_fin('led_void', r.category || ' · ' || private.tk(r.amount) || ' · কারণ: ' || why);
end $$;

-- ===================== বিনিয়োগ =====================
create or replace function private.inv_value(p_id text, p_date text, p_value int, p_by text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.investments set current_value = p_value, value_date = p_date where id = p_id;
  insert into public.inv_values (investment_id, value_date, value, created_by) values (p_id, p_date, p_value, p_by);
end $$;
create or replace function private.inv_check(p_sector text, p_amount int, p_current int) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if length(trim(coalesce(p_sector, ''))) = 0 then perform private.fail('খাতের নাম লিখুন'); end if;
  if coalesce(p_amount, 0) <= 0 then perform private.fail('টাকার পরিমাণ সঠিক নয় (০-এর বেশি লিখুন)'); end if;
  if coalesce(p_current, 0) < 0 then perform private.fail('বর্তমান মূল্য সঠিক নয়'); end if;
end $$;

-- p_until = গিরবির মেয়াদ শেষ (মেয়াদের আগে অ্যাডমিনকে মনে করানো হয়)
create or replace function public.inv_add(p_sector text, p_amount int, p_date text, p_current int default 0, p_note text default '',
  p_owner text default '', p_land text default '', p_until text default '') returns text
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); nid text;
begin
  perform private.need_admin(a);
  perform private.inv_check(p_sector, p_amount, p_current);
  insert into public.investments (sector, amount, invest_date, note, owner, land, until_date)
  values (left(trim(p_sector), 120), p_amount, private.dmy(p_date), left(trim(coalesce(p_note, '')), 500),
          left(trim(coalesce(p_owner, '')), 60), left(trim(coalesce(p_land, '')), 40), private.dmy_date(p_until))
  returning id into nid;
  if coalesce(p_current, 0) > 0 then perform private.inv_value(nid, private.today_bd(), p_current, a.display_name); end if;
  perform private.after_fin('inv_add', trim(p_sector) || ' · ' || private.tk(p_amount));
  return nid;
end $$;

create or replace function public.inv_edit(p_id text, p_sector text, p_amount int, p_date text, p_current int, p_note text,
  p_owner text default '', p_land text default '', p_until text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); r public.investments;
begin
  perform private.need_admin(a);
  select * into r from public.investments where id = p_id and voided_at is null for update;
  if not found then perform private.fail('সারি পাওয়া যায়নি'); end if;
  perform private.inv_check(p_sector, p_amount, p_current);
  update public.investments set sector = left(trim(p_sector), 120), amount = p_amount, invest_date = private.dmy(p_date),
         note = left(trim(coalesce(p_note, '')), 500), owner = left(trim(coalesce(p_owner, '')), 60),
         land = left(trim(coalesce(p_land, '')), 40), until_date = private.dmy_date(p_until)
   where id = p_id;
  if coalesce(p_current, 0) <> r.current_value then perform private.inv_value(p_id, private.today_bd(), coalesce(p_current, 0), a.display_name); end if;
  perform private.after_fin('inv_edit', trim(p_sector) || ' · ' || private.tk(p_amount));
end $$;

-- শুধু বর্তমান মূল্য হালনাগাদ (হিসাবে ধরা হয় না, শুধু দেখানো)
create or replace function public.inv_val(p_id text, p_current int, p_date text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin
  perform private.need_admin(a);
  if not exists (select 1 from public.investments where id = p_id and voided_at is null) then perform private.fail('সারি পাওয়া যায়নি'); end if;
  if coalesce(p_current, -1) < 0 then perform private.fail('বর্তমান মূল্য সঠিক নয়'); end if;
  perform private.inv_value(p_id, coalesce(nullif(private.dmy(p_date), ''), private.today_bd()), p_current, a.display_name);
end $$;

-- জমি ফেরত / গিরবি শেষ: মূলধন নগদে ফেরত আসে; p_undo = আবার চালু
create or replace function public.inv_ret(p_id text, p_date text default '', p_undo boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); r public.investments; d text;
begin
  perform private.need_admin(a);
  select * into r from public.investments where id = p_id and voided_at is null for update;
  if not found then perform private.fail('সারি পাওয়া যায়নি'); end if;
  if p_undo then
    if r.returned_on is null then perform private.fail('এটি ফেরত চিহ্নিত নয়'); end if;
    update public.investments set returned_on = null where id = p_id;
    perform private.after_fin('inv_ret', r.sector || ' · ' || private.tk(r.amount) || ' · আবার চালু');
    return;
  end if;
  if r.returned_on is not null then perform private.fail('আগেই ফেরত চিহ্নিত'); end if;
  d := coalesce(nullif(private.dmy(p_date), ''), private.today_bd());
  update public.investments set returned_on = to_date(d, 'DD-MM-YYYY') where id = p_id;
  perform private.after_fin('inv_ret', r.sector || ' · ' || private.tk(r.amount) || ' · মূলধন নগদে ফেরত (' || d || ')');
end $$;

create or replace function public.inv_void(p_id text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); why text := private.need_reason(p_reason); r public.investments;
begin
  perform private.need_admin(a);
  select * into r from public.investments where id = p_id and voided_at is null for update;
  if not found then perform private.fail('সারি পাওয়া যায়নি'); end if;
  update public.investments set voided_at = now(), voided_by = a.display_name, void_reason = why where id = p_id;
  perform private.after_fin('inv_void', r.sector || ' · ' || private.tk(r.amount) || ' · কারণ: ' || why);
end $$;

-- ---------- অনুমতি ----------
revoke all on all functions in schema private from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array[
    'public.cash_position()', 'public.bank_deposit_add(int, text, text, text, text, int)', 'public.bank_deposit_ok(text)',
    'public.bank_deposit_void(text, text)', 'public.bank_deposit_purge(text)', 'public.summary_set(jsonb)',
    'public.ledger_add(text, int, text, text, text, text, text, text)', 'public.ledger_void(text, text)',
    'public.inv_add(text, int, text, int, text, text, text, text)', 'public.inv_edit(text, text, int, text, int, text, text, text, text)',
    'public.inv_val(text, int, text)', 'public.inv_ret(text, text, boolean)', 'public.inv_void(text, text)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;
