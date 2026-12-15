-- =====================================================================
-- UIF → Supabase: পুরোনো রশিদের ছবি মোছা (সার্ভার 9.21-এর rcClean)
--
-- প্রতিদিন রাত ৩টার পর (বাংলাদেশ) একবার:
--   • সিদ্ধান্তের (যাচাই/বাতিল) ১২ মাস পরের রশিদের ছবি মোছে। ব্যাংক জমার ছবির সময় = আপলোডের সময়।
--   • সব ছবি মিলে ৫০০ MB-এর বেশি হলে সবচেয়ে পুরোনোগুলো আগে (ব্যাংক জমার ছবি এই সীমায় মোছে না)।
--   • যাচাইয়ের অপেক্ষায় থাকা রিকোয়েস্টের ছবি কখনো মোছে না।
--   • অ্যাডমিন পুরো মুছে দেওয়া রিকোয়েস্ট/ব্যাংক জমার ফাইলও মোছে (আগে Storage-এ পড়ে থাকত)।
-- ছবির ছাপ (SHA-256, dhash) থেকে যায়, তাই একই ছবি আবার দিলে ধরা পড়ে; রিকোয়েস্টে "রশিদ মুছে গেছে" (x) দেখায়।
-- ফাইল মোছে Edge Function "storage-clean" (SQL থেকে Storage-এর ফাইল নিরাপদে মোছা যায় না)।
-- ডাটাবেজ আগে চিহ্ন দেয় ও মোছার তালিকায় রাখে; ফাংশন ফাইল মুছে তালিকা থেকে সরায়; না পারলে প্রতি ঘণ্টায় আবার।
-- রাত ১১টার দৈনিক ব্যাকআপ আগেই ছবিগুলো Google Drive-এ রাখে।
-- =====================================================================

create table if not exists private.storage_trash (
  bucket      text not null,
  path        text not null,
  why         text not null default '',
  at          timestamptz not null default now(),
  tries       int not null default 0,
  last_error  text not null default '',
  primary key (bucket, path)
);

-- ---------- Edge Function জাগানো (পুশের ঠিকানা ও গোপন সংকেতই) ----------
-- push_setup এখন প্রজেক্টের মূল ঠিকানাও রাখে
create or replace function private.push_setup(p_base text) returns text
language plpgsql security definer set search_path = '' as $$
declare b text := rtrim(trim(coalesce(p_base, '')), '/');
begin
  if b !~ '^https://[a-z0-9-]+\.supabase\.co$' then perform private.fail('Project URL দিন, যেমন https://abcd.supabase.co'); end if;
  insert into private.push_cfg (k, v) values ('url', b || '/functions/v1/push'), ('base', b)
  on conflict (k) do update set v = excluded.v;
  return 'ঠিক আছে: ' || b || '/functions/v1/push';
end $$;

create or replace function private.fn_wake(p_fn text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare b text := coalesce((select v from private.push_cfg where k = 'base'),
                           regexp_replace((select v from private.push_cfg where k = 'url'), '/functions/v1/push$', ''));
        s text := (select v from private.push_cfg where k = 'secret');
begin
  if b is null or coalesce(current_setting('uif.woke_' || replace(p_fn, '-', '_'), true), '') = '1' then return false; end if;
  perform set_config('uif.woke_' || replace(p_fn, '-', '_'), '1', true);
  begin
    perform net.http_post(url := b || '/functions/v1/' || p_fn, body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-uif-push', s), timeout_milliseconds := 10000);
  exception when others then return false;
  end;
  return true;
end $$;

-- ---------- কোন ছবি মুছবে ----------
-- ফেরত: মোছার জন্য চিহ্নিত ছবির সংখ্যা
create or replace function private.rc_clean() returns int
language plpgsql security definer set search_path = '' as $$
declare cut timestamptz := private.clock() - interval '365 days'; cap bigint := 500 * 1024 * 1024;
        gone text[] := '{}'; total bigint; r record; stamp text := to_char(private.clock() at time zone 'Asia/Dhaka', 'DD-MM-YYYY HH24:MI');
begin
  create temp table if not exists rc_live (id text, path text, sz bigint, bd boolean, pend boolean, purge boolean, t timestamptz) on commit drop;
  delete from rc_live;
  insert into rc_live
  select rc.payment_id, rc.path, rc.size_bytes, rc.payment_id like 'BD-%', coalesce(p.status = 'pending', false), rc.deleted_note = 'purge',
         case when rc.payment_id like 'BD-%' or p.id is null or p.status = 'pending' then rc.created_at
              else coalesce(p.verified_at, rc.created_at) end
    from public.receipts rc left join public.payments p on p.id = rc.payment_id
   where rc.path is not null;

  -- ১. অ্যাডমিনের পুরো মোছা, আর ১২ মাসের পুরোনো
  select coalesce(array_agg(id), '{}') into gone from rc_live where purge or (not pend and t < cut);
  -- ২. ৫০০ MB-এর বেশি হলে পুরোনো আগে
  select coalesce(sum(sz), 0) into total from rc_live where not (id = any (gone));
  if total > cap then
    for r in select id, sz from rc_live where not (id = any (gone)) and not pend and not bd order by t, id loop
      exit when total <= cap;
      gone := gone || r.id; total := total - r.sz;
    end loop;
  end if;
  if cardinality(gone) = 0 then return 0; end if;

  insert into private.storage_trash (bucket, path, why)
  select 'receipts', path, case when purge then 'purge' when t < cut then 'old' else 'cap' end from rc_live where id = any (gone)
  on conflict do nothing;
  update public.receipts set path = null,
         deleted_note = case when deleted_note = 'purge' then 'purge' else 'মুছে গেছে ' || stamp end
   where payment_id = any (gone);
  update public.payments set receipt = 'x' where id = any (gone) and receipt = '1';
  update public.bank_deposits set receipt = 'x' where id = any (gone) and receipt = '1';
  insert into public.activity_log (who, role, action, details)
  values ('সিস্টেম', 'system', 'rc_clean', cardinality(gone) || 'টি রশিদের ছবি মোছা (১২ মাস / ৫০০ MB)');
  return cardinality(gone);
end $$;

-- আপলোড হয়েছে কিন্তু কোনো রশিদে লাগেনি (সার্ভার রিকোয়েস্ট ফিরিয়ে দিলে): ১ দিন পর মোছার তালিকায়
create or replace function private.rc_orphans() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if to_regclass('storage.objects') is null then return 0; end if;
  execute $q$
    insert into private.storage_trash (bucket, path, why)
    select 'receipts', o.name, 'orphan' from storage.objects o
     where o.bucket_id = 'receipts' and o.created_at < now() - interval '1 day' and o.name not like '%/.emptyFolderPlaceholder'
       and not exists (select 1 from public.receipts r where r.path = o.name)
    on conflict do nothing$q$;
  get diagnostics n = row_count;
  return n;
end $$;

-- প্রতি ঘণ্টায়: রাত ৩টার পর দিনে একবার বাছাই; মোছার তালিকায় কিছু থাকলে Edge Function জাগানো
create or replace function private.rc_hourly() returns text
language plpgsql security definer set search_path = '' as $$
declare bd timestamp := private.clock() at time zone 'Asia/Dhaka'; dk text := 'rc_' || to_char(bd, 'YYYY-MM-DD'); n int := 0; w int;
begin
  if extract(hour from bd) >= 3 and private.js_get(dk) is null then
    perform private.js_set(dk, '1');
    n := private.rc_clean();
    perform private.rc_orphans();
  end if;
  select count(*) into w from private.storage_trash where tries < 10;
  if w = 0 then return case when n = 0 then 'কিছু নেই' else n || 'টি' end; end if;
  return n || 'টি নতুন · ' || w || 'টি ফাইল মোছার অপেক্ষায় · জাগানো ' || case when private.fn_wake('storage-clean') then 'হয়েছে' else 'যায়নি' end;
end $$;

-- ---------- অ্যাডমিনের পুরো মোছা: ফাইলও মোছার তালিকায় ----------
create or replace function public.bank_deposit_purge(p_id text) returns text
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); r public.bank_deposits; pth text;
begin
  perform private.need_admin(a);
  r := private.bd_get(p_id);
  if r.voided_at is null then perform private.fail('শুধু বাতিল করা জমা মোছা যায় — আগে বাতিল করুন'); end if;
  delete from public.receipts where payment_id = p_id returning path into pth;
  if pth is not null then
    insert into private.storage_trash (bucket, path, why) values ('receipts', pth, 'purge') on conflict do nothing;
    perform private.fn_wake('storage-clean');
  end if;
  delete from public.bank_deposits where id = p_id;
  return pth;
end $$;

-- ---------- Edge Function-এর ফাংশন (service_role) ----------
create or replace function public.srv_trash_list(p_limit int default 200) returns jsonb
language sql security definer set search_path = '' as $$
  with x as (
    select bucket, path from private.storage_trash where tries < 10 order by at, path
     limit greatest(1, least(coalesce(p_limit, 200), 1000)) for update skip locked),
  u as (
    update private.storage_trash t set tries = t.tries + 1 from x
     where t.bucket = x.bucket and t.path = x.path returning t.bucket, t.path)
  select coalesce(jsonb_agg(jsonb_build_object('bucket', bucket, 'path', path) order by bucket, path), '[]') from u
$$;

-- p_done: মোছা হয়েছে (বা আগেই ছিল না); p_failed + p_err: পরে আবার
create or replace function public.srv_trash_done(p_done jsonb, p_failed jsonb default '[]', p_err text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.storage_trash t using jsonb_array_elements(coalesce(p_done, '[]')) d
   where t.bucket = d->>'bucket' and t.path = d->>'path';
  update private.storage_trash t set last_error = left(coalesce(nullif(p_err, ''), 'অজানা'), 300)
    from jsonb_array_elements(coalesce(p_failed, '[]')) d where t.bucket = d->>'bucket' and t.path = d->>'path';
end $$;

-- ---------- অ্যাডমিন: ছবির জায়গা ----------
create or replace function public.storage_status() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin
  perform private.need_admin(a);
  return jsonb_build_object(
    'receipts', (select count(*) from public.receipts where path is not null),
    'mb', round((select coalesce(sum(size_bytes), 0) from public.receipts where path is not null) / 1048576.0, 1),
    'cap_mb', 500,
    'deleted', (select count(*) from public.receipts where path is null),
    'waiting', (select count(*) from private.storage_trash where tries < 10),
    'stuck', (select count(*) from private.storage_trash where tries >= 10),
    'last_error', (select last_error from private.storage_trash where last_error <> '' order by at desc limit 1));
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.srv_trash_list(int), public.srv_trash_done(jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.srv_trash_list(int), public.srv_trash_done(jsonb, jsonb, text) to service_role;
revoke execute on function public.storage_status() from public, anon;
grant execute on function public.storage_status() to authenticated;
revoke execute on function public.bank_deposit_purge(text) from public, anon;
grant execute on function public.bank_deposit_purge(text) to authenticated;
