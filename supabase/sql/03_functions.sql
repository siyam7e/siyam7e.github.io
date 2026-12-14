-- =====================================================================
-- UIF → Supabase, ধাপ ২গ: জটিল কাজের ফাংশন (অ্যাপ এগুলো supabase.rpc() দিয়ে ডাকবে)
-- প্রতিটি ফাংশন নিজে যাচাই করে কে ডাকছেন (auth.uid()), অ্যাপ যা পাঠায় তা বিশ্বাস করে না।
-- একেকটি ফাংশন একটি ট্রানজ্যাকশন: মাঝপথে ভুল হলে কিছুই বদলায় না।
-- =====================================================================

-- ---------- ভেতরের সাহায্যকারী ----------
create or replace function private.fail(msg text) returns void
language plpgsql set search_path = '' as $$ begin raise exception using message = msg, errcode = 'P0001'; end $$;

-- যিনি ডাকছেন (সক্রিয়, অস্থায়ী পাসওয়ার্ড বদলানো হয়েছে)
create or replace function private.actor() returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where user_id = auth.uid();
  if p.user_id is null or not p.active then perform private.fail('login_required'); end if;
  if p.must_change_pw then perform private.fail('must_change_pw'); end if;
  return p;
end $$;

create or replace function private.cur_year() returns int
language sql stable security definer set search_path = '' as $$
  select value::int from public.settings where key = 'year'
$$;

create or replace function private.hist(h jsonb, who text, status text) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(h, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('at', now(), 'by', who, 'status', status))
$$;

-- ---------- সবাই: অনলাইন, তালিকা, ভোটের সংখ্যা ----------

-- অ্যাপ খোলা থাকলে প্রতি মিনিটে
create or replace function public.ping() returns void
language sql security definer set search_path = '' as $$
  update public.profiles set last_seen = now() where user_id = auth.uid() and active
$$;

-- কে অনলাইনে, কার কী ভূমিকা (ইউজারনেম বা অন্য কিছু নয়)
create or replace function public.roster()
returns table (name text, role text, seconds_ago int, online boolean)
language sql stable security definer set search_path = '' as $$
  select p.display_name, p.role,
         case when p.last_seen is null then -1 else extract(epoch from now() - p.last_seen)::int end,
         coalesce(now() - p.last_seen < interval '2 minutes', false)
    from public.profiles p
   where p.active and public.can_read()
$$;

create or replace function public.poll_counts()
returns table (poll_id text, choice smallint, n bigint)
language sql stable security definer set search_path = '' as $$
  select v.poll_id, v.choice, count(*) from public.votes v where public.can_read() group by 1, 2
$$;

-- ---------- ভোট দেওয়া ----------
create or replace function public.cast_vote(p_poll text, p_choice int) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); pl public.polls; m public.members;
begin
  select * into pl from public.polls where id = p_poll;
  if pl.id is null then perform private.fail('ভোট পাওয়া যায়নি'); end if;
  if not pl.is_open or (pl.ends_on is not null and (now() at time zone 'Asia/Dhaka')::date > pl.ends_on) then
    perform private.fail('এই ভোট বন্ধ হয়ে গেছে');
  end if;
  select * into m from public.members where id = a.member_id;
  if m.id is null or not m.active then perform private.fail('শুধু সক্রিয় সদস্যরা ভোট দিতে পারবেন'); end if;
  if p_choice is null or p_choice < 0 or p_choice >= cardinality(pl.options) then perform private.fail('অপশন সঠিক নয়'); end if;
  insert into public.votes (poll_id, user_id, member_id, choice) values (p_poll, a.user_id, m.id, p_choice);
exception when unique_violation then
  perform private.fail('আপনি আগেই ভোট দিয়েছেন');
end $$;

create or replace function public.record_reminder(p_member text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); t timestamptz := now();
begin
  if not public.is_staff() then perform private.fail('শুধু ক্যাশিয়ার বা অ্যাডমিন'); end if;
  if not exists (select 1 from public.members where id = p_member) then perform private.fail('সদস্য পাওয়া যায়নি'); end if;
  insert into public.reminders (member_id, sent_at) values (p_member, t)
  on conflict (member_id) do update set sent_at = excluded.sent_at;
  return t;
end $$;

-- টাকা পাঠানোর নাম্বার, ধরন ও WhatsApp
create or replace function public.set_pay_info(p_num text, p_type text, p_wa text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); n text; s text := trim(coalesce(p_wa, '')); d text; wa text := '';
begin
  if not public.is_staff() then perform private.fail('শুধু ক্যাশিয়ার বা অ্যাডমিন'); end if;
  if p_type not in ('bk','ng','both') then perform private.fail('নাম্বারের ধরন বাছাই করুন'); end if;
  n := regexp_replace(coalesce(p_num, ''), '\D', '', 'g');
  if n like '880%' then n := substr(n, 3); end if;
  if n !~ '^01[0-9]{9}$' then perform private.fail('সঠিক বিকাশ/নগদ নাম্বার দিন (০১ দিয়ে শুরু, ১১ সংখ্যা)'); end if;
  if s <> '' then
    d := regexp_replace(s, '\D', '', 'g');
    if left(s, 1) = '+' then wa := case when length(d) between 8 and 15 then d end;
    elsif d like '00%' then d := substr(d, 3); wa := case when length(d) between 8 and 15 then d end;
    elsif d like '880%' and length(d) = 13 then wa := d;
    elsif d like '01%' and length(d) = 11 then wa := '88' || d;
    else wa := null;
    end if;
    if wa is null then perform private.fail('WhatsApp নাম্বারে দেশের কোড দিন, যেমন: +966 55 123 4567'); end if;
    wa := '+' || wa;
  end if;
  update public.settings set value = n  where key = 'pay_num';
  update public.settings set value = p_type where key = 'pay_type';
  update public.settings set value = wa where key = 'pay_wa';
end $$;

-- সদস্যদের মোবাইল নাম্বার (রিমাইন্ডারের জন্য): অ্যাডমিন ও ক্যাশিয়ার
create or replace function public.member_mobiles()
returns table (member_id text, name text, mobile text)
language sql stable security definer set search_path = '' as $$
  select m.id, m.name, mp.mobile
    from public.members m left join public.member_private mp on mp.member_id = m.id
   where coalesce(public.my_role() in ('admin','cashier'), false)
$$;

-- ---------- সদস্য ব্যবস্থাপনা: অ্যাডমিন ----------
create or replace function public.member_add(p_name text, p_shares numeric) returns text
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); nm text := trim(coalesce(p_name, '')); nid text;
begin
  if a.role <> 'admin' then perform private.fail('admin_only'); end if;
  if nm = '' then perform private.fail('নাম লিখুন'); end if;
  if coalesce(p_shares, 0) <= 0 then perform private.fail('নাম সংখ্যা সঠিক নয়'); end if;
  if exists (select 1 from public.members where name = nm or nm = any(former_names)) then
    perform private.fail('এই নামে সদস্য আগেই আছে');
  end if;
  nid := private.next_id('M');                                     -- 13_shares.sql
  insert into public.members (id, name, shares) values (nid, nm, p_shares);
  return nid;
end $$;

create or replace function public.member_update(p_id text, p_name text, p_shares numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); m public.members; nm text := trim(coalesce(p_name, ''));
begin
  if a.role <> 'admin' then perform private.fail('admin_only'); end if;
  select * into m from public.members where id = p_id for update;
  if m.id is null then perform private.fail('সদস্য পাওয়া যায়নি'); end if;
  if nm = '' then perform private.fail('নাম লিখুন'); end if;
  if coalesce(p_shares, 0) <= 0 then perform private.fail('নাম সংখ্যা সঠিক নয়'); end if;
  if nm <> m.name and exists (select 1 from public.members where id <> p_id and (name = nm or nm = any(former_names))) then
    perform private.fail('এই নামে সদস্য আগেই আছে');
  end if;
  update public.members
     set name = nm, shares = p_shares,
         former_names = case when nm <> m.name and not (m.name = any(former_names)) then former_names || m.name else former_names end
   where id = p_id;
  if nm <> m.name then update public.profiles set display_name = nm where member_id = p_id; end if;
end $$;

-- নিষ্ক্রিয় করলে হিসাব থাকে, শুধু লগইন বন্ধ হয় (অ্যাডমিনের লগইন বন্ধ হয় না)
create or replace function public.member_set_active(p_id text, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin
  if a.role <> 'admin' then perform private.fail('admin_only'); end if;
  if p_active and exists (select 1 from public.refunds where member_id = p_id) then
    perform private.fail('টাকা ফেরত নেওয়া সদস্য আর সক্রিয় হন না — ফিরতে চাইলে নতুন সদস্য হিসেবে যোগ করুন');
  end if;
  update public.members set active = p_active where id = p_id;
  if not found then perform private.fail('সদস্য পাওয়া যায়নি'); end if;
  update public.profiles set active = p_active where member_id = p_id and role <> 'admin';
end $$;

-- ভূমিকা: cashier / member (অ্যাডমিন অ্যাপ থেকে বদলানো যায় না)
create or replace function public.set_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); u public.profiles;
begin
  if a.role <> 'admin' then perform private.fail('admin_only'); end if;
  if p_role not in ('cashier','member') then perform private.fail('ভূমিকা সঠিক নয়'); end if;
  select * into u from public.profiles where user_id = p_user for update;
  if u.user_id is null then perform private.fail('ব্যবহারকারী পাওয়া যায়নি'); end if;
  if u.role = 'admin' then perform private.fail('অ্যাডমিনের ভূমিকা বদলানো যাবে না'); end if;
  if p_role = 'cashier' then update public.profiles set role = 'member' where role = 'cashier' and user_id <> p_user; end if;
  update public.profiles set role = p_role where user_id = p_user;
end $$;

create or replace function public.user_set_active(p_user uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); u public.profiles;
begin
  if a.role <> 'admin' then perform private.fail('admin_only'); end if;
  select * into u from public.profiles where user_id = p_user;
  if u.user_id is null then perform private.fail('ব্যবহারকারী পাওয়া যায়নি'); end if;
  if u.role = 'admin' and not p_active then perform private.fail('অ্যাডমিনকে বন্ধ করা যাবে না'); end if;
  update public.profiles set active = p_active where user_id = p_user;
end $$;

-- ---------- ভোট সম্পাদনা: দেওয়া ভোট অপশনের সাথে সরে যায় ----------
-- p_map[i] = নতুন অপশন i আগে কোন নম্বরে ছিল (-1 = নতুন অপশন)। না দিলে আগের ক্রম ধরা হয়।
create or replace function public.poll_edit(
  p_id text, p_question text, p_options text[], p_rule int, p_ends_on date, p_description text, p_map int[] default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); pl public.polls; opts text[]; mp int[]; v public.votes; ni int; i int;
begin
  if a.role <> 'admin' then perform private.fail('admin_only'); end if;
  select * into pl from public.polls where id = p_id for update;
  if pl.id is null then perform private.fail('পাওয়া যায়নি'); end if;
  if coalesce(trim(p_question), '') = '' then perform private.fail('প্রশ্ন লিখুন'); end if;
  select coalesce(array_agg(t), '{}') into opts
    from (select trim(x) t from unnest(p_options) with ordinality u(x, o) where trim(x) <> '' order by o limit 8) s;
  if cardinality(opts) < 2 then perform private.fail('কমপক্ষে ২টি অপশন দিন'); end if;
  mp := coalesce(p_map[1:cardinality(opts)], '{}');
  if p_map is null then
    mp := '{}';
    for i in 0 .. cardinality(opts) - 1 loop mp := mp || (case when i < cardinality(pl.options) then i else -1 end); end loop;
  end if;
  while cardinality(mp) < cardinality(opts) loop mp := mp || -1; end loop;
  for v in select * from public.votes where poll_id = p_id for update loop
    ni := array_position(mp, v.choice::int);
    if ni is null then
      delete from public.votes where poll_id = v.poll_id and user_id = v.user_id;
    elsif ni - 1 <> v.choice then
      update public.votes set choice = ni - 1 where poll_id = v.poll_id and user_id = v.user_id;
    end if;
  end loop;
  update public.polls set question = trim(p_question), options = opts,
         rule = case when p_rule = 75 then 75 else 50 end, ends_on = p_ends_on,
         description = left(coalesce(p_description, ''), 300), edited_at = now()
   where id = p_id;
end $$;

-- ---------- নতুন বছর শুরু ----------
create or replace function public.year_close(p_confirm_year int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); y int; c bigint; fp bigint;
begin
  if a.role <> 'admin' then perform private.fail('admin_only'); end if;
  select value::int into y from public.settings where key = 'year' for update;
  if p_confirm_year is distinct from y then perform private.fail('নিশ্চিত করতে সঠিক বছর লিখুন'); end if;
  if exists (select 1 from public.payments where status = 'pending') then
    perform private.fail('আগে সব পেন্ডিং টাকার রিকোয়েস্ট যাচাই করুন');
  end if;
  select coalesce(sum(amount), 0) into c from public.contributions where year = y;
  select coalesce(sum(amount), 0) into fp from public.fines where status = 'paid' and closed_year is null;
  insert into public.summary (key, value) values ('prev', c + fp)
  on conflict (key) do update set value = public.summary.value + excluded.value;
  update public.fines set closed_year = y where status = 'paid' and closed_year is null;
  update public.settings set value = (y + 1)::text where key = 'year';
  return jsonb_build_object('year', y, 'added', c + fp);
end $$;

-- ---------- পুশ ডিভাইস নিবন্ধন (একই ফোনে অন্য কেউ লগইন করলে টোকেন তাঁর হয়ে যায়) ----------
create or replace function public.push_register(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_read() then perform private.fail('login_required'); end if;
  if length(coalesce(p_token, '')) not between 20 and 4096 then perform private.fail('টোকেন সঠিক নয়'); end if;
  delete from public.push_devices where token = p_token;
  insert into public.push_devices (token, user_id) values (p_token, auth.uid());
  -- একজনের সর্বোচ্চ ৫টি ডিভাইস
  delete from public.push_devices where user_id = auth.uid() and token in (
    select token from public.push_devices where user_id = auth.uid() order by created_at desc offset 5);
end $$;

-- অ্যাডমিন: কার কয়টি ডিভাইসে পুশ চালু
create or replace function public.push_stats()
returns table (name text, devices bigint)
language sql stable security definer set search_path = '' as $$
  select p.display_name, count(d.token)
    from public.profiles p left join public.push_devices d on d.user_id = p.user_id
   where coalesce(public.my_role() = 'admin', false)
   group by p.display_name
$$;

-- ---------- কে কোন ফাংশন ডাকতে পারবে ----------
-- Supabase নিজে থেকে সবাইকে (anon সহ) ফাংশন চালানোর অনুমতি দেয়; সেটা বন্ধ করে শুধু লগইন করা ব্যবহারকারীকে
revoke execute on all functions in schema public from public, anon;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function
  public.my_role(), public.my_role_act(), public.my_member_id(), public.can_read(), public.is_admin(),
  public.cash_on(), public.is_staff(),
  public.ping(), public.roster(), public.poll_counts(), public.cast_vote(text, int),
  public.record_reminder(text), public.set_pay_info(text, text, text),
  public.member_mobiles(), public.member_add(text, numeric), public.member_update(text, text, numeric),
  public.member_set_active(text, boolean), public.set_role(uuid, text), public.user_set_active(uuid, boolean),
  public.poll_edit(text, text, text[], int, date, text, int[]),
  public.year_close(int), public.push_register(text), public.push_stats()
to authenticated;
