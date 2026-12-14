-- =====================================================================
-- UIF → Supabase: স্বয়ংক্রিয় ব্যাকআপ (সার্ভার 9.21-এর মতো, গন্তব্য আপনার Google Drive)
--
-- কীভাবে চলে:
--   আপনার Google অ্যাকাউন্টের ছোট একটি Apps Script (backup/UIFBackup.gs) প্রতিদিন রাত ১১টায় (বাংলাদেশ)
--   Edge Function "backup"-কে ডাকে → সব ডাটা একটি JSON-এ পায় + নতুন রশিদ/সদস্যের ছবি → Drive-এর
--   "UIF Backup/Supabase" ফোল্ডারে রাখে, যাচাই করে, ফল এখানে জানায়।
--   ২৬ ঘণ্টায় একটিও সফল ব্যাকআপ না এলে (Apps Script থেমে গেলেও) প্রতি ঘণ্টার কাজ অ্যাডমিনকে জানায়।
-- চাবি: SQL Editor-এ  select private.backup_key_new();  → যা আসে তা Apps Script-এর Script Properties-এ
--   BACKUP_KEY নামে রাখুন। এখানে শুধু চাবির হ্যাশ থাকে; চাবি হারালে আবার নতুন বানান (পুরোনোটা বাতিল হয়)।
-- যা ব্যাকআপে যায় না: লগইনের সেশন, 2FA-এর গোপন চাবি, ফোনের পুশ টোকেন, লগইনের চেষ্টা, সার্ভারের লগ।
-- লগইনের পাসওয়ার্ডের হ্যাশ যায় শুধু JSON-এ (ফেরত আনলে সবাই আগের পাসওয়ার্ডে ঢুকতে পারেন); পড়ার Sheet-এ নয়।
-- =====================================================================

create table if not exists private.backup_cfg (k text primary key, v text not null, at timestamptz not null default now());

-- নতুন চাবি: একবারই দেখানো হয়
create or replace function private.backup_key_new() returns text
language plpgsql security definer set search_path = '' as $$
declare nk text := encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text || clock_timestamp()::text, 'UTF8')), 'hex');
begin
  insert into private.backup_cfg (k, v) values ('key_hash', encode(sha256(convert_to(nk, 'UTF8')), 'hex'))
  on conflict (k) do update set v = excluded.v, at = now();
  return nk;
end $$;

-- কোন টেবিল, কোন ক্রমে (ফেরত আনার সময় এই ক্রমেই ঢোকে: আগে যাদের ওপর অন্যরা নির্ভর করে)
create or replace function private.backup_tables() returns table (name text, secret boolean)
language sql stable security definer set search_path = '' as $$
  select x.name, x.secret from (
    select 'auth.users' name, true secret, 0 grp, 0::oid o
    union all select 'auth.identities', true, 1, 0::oid where to_regclass('auth.identities') is not null
    union all
    select c.oid::regclass::text, n.nspname = 'private', 2, c.oid
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where c.relkind = 'r' and ((n.nspname = 'public' and c.relname <> 'push_devices')
        or (n.nspname = 'private' and c.relname in ('legacy_passwords', 'job_state')))
  ) x order by x.grp, x.o
$$;

-- পুরো ডাটা এক ছবিতে (একটি কোয়েরি = একই মুহূর্তের অবস্থা)
create or replace function public.srv_backup_dump() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t record; r jsonb; data jsonb := '{}'; cnt jsonb := '{}'; ord jsonb := '[]'; sec jsonb := '[]';
begin
  for t in select * from private.backup_tables() loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from %s x', t.name) into r;
    data := data || jsonb_build_object(t.name, r);
    cnt := cnt || jsonb_build_object(t.name, jsonb_array_length(r));
    ord := ord || to_jsonb(t.name);
    if t.secret then sec := sec || to_jsonb(t.name); end if;
  end loop;
  return jsonb_build_object('app', 'UIF', 'format', 1, 'made', now(), 'order', ord, 'secret', sec, 'counts', cnt, 'tables', data);
end $$;

-- ছবির তালিকা (রশিদ ও সদস্যের ছবি); Storage চালু না থাকলে খালি
create or replace function public.srv_backup_files() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if to_regclass('storage.objects') is null then return '[]'; end if;
  execute $q$select coalesce(jsonb_agg(jsonb_build_object('bucket', bucket_id, 'path', name,
      'size', coalesce((metadata->>'size')::bigint, 0), 'updated', updated_at) order by created_at), '[]')
      from storage.objects where bucket_id in ('receipts', 'photos') and name not like '%/.emptyFolderPlaceholder'$q$ into r;
  return r;
end $$;

create or replace function public.srv_backup_key_hash() returns text
language sql stable security definer set search_path = '' as $$ select v from private.backup_cfg where k = 'key_hash' $$;

-- Apps Script-এর ফল: সফল হলে সময় ও তথ্য; ব্যর্থ হলে প্রথমবারেই অ্যাডমিনকে খবর
create or replace function public.srv_backup_report(p_ok boolean, p_info jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare i jsonb := coalesce(p_info, '{}'); e text := left(coalesce(i->>'err', ''), 300);
begin
  if p_ok then
    perform private.js_set('backup_ok', ((i - 'err') || jsonb_build_object('at', now()))::text);
    if e <> '' then perform private.js_set('backup_warn', jsonb_build_object('at', now(), 'err', e)::text);
    else delete from private.job_state where k = 'backup_warn'; end if;
    delete from private.job_state where k = 'backup_alert';
  else
    perform private.js_set('backup_err', jsonb_build_object('at', now(), 'err', e)::text);
    if coalesce((i->>'try')::int, 1) = 1 then
      perform private.notify(private.admin_users(), '⚠️ ব্যাকআপ ব্যর্থ', coalesce(nullif(e, ''), 'কারণ জানা যায়নি'), 'admin:sys', 'sys', null, 'backup');
    end if;
  end if;
  insert into private.job_log (job, ok, info) values ('backup', p_ok, left(coalesce(nullif(e, ''), i::text), 300));
end $$;

-- প্রতি ঘণ্টা: চাবি বানানোর পর ২৬ ঘণ্টায় সফল ব্যাকআপ না এলে অ্যাডমিনকে (দিনে একবার)
create or replace function private.backup_watch() returns text
language plpgsql security definer set search_path = '' as $$
declare since timestamptz := (select at from private.backup_cfg where k = 'key_hash');
        last timestamptz := (private.js_get('backup_ok')::jsonb->>'at')::timestamptz;
        alerted timestamptz := (private.js_get('backup_alert')::jsonb->>'at')::timestamptz;
begin
  if since is null then return 'চালু হয়নি'; end if;
  if greatest(since, coalesce(last, since)) > now() - interval '26 hours' then return 'ঠিক আছে'; end if;
  if alerted > now() - interval '24 hours' then return 'আগেই জানানো'; end if;
  perform private.notify(private.admin_users(), '⚠️ ব্যাকআপ হচ্ছে না',
    case when last is null then 'এখনো একটিও ব্যাকআপ আসেনি' else 'শেষ ব্যাকআপ ' || to_char(last at time zone 'Asia/Dhaka', 'DD-MM-YYYY HH24:MI') end
    || ' — Google Apps Script (UIF Backup) চালু আছে কি না দেখুন', 'admin:sys', 'sys', null, 'backup');
  perform private.js_set('backup_alert', jsonb_build_object('at', now())::text);
  return 'জানানো হয়েছে';
end $$;

-- অ্যাডমিন: ব্যাকআপের অবস্থা
create or replace function public.backup_status() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin
  perform private.need_admin(a);
  return jsonb_build_object(
    'on', exists (select 1 from private.backup_cfg where k = 'key_hash'),
    'last', private.js_get('backup_ok')::jsonb,
    'warn', private.js_get('backup_warn')::jsonb,
    'error', private.js_get('backup_err')::jsonb);
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.srv_backup_dump(), public.srv_backup_files(), public.srv_backup_key_hash(),
  public.srv_backup_report(boolean, jsonb) from public, anon, authenticated;
grant execute on function public.srv_backup_dump(), public.srv_backup_files(), public.srv_backup_key_hash(),
  public.srv_backup_report(boolean, jsonb) to service_role;
revoke execute on function public.backup_status() from public, anon;
grant execute on function public.backup_status() to authenticated;
