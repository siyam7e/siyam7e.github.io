-- =====================================================================
-- UIF → Supabase: ফোনে পুশ নোটিফিকেশন ও নোটিফিকেশন সেন্টার (সার্ভার 9.21 থেকে)
--
-- কীভাবে চলে:
--   ১. যেকোনো কাজ notifications টেবিলে বার্তা লেখে (private.notify)।
--   ২. ট্রিগার বার্তাটা পুশের সারিতে (push_queue) রাখে, আর লেনদেন শেষে একবার Edge Function "push"-কে
--      জাগায় (pg_net)। জাগানোর অনুরোধে একটা গোপন সংকেত যায়, যা শুধু ডাটাবেজ আর Edge Function জানে।
--   ৩. Edge Function সারি থেকে বার্তা নেয় (srv_push_batch), Firebase দিয়ে ফোনে পাঠায়, ফল জানায় (srv_push_done)।
--   ৪. না গেলে পরে আবার চেষ্টা (সর্বোচ্চ ৫ বার); প্রতি ঘণ্টার কাজও আটকে থাকা বার্তা আবার পাঠায়।
-- কে পান: বার্তার প্রাপকদের মধ্যে যাঁদের অ্যাকাউন্ট চালু ও স্থগিত নয়, আর যিনি ওই ধরনের পুশ বন্ধ করেননি
-- (অ্যাডমিন কোনো ধরন "লক" করলে সবাই পান)। জমা/বিজ্ঞপ্তি/ভোট/নিয়ম/বকেয়া/বার্তা/রিকোয়েস্ট — এই ৭ ধরন
-- বন্ধ করা যায়; বাকিগুলো (সিস্টেম, গিরবি, লক্ষ্য) সবসময় যায়।
-- Firebase-এর service account কখনো ডাটাবেজে নয়: শুধু Edge Function-এর secret-এ (FCM_SERVICE_ACCOUNT)।
-- =====================================================================

-- ---------- সেটিং: Edge Function-এর ঠিকানা ও জাগানোর গোপন সংকেত ----------
create table if not exists private.push_cfg (k text primary key, v text not null);
insert into private.push_cfg (k, v)
values ('secret', encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text || clock_timestamp()::text, 'UTF8')), 'hex'))
on conflict (k) do nothing;

-- একবার চালাতে হয় (SQL Editor-এ): select private.push_setup('https://<project-ref>.supabase.co');
create or replace function private.push_setup(p_base text) returns text
language plpgsql security definer set search_path = '' as $$
declare b text := rtrim(trim(coalesce(p_base, '')), '/');
begin
  if b !~ '^https://[a-z0-9-]+\.supabase\.co$' then perform private.fail('Project URL দিন, যেমন https://abcd.supabase.co'); end if;
  insert into private.push_cfg (k, v) values ('url', b || '/functions/v1/push') on conflict (k) do update set v = excluded.v;
  return 'ঠিক আছে: ' || b || '/functions/v1/push';
end $$;

-- ---------- পুশের সারি ----------
create table if not exists private.push_queue (
  notification_id bigint primary key references public.notifications(id) on delete cascade,
  at          timestamptz not null default now(),
  tries       int not null default 0,
  claimed_at  timestamptz,
  sent_at     timestamptz,
  devices     int not null default 0,
  info        text not null default ''
);
create index if not exists push_queue_open on private.push_queue (notification_id) where sent_at is null;

-- Edge Function জাগানো: এক লেনদেনে একবারই (অনুরোধ যায় লেনদেন শেষ হওয়ার পর)
create or replace function private.push_wake() returns boolean
language plpgsql security definer set search_path = '' as $$
declare u text := (select v from private.push_cfg where k = 'url'); s text := (select v from private.push_cfg where k = 'secret');
begin
  if u is null or coalesce(current_setting('uif.push_woke', true), '') = '1' then return false; end if;
  perform set_config('uif.push_woke', '1', true);
  begin
    perform net.http_post(url := u, body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-uif-push', s), timeout_milliseconds := 10000);
  exception when others then
    return false;   -- জাগানো না গেলেও আসল কাজ থামে না; ঘণ্টার কাজ পরে পাঠাবে
  end;
  return true;
end $$;

create or replace function private.nf_queue() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.push_queue (notification_id) values (new.id) on conflict do nothing;
  perform private.push_wake();
  return null;
end $$;
drop trigger if exists nf_push on public.notifications;
create trigger nf_push after insert on public.notifications for each row execute function private.nf_queue();

-- ঘণ্টার কাজ: ২ মিনিটের বেশি আটকে থাকা বার্তা থাকলে আবার জাগানো
create or replace function private.push_retry() returns text
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  select count(*) into n from private.push_queue where sent_at is null and tries < 5 and at < now() - interval '2 minutes';
  if n = 0 then return 'বাকি নেই'; end if;
  return n || 'টি বাকি · জাগানো ' || case when private.push_wake() then 'হয়েছে' else 'যায়নি' end;
end $$;

-- ---------- Edge Function-এর ফাংশন (service_role) ----------
create or replace function public.srv_push_secret() returns text
language sql stable security definer set search_path = '' as $$ select v from private.push_cfg where k = 'secret' $$;

-- পাঠানোর মতো বার্তা ও তাদের ফোনের টোকেন (নেওয়া বার্তা ২ মিনিট অন্য কেউ নেয় না)
create or replace function public.srv_push_batch(p_limit int default 50) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; n public.notifications; lk jsonb; keyed boolean; toks jsonb; out jsonb := '[]';
begin
  if coalesce(private.setting('fcm_cfg'), '') = '' then
    update private.push_queue set sent_at = now(), info = 'পুশ বন্ধ' where sent_at is null;
    return '[]';
  end if;
  lk := coalesce(nullif(private.setting('nf_lock'), ''), '{}')::jsonb;
  for q in select notification_id from private.push_queue
            where sent_at is null and tries < 5 and (claimed_at is null or claimed_at < now() - interval '2 minutes')
            order by notification_id limit greatest(1, least(coalesce(p_limit, 50), 200)) for update skip locked loop
    select * into n from public.notifications where id = q.notification_id;
    keyed := n.kind in ('pay', 'not', 'vote', 'rule', 'due', 'msg', 'req');
    select coalesce(jsonb_agg(d.token order by d.created_at), '[]') into toks
      from public.push_devices d join public.profiles p on p.user_id = d.user_id
     where d.user_id = any (n.recipients) and p.active and (p.suspended_until is null or p.suspended_until <= private.clock())
       and (not keyed or coalesce(lk->>n.kind, '') in ('1', 'true')
            or coalesce((select pp.prefs->>n.kind from public.push_prefs pp where pp.user_id = d.user_id), '1') <> '0');
    if jsonb_array_length(toks) = 0 then
      update private.push_queue set sent_at = now(), tries = tries + 1, info = 'কোনো ডিভাইস নেই' where notification_id = n.id;
      continue;
    end if;
    update private.push_queue set claimed_at = now(), tries = tries + 1 where notification_id = n.id;
    out := out || jsonb_build_object('nid', n.id, 'title', n.title, 'body', n.body, 'page', coalesce(nullif(n.page, ''), 'home'),
      'tag', coalesce(nullif(n.grp, ''), n.kind || '-' || n.id), 'tokens', toks);
  end loop;
  return out;
end $$;

-- ফল: [{nid, sent, bad: [টোকেন], err}] — একটিও না গেলে ও ভুল থাকলে পরে আবার চেষ্টা; বাতিল টোকেন মোছা
create or replace function public.srv_push_done(p_results jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare r jsonb; s int; e text;
begin
  for r in select * from jsonb_array_elements(coalesce(p_results, '[]')) loop
    s := coalesce((r->>'sent')::int, 0); e := left(coalesce(r->>'err', ''), 300);
    if s = 0 and e <> '' then
      update private.push_queue set claimed_at = null, info = e where notification_id = (r->>'nid')::bigint;
    else
      update private.push_queue set sent_at = now(), devices = s, info = e where notification_id = (r->>'nid')::bigint;
    end if;
    delete from public.push_devices where token in (select jsonb_array_elements_text(coalesce(r->'bad', '[]')));
  end loop;
end $$;

-- পরীক্ষার পুশ: টোকেনটা ডাকা ব্যক্তির নিজের কি না
create or replace function public.srv_push_token_owner(p_token text) returns uuid
language sql stable security definer set search_path = '' as $$ select user_id from public.push_devices where token = p_token $$;

-- ---------- সদস্য: নিজের ফোন ও পছন্দ ----------
-- একই ফোনে অন্য কেউ লগইন করলে টোকেন তাঁর হয়ে যায়; একজনের সর্বোচ্চ ৫টি ডিভাইস
create or replace function public.push_register(p_token text, p_dev text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_read() then perform private.fail('login_required'); end if;
  if length(coalesce(p_token, '')) not between 20 and 4096 or p_token !~ '^[A-Za-z0-9_:.\-]+$' then perform private.fail('টোকেন সঠিক নয়'); end if;
  delete from public.push_devices where token = p_token;
  insert into public.push_devices (token, user_id, device)
  values (p_token, auth.uid(), left(regexp_replace(coalesce(p_dev, ''), '^[=+@\-]+', ''), 60));
  delete from public.push_devices where user_id = auth.uid() and token in (
    select token from public.push_devices where user_id = auth.uid() order by created_at desc offset 5);
end $$;

-- লগআউটের সময় (নিজের টোকেন হলে)
create or replace function public.push_unregister(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_devices where token = p_token and user_id = auth.uid()
$$;

-- কোন ধরন বন্ধ: {"due": 0, ...} — শুধু জানা ৭টি ধরন, শুধু ০ রাখা হয়
create or replace function public.push_prefs_set(p_prefs jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare o jsonb := '{}'; k text;
begin
  if not public.can_read() then perform private.fail('login_required'); end if;
  foreach k in array array['pay', 'not', 'vote', 'rule', 'due', 'msg', 'req'] loop
    if coalesce(p_prefs->>k, '') in ('0', 'false') then o := o || jsonb_build_object(k, 0); end if;
  end loop;
  insert into public.push_prefs (user_id, prefs) values (auth.uid(), o) on conflict (user_id) do update set prefs = excluded.prefs;
end $$;

-- ---------- সদস্য: নোটিফিকেশন সেন্টার ----------
create or replace function public.nf_list(p_limit int default 80)
returns table (id bigint, at timestamptz, title text, body text, page text, kind text, is_read boolean)
language sql stable security definer set search_path = '' as $$
  select n.id, n.at, n.title, n.body, n.page, n.kind, s.read_at is not null
    from public.notifications n
    left join public.notification_state s on s.notification_id = n.id and s.user_id = auth.uid()
   where public.can_read() and auth.uid() = any (n.recipients) and not coalesce(s.hidden, false)
   order by n.id desc limit greatest(1, least(coalesce(p_limit, 80), 200))
$$;

create or replace function public.nf_unread() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.notifications n
   where public.can_read() and auth.uid() = any (n.recipients) and n.at > now() - interval '90 days'
     and not exists (select 1 from public.notification_state s where s.notification_id = n.id and s.user_id = auth.uid()
                     and (s.read_at is not null or s.hidden))
$$;

-- পড়া হয়েছে: p_ids = null হলে সব
create or replace function public.nf_read(p_ids bigint[] default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_read() then perform private.fail('login_required'); end if;
  insert into public.notification_state (user_id, notification_id, read_at)
  select auth.uid(), n.id, now() from public.notifications n
   where auth.uid() = any (n.recipients) and (p_ids is null or n.id = any (p_ids))
  on conflict (user_id, notification_id) do update set read_at = coalesce(public.notification_state.read_at, now());
end $$;

-- শুধু নিজের তালিকা থেকে সরানো
create or replace function public.nf_hide(p_ids bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_read() then perform private.fail('login_required'); end if;
  insert into public.notification_state (user_id, notification_id, read_at, hidden)
  select auth.uid(), n.id, now(), true from public.notifications n where auth.uid() = any (n.recipients) and n.id = any (p_ids)
  on conflict (user_id, notification_id) do update set hidden = true;
end $$;

-- ---------- অ্যাডমিন ----------
-- নিজের লেখা বার্তা: p_to = সদস্য আইডির তালিকা, null = সবাই (যিনি পাঠান তিনিও পান)
create or replace function public.push_send(p_title text, p_body text, p_to text[] default null) returns int
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); ti text := left(trim(coalesce(p_title, '')), 80); bo text := left(trim(coalesce(p_body, '')), 500);
        r uuid[];
begin
  perform private.need_admin(a);
  if ti = '' or bo = '' then perform private.fail('শিরোনাম ও বার্তা লিখুন'); end if;
  r := case when p_to is null or cardinality(p_to) = 0 then private.all_users() else private.users_of(p_to) end;
  if cardinality(r) = 0 then perform private.fail('কাউকে পাওয়া যায়নি'); end if;
  perform private.notify(r, '📢 ' || ti, bo, 'home', 'msg');
  insert into public.activity_log (user_id, who, role, action, details)
  values (a.user_id, a.display_name, a.role, 'push_send', ti || ' → ' || cardinality(r) || ' জন');
  return cardinality(r);
end $$;

create or replace function public.nf_sent()
returns table (id bigint, at timestamptz, title text, body text, people int, devices int)
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin
  perform private.need_admin(a);
  return query select n.id, n.at, n.title, n.body, cardinality(n.recipients), coalesce(q.devices, 0)
    from public.notifications n left join private.push_queue q on q.notification_id = n.id
   where n.kind = 'msg' order by n.id desc limit 30;
end $$;

-- শুধু নোটিফিকেশন সেন্টারের লেখা বদলায় — ফোনে আবার যায় না
create or replace function public.nf_edit(p_id bigint, p_title text, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); ti text := left(trim(coalesce(p_title, '')), 80); bo text := left(trim(coalesce(p_body, '')), 500);
begin
  perform private.need_admin(a);
  if ti = '' or bo = '' then perform private.fail('শিরোনাম ও বার্তা লিখুন'); end if;
  update public.notifications set title = '📢 ' || ti, body = bo where id = p_id and kind = 'msg';
  if not found then perform private.fail('নোটিফিকেশনটি পাওয়া যায়নি'); end if;
end $$;

-- সবার সেন্টার থেকে মোছা (ফোনে পৌঁছানোটা ফেরানো যায় না)
create or replace function public.nf_del(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin
  perform private.need_admin(a);
  delete from public.notifications where id = p_id;
  if not found then perform private.fail('নোটিফিকেশনটি পাওয়া যায়নি'); end if;
end $$;

-- লক করা ধরন সদস্যের পছন্দ উপেক্ষা করে সবাই পান; খুলে দিলে সদস্যের আগের পছন্দ ফেরে
create or replace function public.nf_lock_set(p_kinds text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); o jsonb := '{}'; k text;
begin
  perform private.need_admin(a);
  foreach k in array array['pay', 'not', 'vote', 'rule', 'due', 'msg', 'req'] loop
    if k = any (coalesce(p_kinds, '{}')) then o := o || jsonb_build_object(k, 1); end if;
  end loop;
  update public.settings set value = o::text where key = 'nf_lock';
end $$;

-- Firebase-এর পাবলিক সেটিং (অ্যাপকে জানতে হয়)। service account এখানে নয়।
create or replace function public.push_cfg_set(p_cfg jsonb, p_vapid text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); c jsonb := '{}'; k text; v text := regexp_replace(coalesce(p_vapid, ''), '\s', '', 'g');
begin
  perform private.need_admin(a);
  foreach k in array array['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'] loop
    if coalesce(trim(p_cfg->>k), '') <> '' then c := c || jsonb_build_object(k, left(trim(p_cfg->>k), 200)); end if;
  end loop;
  if not (c ? 'apiKey' and c ? 'projectId' and c ? 'messagingSenderId' and c ? 'appId') then
    perform private.fail('Firebase config অসম্পূর্ণ (apiKey, projectId, senderId, appId)');
  end if;
  if v !~ '^[A-Za-z0-9_-]{60,120}$' then perform private.fail('Web Push key (VAPID) সঠিক নয়'); end if;
  update public.settings set value = c::text where key = 'fcm_cfg';
  update public.settings set value = v where key = 'fcm_vapid';
  insert into public.activity_log (user_id, who, role, action, details)
  values (a.user_id, a.display_name, a.role, 'push_cfg', 'Firebase প্রজেক্ট ' || (c->>'projectId'));
end $$;

create or replace function public.push_off() returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin
  perform private.need_admin(a);
  update public.settings set value = '' where key in ('fcm_cfg', 'fcm_vapid');
  insert into public.activity_log (user_id, who, role, action, details) values (a.user_id, a.display_name, a.role, 'push_off', 'পুশ বন্ধ');
end $$;

-- কার কয়টি ডিভাইসে পুশ চালু
create or replace function public.push_stats()
returns table (name text, devices bigint)
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin
  perform private.need_admin(a);
  return query select p.display_name, count(d.token)
    from public.profiles p left join public.push_devices d on d.user_id = p.user_id
   where p.active group by p.display_name order by 1;
end $$;

-- পুশ ঠিকমতো যাচ্ছে কি না
create or replace function public.push_health() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin
  perform private.need_admin(a);
  return jsonb_build_object(
    'on', coalesce(private.setting('fcm_cfg'), '') <> '',
    'linked', exists (select 1 from private.push_cfg where k = 'url'),
    'waiting', (select count(*) from private.push_queue where sent_at is null and tries < 5),
    'failed', (select count(*) from private.push_queue where sent_at is null and tries >= 5),
    'sent_24h', (select count(*) from private.push_queue where sent_at > now() - interval '24 hours' and devices > 0),
    'last_error', (select info from private.push_queue where info <> '' and info not in ('কোনো ডিভাইস নেই', 'পুশ বন্ধ') order by at desc limit 1));
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.srv_push_secret(), public.srv_push_batch(int), public.srv_push_done(jsonb),
  public.srv_push_token_owner(text) from public, anon, authenticated;
grant execute on function public.srv_push_secret(), public.srv_push_batch(int), public.srv_push_done(jsonb),
  public.srv_push_token_owner(text) to service_role;
revoke execute on function public.push_register(text, text), public.push_unregister(text), public.push_prefs_set(jsonb),
  public.nf_list(int), public.nf_unread(), public.nf_read(bigint[]), public.nf_hide(bigint[]), public.push_send(text, text, text[]),
  public.nf_sent(), public.nf_edit(bigint, text, text), public.nf_del(bigint), public.nf_lock_set(text[]),
  public.push_cfg_set(jsonb, text), public.push_off(), public.push_stats(), public.push_health() from public, anon;
grant execute on function public.push_register(text, text), public.push_unregister(text), public.push_prefs_set(jsonb),
  public.nf_list(int), public.nf_unread(), public.nf_read(bigint[]), public.nf_hide(bigint[]), public.push_send(text, text, text[]),
  public.nf_sent(), public.nf_edit(bigint, text, text), public.nf_del(bigint), public.nf_lock_set(text[]),
  public.push_cfg_set(jsonb, text), public.push_off(), public.push_stats(), public.push_health() to authenticated;
