-- =====================================================================
-- UIF → Supabase, ধাপ ২খ: তালা (Row Level Security), কে কী দেখবে/লিখবে
--
-- মূল নিয়ম:
--   • লগআউট অবস্থায় (anon) কেউ কিছুই দেখে না।
--   • সবার দেখার জিনিস (চাঁদা, জরিমানা, সারাংশ, বিনিয়োগ, নোটিশ, নিয়ম, ছবি, খাতা, ভোটের প্রশ্ন)
--     শুধু সক্রিয় সদস্যরা দেখবেন।
--   • ব্যক্তিগত তথ্য, কে কাকে ভোট দিয়েছেন: শুধু নিজের, আর যার ভূমিকা অনুমতি দেয়।
--   • টাকা জমার রিকোয়েস্ট: আগের মতো সব সক্রিয় সদস্য সবারটা দেখেন।
--   • সরল লেখার কাজ (নোটিশ, নিয়ম, বিনিয়োগ …) টেবিলে সরাসরি, ভূমিকা যাচাই করে।
--   • জটিল কাজ (পেমেন্ট, ভোট, সদস্য, বছর শেষ) শুধু 03_functions.sql-এর ফাংশন দিয়ে।
--   • অ্যাডমিনের দেওয়া অস্থায়ী পাসওয়ার্ডে ঢুকলে (must_change_pw) পড়া যায়, লেখা যায় না।
-- =====================================================================

-- ---------- সাহায্যকারী ফাংশন (security definer: profiles-এর তালা এড়িয়ে নিজের ভূমিকা পড়ে) ----------

-- সক্রিয় ব্যবহারকারীর ভূমিকা; লগইন নেই বা বন্ধ হলে null
create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.user_id = auth.uid() and p.active
$$;

-- লেখার অনুমতির জন্য ভূমিকা: অস্থায়ী পাসওয়ার্ড বদলানো না হলে null
create or replace function public.my_role_act() returns text
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.user_id = auth.uid() and p.active and not p.must_change_pw
$$;

create or replace function public.my_member_id() returns text
language sql stable security definer set search_path = '' as $$
  select p.member_id from public.profiles p where p.user_id = auth.uid() and p.active
$$;

create or replace function public.can_read() returns boolean
language sql stable set search_path = '' as $$ select public.my_role() is not null $$;

create or replace function public.is_admin() returns boolean
language sql stable set search_path = '' as $$ select coalesce(public.my_role_act() = 'admin', false) $$;

create or replace function public.cash_on() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select value = 'true' from public.settings where key = 'cash_on'), true)
$$;

-- টাকা যাচাই করতে পারেন: অ্যাডমিন, অথবা ক্যাশিয়ার (ক্যাশিয়ার প্যানেল চালু থাকলে)
create or replace function public.is_staff() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(public.my_role_act() = 'admin' or (public.my_role_act() = 'cashier' and public.cash_on()), false)
$$;

-- ---------- সব টেবিলে তালা ----------
alter table public.members        enable row level security;
alter table public.member_private enable row level security;
alter table public.profiles       enable row level security;
alter table public.settings       enable row level security;
alter table public.contributions  enable row level security;
alter table public.fines          enable row level security;
alter table public.payments       enable row level security;
alter table public.reminders      enable row level security;
alter table public.summary        enable row level security;
alter table public.investments    enable row level security;
alter table public.notices        enable row level security;
alter table public.rules          enable row level security;
alter table public.images         enable row level security;
alter table public.ledger         enable row level security;
alter table public.polls          enable row level security;
alter table public.votes          enable row level security;
alter table public.push_devices   enable row level security;
alter table public.push_prefs     enable row level security;
alter table public.activity_log   enable row level security;
-- সার্ভার 9.21-এর নতুন টেবিল
alter table public.member_nid            enable row level security;
alter table public.member_photos         enable row level security;
alter table public.special_contributions enable row level security;
alter table public.arrears               enable row level security;
alter table public.fine_runs             enable row level security;
alter table public.fine_wait             enable row level security;
alter table public.receipts              enable row level security;
alter table public.bank_deposits         enable row level security;
alter table public.inv_values            enable row level security;
alter table public.accounts              enable row level security;
alter table public.journal               enable row level security;
alter table public.transfers             enable row level security;
alter table public.new_shares            enable row level security;
alter table public.refunds               enable row level security;
alter table public.notifications         enable row level security;
alter table public.notification_state    enable row level security;
alter table public.login_history         enable row level security;
alter table public.suspensions           enable row level security;

-- লগআউট অবস্থায় কোনো টেবিল ছোঁয়া যাবে না (RLS-এর ওপর দ্বিতীয় দেয়াল)
revoke all on all tables in schema public from anon;

-- নতুন Supabase প্রকল্প টেবিলে নিজে থেকে পড়া/লেখার অনুমতি দেয় না, পুরনো প্রকল্প সব দেয়।
-- তাই কার কী অনুমতি তা এখানে স্পষ্ট করে লেখা: যেকোনো প্রকল্পে একই ফল।
-- (TRUNCATE RLS মানে না, তাই সেটা কাউকে দেওয়া হয় না)
revoke all on all tables in schema public from authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.contributions, public.fines, public.summary, public.investments,
  public.rules, public.ledger, public.notices, public.images, public.member_private, public.push_prefs to authenticated;
grant insert, delete on public.polls to authenticated;
grant delete on public.push_devices to authenticated;
-- কলাম-ভিত্তিক লেখার অনুমতি (members, settings, polls) নিচে নিজ নিজ অংশে

-- ---------- সদস্য ----------
create policy members_read on public.members for select to authenticated using (public.can_read());
-- নাম, নাম সংখ্যা, সক্রিয়তা বদলায় শুধু ফাংশন; অ্যাডমিন সরাসরি শুধু সবার-দেখার তথ্যের কলাম বদলাতে পারেন
revoke insert, update, delete on public.members from authenticated;
grant update (full_name, profession, join_date, monthly_note) on public.members to authenticated;
create policy members_info on public.members for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- আগের অ্যাপের মতো সব সক্রিয় সদস্য সবার তথ্য দেখেন (সিদ্ধান্ত ১৪-১২-২০২৬); পুরো NID আলাদা টেবিলে, শুধু অ্যাডমিন
create policy mp_read on public.member_private for select to authenticated using (public.can_read());
create policy nid_admin on public.member_nid for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy photo_read on public.member_photos for select to authenticated using (public.can_read());
revoke insert, update, delete on public.member_photos from authenticated;   -- photo_set() দিয়ে
create policy mp_write on public.member_private for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- ব্যবহারকারী ----------
-- নিজের সারি, আর অ্যাডমিন সবার। লেখা শুধু ফাংশন / Edge Function দিয়ে।
create policy profiles_read on public.profiles for select to authenticated
  using (user_id = auth.uid() or coalesce(public.my_role() = 'admin', false));
revoke insert, update, delete on public.profiles from authenticated;

-- ---------- সেটিং ----------
create policy settings_read on public.settings for select to authenticated
  using ((is_public and public.can_read()) or coalesce(public.my_role() in ('admin','cashier'), false));
-- বছর বদলায় শুধু year_close; টাকা পাঠানোর নাম্বার set_pay_info দিয়ে
create policy settings_write on public.settings for update to authenticated
  using (public.is_admin() and key not in ('year','pay_num','pay_type','pay_wa'))
  with check (public.is_admin() and key not in ('year','pay_num','pay_type','pay_wa'));
revoke insert, delete on public.settings from authenticated;
revoke update on public.settings from authenticated;
grant update (value) on public.settings to authenticated;

-- ---------- চাঁদা, জরিমানা, সারাংশ, বিনিয়োগ, নিয়ম, খাতা: সবাই দেখেন, অ্যাডমিন লেখেন ----------
create policy contrib_read  on public.contributions for select to authenticated using (public.can_read());
create policy contrib_write on public.contributions for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy fines_read  on public.fines for select to authenticated using (public.can_read());
create policy fines_write on public.fines for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy summary_read  on public.summary for select to authenticated using (public.can_read());
create policy summary_write on public.summary for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy inv_read  on public.investments for select to authenticated using (public.can_read());
create policy inv_write on public.investments for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy rules_read  on public.rules for select to authenticated using (public.can_read());
create policy rules_write on public.rules for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy ledger_read  on public.ledger for select to authenticated using (public.can_read());
create policy ledger_write on public.ledger for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- নোটিশ, ছবি: সবাই দেখেন, অ্যাডমিন লেখেন ----------
create policy notices_read  on public.notices for select to authenticated using (public.can_read());
create policy notices_write on public.notices for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy images_read  on public.images for select to authenticated using (public.can_read());
create policy images_write on public.images for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- টাকা জমার রিকোয়েস্ট: সব সক্রিয় সদস্য সবারটা দেখেন (আগের অ্যাপের মতো) ----------
create policy pay_read on public.payments for select to authenticated using (public.can_read());
revoke insert, update, delete on public.payments from authenticated;

create policy rem_read on public.reminders for select to authenticated
  using (coalesce(public.my_role() in ('admin','cashier'), false));
revoke insert, update, delete on public.reminders from authenticated;

-- ---------- ভোট ----------
create policy polls_read on public.polls for select to authenticated using (public.can_read());
create policy polls_add  on public.polls for insert to authenticated with check (public.is_admin());
create policy polls_del  on public.polls for delete to authenticated using (public.is_admin());
-- সরাসরি শুধু খোলা/বন্ধ; প্রশ্ন ও অপশন বদলায় poll_edit (ভোট ঠিক জায়গায় রাখতে)
revoke update on public.polls from authenticated;
grant update (is_open) on public.polls to authenticated;
create policy polls_open on public.polls for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- কে কাকে ভোট দিয়েছেন: নিজেরটা, আর অ্যাডমিন সবার। মোট সংখ্যা poll_counts() দিয়ে সবাই।
create policy votes_read on public.votes for select to authenticated
  using (user_id = auth.uid() or coalesce(public.my_role() = 'admin', false));
revoke insert, update, delete on public.votes from authenticated;

-- ---------- পুশ: শুধু নিজের ডিভাইস ও পছন্দ ----------
create policy push_dev_own on public.push_devices for select to authenticated using (user_id = auth.uid() and public.can_read());
create policy push_dev_del on public.push_devices for delete to authenticated using (user_id = auth.uid());
revoke insert, update on public.push_devices from authenticated;   -- যোগ হয় push_register() দিয়ে

create policy push_pref_own on public.push_prefs for all to authenticated
  using (user_id = auth.uid() and public.can_read()) with check (user_id = auth.uid() and public.can_read());

-- ---------- টাকার হিসাব (9.21): সবাই দেখেন, লেখা শুধু ফাংশন দিয়ে, যাতে হিসাব খাতা সবসময় মেলে ----------
create policy spc_read  on public.special_contributions for select to authenticated using (public.can_read());
create policy arr_read  on public.arrears        for select to authenticated using (public.can_read());
create policy fr_read   on public.fine_runs      for select to authenticated using (public.can_read());
create policy fw_read   on public.fine_wait      for select to authenticated using (public.can_read());
create policy bd_read   on public.bank_deposits  for select to authenticated using (public.can_read());
create policy iv_read   on public.inv_values     for select to authenticated using (public.can_read());
create policy acc_read  on public.accounts       for select to authenticated using (public.can_read());
create policy tr_read   on public.transfers      for select to authenticated using (public.can_read());
create policy ns_read   on public.new_shares     for select to authenticated using (public.can_read());
create policy ref_read  on public.refunds        for select to authenticated using (public.can_read());
-- হিসাব খাতা: অ্যাডমিন ও ক্যাশিয়ার
create policy jr_read   on public.journal        for select to authenticated using (coalesce(public.my_role() in ('admin','cashier'), false));
-- রশিদ: নিজের, আর অ্যাডমিন-ক্যাশিয়ার
create policy rc_read   on public.receipts       for select to authenticated
  using (member_id = public.my_member_id() or coalesce(public.my_role() in ('admin','cashier'), false));
revoke insert, update, delete on public.special_contributions, public.arrears, public.fine_runs, public.fine_wait,
  public.bank_deposits, public.inv_values, public.accounts, public.journal, public.transfers, public.new_shares,
  public.refunds, public.receipts from authenticated;

-- ---------- নোটিফিকেশন: নিজের বার্তা; অ্যাডমিন সব ----------
create policy nf_read on public.notifications for select to authenticated
  using ((auth.uid() = any (recipients) and public.can_read()) or public.is_admin());
create policy nfs_own on public.notification_state for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.notifications, public.notification_state from authenticated;

-- ---------- লগইন ইতিহাস, স্থগিত: শুধু অ্যাডমিন ----------
create policy lh_admin  on public.login_history for select to authenticated using (coalesce(public.my_role() = 'admin', false));
create policy sus_admin on public.suspensions   for select to authenticated using (coalesce(public.my_role() = 'admin', false));
revoke insert, update, delete on public.login_history, public.suspensions from authenticated;

-- ---------- কার্যক্রমের ইতিহাস: শুধু অ্যাডমিন পড়েন, কেউ লেখেন না ----------
create policy log_read on public.activity_log for select to authenticated
  using (coalesce(public.my_role() = 'admin', false));
revoke insert, update, delete on public.activity_log from authenticated;

-- ---------- কার্যক্রমের ইতিহাস স্বয়ংক্রিয়ভাবে লেখা ----------
create or replace function private.log_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end;
  n jsonb := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end;
  r jsonb := coalesce(n, o);
  who text; rl text; det text; k text; parts text[] := '{}';
begin
  -- ইমপোর্টের সময় service role চাইলে লগ বন্ধ রাখতে পারে
  if current_setting('uif.skip_log', true) = 'on' and current_user in ('postgres','service_role') then
    return null;
  end if;
  select p.display_name, p.role into who, rl from public.profiles p where p.user_id = auth.uid();
  det := coalesce(r->>'id', r->>'member_id', r->>'key', r->>'user_id', r->>'poll_id', '');
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      if n->k is distinct from o->k then
        -- ব্যক্তিগত তথ্যের মান লগে রাখা হয় না, শুধু কোন ঘর বদলেছে
        parts := parts || (case when tg_table_name in ('member_private','member_nid') then k
                                else k || '=' || left(coalesce(n->>k, ''), 120) end);
      end if;
    end loop;
    det := det || ' ' || array_to_string(parts, ', ');
  elsif tg_op = 'INSERT' and tg_table_name not in ('member_private','member_nid') then
    det := left(n::text, 400);
  end if;
  insert into public.activity_log (user_id, who, role, action, details)
  values (auth.uid(), coalesce(who, 'সিস্টেম'), coalesce(rl, 'system'),
          tg_table_name || '.' || lower(tg_op), left(det, 500));
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['members','member_private','profiles','settings','contributions','fines','payments',
                           'summary','investments','notices','rules','images','ledger','polls','votes','reminders',
                           'member_nid','special_contributions','arrears','bank_deposits','transfers','new_shares',
                           'refunds','suspensions']
  loop
    execute format('create trigger log_%1$s after insert or update or delete on public.%1$I
                    for each row execute function private.log_change()', t);
  end loop;
end $$;

-- profiles.last_seen প্রতি মিনিটে বদলায়: সেটা লগে না রাখা
drop trigger if exists log_profiles on public.profiles;
create trigger log_profiles after insert or delete or update of role, active, member_id, username, display_name, must_change_pw
  on public.profiles for each row execute function private.log_change();
