-- 22: অ্যাপের পুরনো অনুরোধ {action, …} → Supabase-এর ফাংশন। উত্তর পুরনো সার্ভারের (9.21) মতো:
--   সফল: {ok: true, …, _dv: [আগে, পরে]} (+ withData হলে _d = নতুন পুরো তথ্য)
--   ভুল: {ok: false, error: "বাংলা বার্তা"}; লগইন নেই/বের করে দেওয়া: {ok: false, auth: false, kicked, kick, error}
-- লগইন, পাসওয়ার্ড, 2FA, ব্যবহারকারী তৈরি/নাম/পাসওয়ার্ড, ছবি ও রশিদের ফাইল এখানে নয়: অ্যাপ Supabase Auth, Storage ও Edge Function দিয়ে করে।
-- টাকার সব নিয়ম আগের ফাংশনগুলোতেই (03…20); এখানে শুধু নাম → আইডি, সারি নম্বর → আইডি আর উত্তরের আকার।

-- ---------- কে ডাকছেন ----------
-- টোকেনের সেশন এখনো আছে কি না (অ্যাডমিন ডিভাইস বের করলে সেশন মোছে, কিন্তু টোকেন মেয়াদ পর্যন্ত বৈধ থাকে)
create or replace function private.sess_ok() returns boolean language sql stable security definer set search_path = '' as $$
  select case when coalesce(auth.jwt()->>'session_id', '') = '' then true
              else exists (select 1 from auth.sessions s where s.id = (auth.jwt()->>'session_id')::uuid) end $$;

-- পড়ার জন্য: সক্রিয়, স্থগিত নয়, রক্ষণাবেক্ষণে আটকানো নয় (অস্থায়ী পাসওয়ার্ড বা অ্যাডমিনের 2FA বাকি থাকলেও পড়া যায়)
create or replace function private.reader() returns public.profiles language plpgsql stable security definer set search_path = '' as $$
declare p public.profiles; b text;
begin
  if not private.sess_ok() then perform private.fail('login_required'); end if;
  select * into p from public.profiles where user_id = auth.uid();
  b := private.access_block(p, private.aal());
  if b is not null then perform private.fail(b); end if;
  return p;
end $$;

-- ---------- নাম/সারি → আইডি ----------
create or replace function private.mid(p_name text) returns text language plpgsql stable security definer set search_path = '' as $$
declare n text := trim(coalesce(p_name, '')); r text;
begin
  select id into r from public.members where name = n order by id like 'M-%' desc, id limit 1;
  if r is null then select id into r from public.members where n = any (former_names) order by id like 'M-%' desc, id limit 1; end if;
  if r is null then perform private.fail('সদস্য পাওয়া যায়নি'); end if;
  return r;
end $$;

create or replace function private.uid_of(p_username text) returns uuid language plpgsql stable security definer set search_path = '' as $$
declare r uuid;
begin
  select user_id into r from public.profiles where username = lower(trim(coalesce(p_username, '')));
  if r is null then perform private.fail('ব্যবহারকারী পাওয়া যায়নি'); end if;
  return r;
end $$;

-- অ্যাপ যে ক্রমে সারি পায় (21-এর *_rows), সেই ক্রমে row-2 নম্বর সারি; key না মিললে থামে (মাঝে কেউ বদলেছেন)
create or replace function private.pick(p_kind text, p_row int, p_key text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare i int := coalesce(p_row, 0) - 2; rid text; k text;
begin
  if i < 0 then perform private.fail('সারি পাওয়া যায়নি'); end if;
  case p_kind
    when 'fine'   then select f.id, private.member_name(f.member_id) into rid, k from private.fines_rows(private.cur_year()) f offset i limit 1;
    when 'arr'    then select x.id, private.member_name(x.member_id) into rid, k from private.arr_rows() x offset i limit 1;
    when 'inv'    then select x.id, x.sector into rid, k from private.inv_rows() x offset i limit 1;
    when 'notice' then select x.id::text, x.title into rid, k from private.notice_rows() x offset i limit 1;
    when 'rule'   then select x.id::text, x.title into rid, k from private.rule_rows() x offset i limit 1;
    when 'image'  then select x.id::text, x.url into rid, k from private.image_rows() x offset i limit 1;
    when 'member' then select m.id, m.name into rid, k from public.members m where m.id like 'M-%' order by m.id offset i limit 1;
    else perform private.fail('সারি পাওয়া যায়নি');
  end case;
  if rid is null then perform private.fail('সারি পাওয়া যায়নি'); end if;
  if p_key is not null and trim(coalesce(k, '')) <> trim(p_key) then
    perform private.fail('ডেটা বদলে গেছে, রিফ্রেশ করে আবার চেষ্টা করুন');
  end if;
  return rid;
end $$;

-- সদস্যের জরিমানা, অ্যাপের দেখানো মাসের লেখা দিয়ে ("ফেব্রু", "মার্চ ২০২৫", "পুরোনো"); বাকি থাকাটা আগে
create or replace function private.fine_of(p_member text, p_label text) returns text language sql stable security definer set search_path = '' as $$
  select f.id from private.fines_rows(private.cur_year()) f
   where f.member_id = p_member and private.fine_label(f) = trim(coalesce(p_label, ''))
   order by (f.status = 'due') desc, f.created_at limit 1 $$;

-- ছোট রূপান্তর
create or replace function private.jb(p jsonb, k text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p->>k, '') in ('true', '1', 'on', 'yes') $$;
create or replace function private.ji(p jsonb, k text) returns int language sql immutable set search_path = '' as $$
  select case when coalesce(p->>k, '') ~ '^-?\d+(\.\d+)?$' then round((p->>k)::numeric)::int end $$;
create or replace function private.jn(p jsonb, k text) returns numeric language sql immutable set search_path = '' as $$
  select case when coalesce(p->>k, '') ~ '^-?\d+(\.\d+)?$' then (p->>k)::numeric end $$;
create or replace function private.jt(p jsonb, k text) returns text language sql immutable set search_path = '' as $$
  select coalesce(p->>k, '') $$;
create or replace function private.jarr(p jsonb, k text) returns text[] language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p->k) = 'array' then array(select jsonb_array_elements_text(p->k)) else '{}'::text[] end $$;
create or replace function private.set_put(k text, v text) returns void language sql security definer set search_path = '' as $$
  insert into public.settings (key, value) values (k, v) on conflict (key) do update set value = excluded.value $$;

-- ---------- কার্যক্রমের লগ (অ্যাডমিন) ----------
create or replace function private.log_get(p jsonb) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare off int := greatest(coalesce(private.ji(p, 'off'), 0), 0); n int := least(greatest(coalesce(private.ji(p, 'n'), 40), 1), 200);
        wq text := private.jt(p, 'who'); tm jsonb := case when jsonb_typeof(p->'tm') = 'array' then p->'tm' else '[]' end;
begin
  return (with f as (
    select l.* from public.activity_log l
     where (wq = '' or l.who = wq)
       and not exists (select 1 from jsonb_array_elements(tm) t
                        where coalesce(t->>0, '') <> ''
                          and not (lower(coalesce(private.t_bd(l.at), '') || ' ' || coalesce(l.who, '') || ' ' || coalesce(l.action, '') || ' ' || coalesce(l.details, ''))
                                     like '%' || lower(t->>0) || '%'
                                   or l.action in (select jsonb_array_elements_text(coalesce(t->1, '[]')))
                                   or l.role in (select jsonb_array_elements_text(coalesce(t->3, '[]')))
                                   or exists (select 1 from jsonb_array_elements_text(coalesce(t->2, '[]')) k where position(k || '=' in coalesce(l.details, '')) > 0))))
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(jsonb_build_array(private.t_bd(x.at), coalesce(x.who, ''), coalesce(x.role, ''), x.action, coalesce(x.details, '')) order by x.id desc)
                        from (select * from f order by id desc offset off limit n) x), '[]'),
    'total', (select count(*) from f),
    'who', (select coalesce(jsonb_agg(distinct w), '[]') from (select who w from public.activity_log where coalesce(who, '') <> '') z)));
end $$;

-- ---------- পুরো তথ্য + ব্যবহারকারী (data ও withData) ----------
create or replace function private.app_full(a public.profiles) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('user', jsonb_build_object('name', a.display_name, 'username', a.username, 'role', a.role,
                                                       'adminSet', a.must_change_pw, 'tfa', private.has_mfa(a.user_id), 'mid', a.member_id),
                            'cashOn', public.cash_on(), 'settings', private.app_settings(), 'data', public.app_data()) $$;

-- ---------- মূল ফাংশন ----------
create or replace function public.app_call(p_action text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare act text := coalesce(p_action, ''); a public.profiles; r jsonb := '{}'; v jsonb; dv0 text; x text; i int; t text[];
        uid uuid; adm boolean; msg text; st text; k text; sid text := coalesce(auth.jwt()->>'session_id', '');
begin
  p := coalesce(p, '{}');
  -- লগইন আছে কি না; সেশন মোছা হলে কেন (অ্যাপ "আপনাকে বের করা হয়েছে" দেখায়)
  if auth.uid() is null then return jsonb_build_object('ok', false, 'auth', false, 'kicked', false, 'kick', '', 'error', 'login_required'); end if;
  if not private.sess_ok() then
    x := public.kick_reason(sid::uuid);
    k := case when x in ('suspended', 's') then 's' when x is not null then 'r' else '' end;
    return jsonb_build_object('ok', false, 'auth', false, 'kicked', x is not null, 'kick', k, 'error', case when x is null then 'login_required' else 'kicked' end);
  end if;
  select * into a from public.profiles where user_id = auth.uid();
  x := private.access_block(a, private.aal());
  if x = 'maint' and act <> 'logout' then return jsonb_build_object('ok', false, 'error', 'maint', 'maint', private.mnt_msg()); end if;
  if x = 'suspended' then return jsonb_build_object('ok', false, 'auth', false, 'kicked', true, 'kick', 's', 'error', 'kicked'); end if;
  if x is not null and x <> 'maint' then return jsonb_build_object('ok', false, 'auth', false, 'kicked', false, 'kick', '', 'error', 'login_required'); end if;
  if a.must_change_pw and act not in ('logout','ping','data','push_reg','push_unreg','push_pref','push_test','photo_get') then
    return jsonb_build_object('ok', false, 'error', 'must_change_pw');
  end if;
  adm := a.role = 'admin';
  if adm and not private.has_mfa(a.user_id) and act not in ('logout','ping','data','push_reg','push_unreg','push_pref','push_test','nf_read','photo_get') then
    return jsonb_build_object('ok', false, 'error', 'must_2fa');
  end if;

  -- শুধু পড়া
  if act = 'data' then
    return jsonb_build_object('ok', true, 'dv', private.dv()) || private.app_full(a);
  elsif act = 'ping' then
    perform public.ping();
    return jsonb_build_object('ok', true, 'dv', private.dv(),
      'seen', (select coalesce(jsonb_agg(jsonb_build_array(z.name, z.seconds_ago, case when z.online then 1 else 0 end)), '[]') from public.roster() z));
  end if;

  dv0 := private.dv();
  begin
    case act
    -- ---------- সবাই ----------
    when 'logout' then
      if private.jt(p, 'ptk') <> '' then perform public.push_unregister(private.jt(p, 'ptk')); end if;
    when 'archive_get' then
      i := private.ji(p, 'year');
      if i is null or i < 2000 then perform private.fail('বছর সঠিক নয়'); end if;
      r := jsonb_build_object('year', i, 'Contributions', private.sh_contrib(i), 'Fines', private.sh_fines(i), 'Special', private.sh_special(i));
    when 'vote' then perform public.cast_vote(private.jt(p, 'id'), private.ji(p, 'choice'));
    when 'nf_read' then
      perform public.nf_read(case when private.jb(p, 'all') then null else array(select x2::bigint from unnest(private.jarr(p, 'ids')) x2 where x2 ~ '^\d+$') end);
    when 'nf_hide' then perform public.nf_hide(array(select x2::bigint from unnest(private.jarr(p, 'ids')) x2 where x2 ~ '^\d+$'));
    when 'push_reg' then perform public.push_register(private.jt(p, 'ptk'), private.jt(p, 'dev'));
    when 'push_unreg' then perform public.push_unregister(private.jt(p, 'ptk'));
    when 'push_pref' then perform public.push_prefs_set(case when jsonb_typeof(p->'prefs') = 'object' then p->'prefs' else '{}' end);
    when 'push_test' then
      perform private.notify(array[a.user_id], '🔔 পরীক্ষা', 'পুশ নোটিফিকেশন ঠিকমতো আসছে', 'home', 'sys');
      r := jsonb_build_object('sent', 1);

    -- ---------- ছবি ও রশিদ (ফাইল Storage-এ; এখানে শুধু পথ ও সংস্করণ। নিয়ম: 23_app_storage.sql) ----------
    when 'photo_get' then
      r := jsonb_build_object('list', (select coalesce(jsonb_agg(jsonb_build_object('name', m.name, 'path', ph.member_id || '.jpg', 'v', ph.version)), '[]')
             from public.member_photos ph join public.members m on m.id = ph.member_id where m.name = any (private.jarr(p, 'names'))));
    when 'photo_set' then
      a := private.actor();
      if a.member_id is null then perform private.fail('সদস্যের তালিকায় আপনার নাম নেই'); end if;
      if not exists (select 1 from storage.objects o where o.bucket_id = 'photos' and o.name = a.member_id || '.jpg') then
        perform private.fail('ছবি আপলোড হয়নি — আবার চেষ্টা করুন');
      end if;
      delete from private.storage_trash where bucket = 'photos' and path = a.member_id || '.jpg';
      insert into public.member_photos (member_id, version, updated_by, updated_at) values (a.member_id, 1, a.display_name, now())
      on conflict (member_id) do update set version = public.member_photos.version + 1, updated_by = excluded.updated_by, updated_at = now();
      insert into public.activity_log (who, role, action, details) values (a.display_name, a.role, 'photo_set', 'নিজের ছবি');
    when 'photo_del' then
      a := private.actor();
      if private.jt(p, 'name') = '' then k := a.member_id;
      else perform private.need_admin(a); k := private.mid(private.jt(p, 'name')); end if;
      delete from public.member_photos where member_id = k;
      if not found then perform private.fail('ছবি নেই'); end if;
      insert into private.storage_trash (bucket, path, why) values ('photos', k || '.jpg', 'del') on conflict do nothing;
      insert into public.activity_log (who, role, action, details) values (a.display_name, a.role, 'photo_del', private.member_name(k));
    when 'rc_get' then
      perform private.actor();
      k := private.jt(p, 'id');
      select rc.path into x from public.receipts rc
       where rc.payment_id = coalesce((select coalesce(py.group_id, py.id) from public.payments py where py.id = k), k);
      if x is null or not public.rc_visible(x) then perform private.fail('রশিদের ছবি আর নেই'); end if;
      r := jsonb_build_object('path', x);

    -- ---------- টাকা জমা (সদস্য, ক্যাশিয়ার, অ্যাডমিন) ----------
    when 'pay_add' then
      st := case private.jt(p, 'type') when 'all' then 'all' when 'fine' then 'fine' when 'special' then 'special' else 'contribution' end;
      r := public.submit_payment(st, private.ji(p, 'month'),
             case when st = 'fine' then private.fine_of(a.member_id, private.jt(p, 'fineMonth')) end,
             private.ji(p, 'amount'), private.jt(p, 'date'), private.jt(p, 'method'), private.jt(p, 'last4'), private.ji(p, 'tzo'),
             nullif(private.jt(p, 'sha'), ''), nullif(private.jt(p, 'dh'), ''), nullif(private.jt(p, 'rc_path'), ''), coalesce(private.ji(p, 'rc_size'), 0));
    when 'pay_cash' then
      x := private.mid(private.jt(p, 'member'));
      st := case private.jt(p, 'type') when 'all' then 'all' when 'fine' then 'fine' when 'special' then 'special' else 'contribution' end;
      r := public.cash_payment(x, st, private.ji(p, 'month'), case when st = 'fine' then private.fine_of(x, private.jt(p, 'fineMonth')) end,
             private.ji(p, 'amount'), private.jt(p, 'date'));
    when 'pay_cancel' then perform public.cancel_payment(private.jt(p, 'id'));
    when 'pay_set' then
      st := case private.jt(p, 'status') when 'a' then 'approved' when 'r' then 'rejected' when 'p' then 'pending' else private.jt(p, 'status') end;
      perform public.set_payment_status(private.jt(p, 'id'), st);
    when 'pay_del' then perform public.delete_payment(private.jt(p, 'id'), private.jt(p, 'reason'));
    when 'pay_purge' then perform public.purge_payment(private.jt(p, 'id'));
    when 'pay_info' then perform public.set_pay_info(private.jt(p, 'num'), private.jt(p, 'type'), private.jt(p, 'wa'));
    when 'pay_rem' then r := jsonb_build_object('at', private.ms(public.record_reminder(private.mid(private.jt(p, 'name')))));
    when 'bd_add' then
      r := jsonb_build_object('id', public.bank_deposit_add(private.ji(p, 'amount'), private.jt(p, 'date'), private.jt(p, 'note'),
             nullif(private.jt(p, 'sha'), ''), nullif(private.jt(p, 'rc_path'), ''), coalesce(private.ji(p, 'rc_size'), 0)));
    when 'bd_ok' then perform public.bank_deposit_ok(private.jt(p, 'id'));
    when 'bd_void' then perform public.bank_deposit_void(private.jt(p, 'id'), private.jt(p, 'reason'));
    when 'bd_purge' then perform public.bank_deposit_purge(private.jt(p, 'id'));

    -- ---------- অ্যাডমিন: সদস্য ও নাম ----------
    when 'mem_add' then perform private.fail('নতুন সদস্য এখন "নতুন নাম যোগ" দিয়ে যোগ হয় (শুরু থেকে সব টাকাসহ) — অ্যাপ হালনাগাদ করুন');
    when 'mem_edit' then perform public.member_update(private.pick('member', private.ji(p, 'row'), p->>'key'), trim(private.jt(p, 'name')), private.jn(p, 'shares'));
    when 'mem_active' then perform public.member_set_active(private.pick('member', private.ji(p, 'row'), p->>'key'), private.jb(p, 'active'));
    when 'mem_leave' then r := public.member_leave(private.pick('member', private.ji(p, 'row'), p->>'key'), private.jt(p, 'src'), private.ji(p, 'total'));
    when 'leave_prev' then perform private.need_admin(private.actor()); r := private.lv_calc(private.mid(private.jt(p, 'key')));
    when 'ns_prev' then
      perform private.need_admin(private.actor());
      r := private.ns_plan(case when private.jb(p, 'isNew') then trim(private.jt(p, 'member')) else private.mid(private.jt(p, 'member')) end,
                           private.jb(p, 'isNew'), private.jn(p, 'shares'));
    when 'ns_add' then
      r := public.new_shares_add(case when private.jb(p, 'isNew') then trim(private.jt(p, 'member')) else private.mid(private.jt(p, 'member')) end,
                                 private.jb(p, 'isNew'), private.jn(p, 'shares'), private.jt(p, 'src'), private.ji(p, 'total'));
    when 'tr_prev' then
      perform private.need_admin(private.actor());
      r := private.tr_plan(private.mid(private.jt(p, 'from')),
                           case when private.jb(p, 'isNew') then trim(private.jt(p, 'to')) else private.mid(private.jt(p, 'to')) end,
                           private.jb(p, 'isNew'), private.jn(p, 'shares'), private.ji(p, 'month'), private.jt(p, 'reason'));
    when 'tr_add' then
      r := public.transfer_add(private.mid(private.jt(p, 'from')),
                               case when private.jb(p, 'isNew') then trim(private.jt(p, 'to')) else private.mid(private.jt(p, 'to')) end,
                               private.jb(p, 'isNew'), private.jn(p, 'shares'), private.ji(p, 'month'), private.jt(p, 'reason'));
    when 'tr_void' then perform public.transfer_void(private.jt(p, 'id'), private.jt(p, 'reason'));
    when 'info_set' then
      perform private.need_admin(private.actor());
      x := private.mid(private.jt(p, 'name'));
      t := array(select left(trim(coalesce(e, '')), 300) from jsonb_array_elements_text(case when jsonb_typeof(p->'fields') = 'array' then p->'fields' else '[]' end) with ordinality q(e, o) order by o);
      while coalesce(cardinality(t), 0) < 13 loop t := t || ''::text; end loop;
      update public.members set full_name = nullif(t[1], ''), profession = nullif(t[7], ''), join_date = nullif(t[11], ''),
             monthly_note = nullif(t[12], ''), name_en = left(t[13], 80) where id = x;
      insert into public.member_private (member_id, father_name, mother_name, present_address, permanent_address, birth_date, nid_last4, mobile, email)
      values (x, nullif(t[2], ''), nullif(t[3], ''), nullif(t[4], ''), nullif(t[5], ''), nullif(t[6], ''),
              nullif(right(regexp_replace(t[8], '\D', '', 'g'), 4), ''), nullif(t[9], ''), nullif(t[10], ''))
      on conflict (member_id) do update set father_name = excluded.father_name, mother_name = excluded.mother_name,
             present_address = excluded.present_address, permanent_address = excluded.permanent_address, birth_date = excluded.birth_date,
             nid_last4 = excluded.nid_last4, mobile = excluded.mobile, email = excluded.email;

    -- ---------- অ্যাডমিন: ব্যবহারকারী ----------
    when 'user_active' then perform public.user_set_active(private.uid_of(private.jt(p, 'username')), private.jb(p, 'active'));
    when 'set_cashier' then
      perform private.need_admin(private.actor());
      uid := private.uid_of(private.jt(p, 'username'));
      if (select role from public.profiles where user_id = uid) = 'admin' then perform private.fail('অ্যাডমিনকে ক্যাশিয়ার করা যাবে না'); end if;
      if (select role from public.profiles where user_id = uid) = 'cashier' then perform public.set_role(uid, 'member');
      else
        perform public.set_role(z.user_id, 'member') from public.profiles z where z.role = 'cashier';
        perform public.set_role(uid, 'cashier');
      end if;
    when 'sess_list' then
      uid := private.uid_of(private.jt(p, 'username'));
      r := jsonb_build_object('list', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'dev', s.device, 'at', private.t_bd(s.login_at), 'last', private.t_bd(s.last_at))), '[]')
                                         from public.sessions_of(uid) s));
    when 'sess_kill' then
      uid := private.uid_of(private.jt(p, 'username'));
      x := private.jt(p, 'id');
      if x <> 'all' and x !~ '^[0-9a-f-]{36}$' then perform private.fail('এই ডিভাইস আগেই বের হয়ে গেছে, রিফ্রেশ করুন'); end if;
      perform public.session_kill(uid, case when x = 'all' then null else x::uuid end);
    when 'sus_set' then
      if private.jt(p, 'until') !~ '^\d{4}-\d{2}-\d{2}$' then perform private.fail('শেষ তারিখ দিন'); end if;
      r := public.suspend_set(private.uid_of(private.jt(p, 'username')), private.jt(p, 'reason'), private.jt(p, 'until')::date);
    when 'sus_lift' then perform public.suspend_lift(private.uid_of(private.jt(p, 'username')));
    when 'maint_set' then perform public.maint_set(private.jb(p, 'on'), private.jt(p, 'bn'), private.jt(p, 'en'));
    when 'log_get' then perform private.need_admin(private.actor()); r := private.log_get(p);

    -- ---------- অ্যাডমিন: চাঁদা, জরিমানা, বকেয়া ----------
    when 'contrib_set' then r := public.contrib_set(private.mid(private.jt(p, 'member')), private.ji(p, 'month'), coalesce(private.ji(p, 'amount'), 0));
    when 'spc_add' then
      r := jsonb_build_object('id', public.special_add(private.mid(private.jt(p, 'member')), private.ji(p, 'month'), private.ji(p, 'amount'),
             private.dmy_date(private.jt(p, 'date')), private.jt(p, 'note')));
    when 'spc_void' then perform public.special_void(private.jt(p, 'id'), private.jt(p, 'reason'));
    when 'fine_add' then
      r := jsonb_build_object('id', public.fine_add(private.mid(private.jt(p, 'member')), private.ji(p, 'month'), private.ji(p, 'amount'),
             private.jt(p, 'status') = 'paid', private.jt(p, 'note')));
    when 'fine_edit' then
      perform public.fine_edit(private.pick('fine', private.ji(p, 'row'), p->>'key'), private.mid(private.jt(p, 'member')), private.ji(p, 'month'),
                               private.ji(p, 'amount'), private.jt(p, 'status') = 'paid', private.jt(p, 'note'));
    when 'fine_void' then
      perform public.fine_void(private.pick('fine', private.ji(p, 'row'), p->>'key'), private.jt(p, 'reason'), private.jt(p, 'nf') in ('1', 'true'));
    when 'fine_auto' then
      r := jsonb_build_object('n', public.fine_auto(private.ji(p, 'month'), array(select private.mid(n2) from unnest(private.jarr(p, 'members')) n2)));
    when 'arr_edit' then perform public.arrears_edit(private.pick('arr', private.ji(p, 'row'), p->>'key'), coalesce(private.ji(p, 'amount'), 0), private.jt(p, 'reason'));
    when 'dues_set' then
      perform private.need_admin(private.actor());
      v := case when jsonb_typeof(p->'spr') = 'array' then p->'spr' else null end;
      if v is null or exists (select 1 from jsonb_array_elements(v) e
                               where coalesce(e->>'f', '') !~ '^\d{4}-\d{2}$' or coalesce(e->>'t', '') !~ '^\d{4}-\d{2}$'
                                  or coalesce(e->>'r', '') !~ '^\d+$' or (e->>'r')::int > 100000 or e->>'f' > e->>'t') then
        perform private.fail('বিশেষ চাঁদার হার সঠিক নয়');
      end if;
      perform private.set_put('spr', (select coalesce(jsonb_agg(jsonb_build_object('r', (e->>'r')::int, 'f', e->>'f', 't', e->>'t')), '[]') from jsonb_array_elements(v) e)::text);
    when 'year_close' then r := public.year_close(private.ji(p, 'confirmYear'));

    -- ---------- অ্যাডমিন: আয়-ব্যয় ও বিনিয়োগ ----------
    when 'led_add' then
      r := jsonb_build_object('id', public.ledger_add(private.jt(p, 'type'), private.ji(p, 'amount'), private.jt(p, 'date'), private.jt(p, 'cat'),
             nullif(private.jt(p, 'from'), ''), nullif(private.jt(p, 'to'), ''), private.jt(p, 'note'), private.jt(p, 'inv')));
    when 'led_void' then perform public.ledger_void(private.jt(p, 'id'), private.jt(p, 'reason'));
    when 'inv_add' then
      r := jsonb_build_object('id', public.inv_add(private.jt(p, 'sector'), private.ji(p, 'amount'), private.jt(p, 'date'), coalesce(private.ji(p, 'current'), 0),
             private.jt(p, 'note'), private.jt(p, 'owner'), private.jt(p, 'land'), private.jt(p, 'until')));
    when 'inv_edit' then
      perform public.inv_edit(private.pick('inv', private.ji(p, 'row'), p->>'key'), private.jt(p, 'sector'), private.ji(p, 'amount'), private.jt(p, 'date'),
                              coalesce(private.ji(p, 'current'), 0), private.jt(p, 'note'), private.jt(p, 'owner'), private.jt(p, 'land'), private.jt(p, 'until'));
    when 'inv_val' then perform public.inv_val(private.pick('inv', private.ji(p, 'row'), p->>'key'), coalesce(private.ji(p, 'current'), 0), private.jt(p, 'date'));
    when 'inv_ret' then perform public.inv_ret(private.pick('inv', private.ji(p, 'row'), p->>'key'), private.jt(p, 'date'), private.jb(p, 'undo'));
    when 'inv_void' then perform public.inv_void(private.pick('inv', private.ji(p, 'row'), p->>'key'), private.jt(p, 'reason'));

    -- ---------- অ্যাডমিন: নোটিশ, নিয়ম, ছবির লিংক, ভোট, সেটিং ----------
    when 'notice_add' then
      perform private.need_admin(private.actor());
      if trim(private.jt(p, 'title')) = '' and trim(private.jt(p, 'body')) = '' then perform private.fail('শিরোনাম লিখুন'); end if;
      insert into public.notices (notice_date, title, body) values (left(trim(private.jt(p, 'date')), 40), left(trim(private.jt(p, 'title')), 200), left(trim(private.jt(p, 'body')), 5000));
    when 'notice_edit' then
      perform private.need_admin(private.actor());
      update public.notices set notice_date = left(trim(private.jt(p, 'date')), 40), title = left(trim(private.jt(p, 'title')), 200), body = left(trim(private.jt(p, 'body')), 5000)
       where id = private.pick('notice', private.ji(p, 'row'), p->>'key')::bigint;
    when 'notice_del' then
      perform private.need_admin(private.actor());
      delete from public.notices where id = private.pick('notice', private.ji(p, 'row'), p->>'key')::bigint;
    when 'rule_add' then
      perform private.need_admin(private.actor());
      if trim(private.jt(p, 'title')) = '' then perform private.fail('শিরোনাম লিখুন'); end if;
      insert into public.rules (title, body, position) values (left(trim(private.jt(p, 'title')), 200), left(trim(private.jt(p, 'body')), 5000),
             (select coalesce(max(position), -1) + 1 from public.rules));
    when 'rule_edit' then
      perform private.need_admin(private.actor());
      if trim(private.jt(p, 'title')) = '' then perform private.fail('শিরোনাম লিখুন'); end if;
      update public.rules set title = left(trim(private.jt(p, 'title')), 200), body = left(trim(private.jt(p, 'body')), 5000)
       where id = private.pick('rule', private.ji(p, 'row'), p->>'key')::bigint;
    when 'rule_del' then
      perform private.need_admin(private.actor());
      delete from public.rules where id = private.pick('rule', private.ji(p, 'row'), p->>'key')::bigint;
    when 'img_add' then
      perform private.need_admin(private.actor());
      x := trim(private.jt(p, 'url'));
      if x !~* '^https?://' or length(x) > 1000 then perform private.fail('সঠিক লিংক দিন (https://…)'); end if;
      insert into public.images (url, note) values (x, left(trim(private.jt(p, 'note')), 200));
    when 'img_del' then
      perform private.need_admin(private.actor());
      delete from public.images where id = private.pick('image', private.ji(p, 'row'), p->>'key')::bigint;
    when 'poll_add' then
      perform private.need_admin(private.actor());
      t := array(select left(trim(replace(o2, '|', '/')), 200) from unnest(private.jarr(p, 'options')) o2 where trim(o2) <> '');
      if trim(private.jt(p, 'question')) = '' then perform private.fail('প্রশ্ন লিখুন'); end if;
      if coalesce(cardinality(t), 0) < 2 or cardinality(t) > 8 then perform private.fail('কমপক্ষে ২টি অপশন দিন'); end if;
      x := 'V' || (select coalesce(max(substring(id from '^V(\d+)$')::int), 0) + 1 from public.polls);
      insert into public.polls (id, question, options, rule, ends_on, is_open, description)
      values (x, left(trim(private.jt(p, 'question')), 500), t, case when private.ji(p, 'rule') = 75 then 75 else 50 end,
              case when private.jt(p, 'end') = '' then null else private.dmy_date(private.jt(p, 'end')) end, true, left(trim(private.jt(p, 'desc')), 300));
      r := jsonb_build_object('id', x);
    when 'poll_edit' then
      perform public.poll_edit(private.jt(p, 'id'), private.jt(p, 'question'), private.jarr(p, 'options'),
              case when private.ji(p, 'rule') = 75 then 75 else 50 end,
              case when private.jt(p, 'end') = '' then null else private.dmy_date(private.jt(p, 'end')) end, private.jt(p, 'desc'),
              case when jsonb_typeof(p->'map') = 'array' then array(select e::int from jsonb_array_elements_text(p->'map') e where e ~ '^-?\d+$') end);
    when 'poll_close' then
      perform private.need_admin(private.actor());
      update public.polls set is_open = private.jb(p, 'open') where id = private.jt(p, 'id');
      if not found then perform private.fail('ভোট পাওয়া যায়নি'); end if;
    when 'poll_del' then
      perform private.need_admin(private.actor());
      delete from public.polls where id = private.jt(p, 'id');
    when 'settings_set' then
      perform private.need_admin(private.actor());
      perform private.set_put('est', left(trim(private.jt(p, 'est')), 60));
      perform private.set_put('slogan', left(trim(private.jt(p, 'slogan')), 120));
      perform private.set_put('msgr', left(trim(private.jt(p, 'msgr')), 300));
    when 'cash_toggle' then
      perform private.need_admin(private.actor());
      perform private.set_put('cash_on', case when private.jb(p, 'on') then 'true' else 'false' end);

    -- ---------- অ্যাডমিন: নোটিফিকেশন ও পুশ ----------
    when 'push_cfg' then perform public.push_cfg_set(case when jsonb_typeof(p->'cfg') = 'object' then p->'cfg' end, private.jt(p, 'vapid'));
    when 'push_send' then
      r := jsonb_build_object('n', public.push_send(private.jt(p, 'title'), private.jt(p, 'body'),
             case when coalesce(cardinality(private.jarr(p, 'to')), 0) = 0 then null else array(select private.mid(n2) from unnest(private.jarr(p, 'to')) n2) end));
    when 'nf_del' then perform public.nf_del(private.ji(p, 'id')::bigint);
    when 'nf_edit' then perform public.nf_edit(private.ji(p, 'id')::bigint, private.jt(p, 'title'), private.jt(p, 'body'));
    when 'nf_lock' then
      perform public.nf_lock_set(array(select e.key from jsonb_each(case when jsonb_typeof(p->'lock') = 'object' then p->'lock' else '{}' end) e
                                        where e.value::text in ('1', 'true', '"1"')));

    -- ---------- পুরনো সার্ভারের কাজ, এখন দরকার নেই ----------
    when 'srv_set', 'srv_back' then perform private.fail('Supabase-এ সার্ভার আপডেট আলাদা করে করতে হয় না');
    else perform private.fail('অচেনা কাজ: ' || left(act, 40));
    end case;
  exception when others then
    get stacked diagnostics msg = message_text, st = returned_sqlstate;
    if st <> 'P0001' then msg := 'সার্ভারে সমস্যা হয়েছে (' || st || ')'; end if;
    if msg = 'login_required' then return jsonb_build_object('ok', false, 'auth', false, 'kicked', false, 'kick', '', 'error', 'login_required'); end if;
    if msg = 'suspended' then return jsonb_build_object('ok', false, 'auth', false, 'kicked', true, 'kick', 's', 'error', 'kicked'); end if;
    if msg = 'maint' then return jsonb_build_object('ok', false, 'error', 'maint', 'maint', private.mnt_msg()); end if;
    return jsonb_build_object('ok', false, 'error', msg);
  end;

  r := jsonb_build_object('ok', true) || case when jsonb_typeof(r) = 'object' then r else jsonb_build_object('result', r) end
       || jsonb_build_object('_dv', jsonb_build_array(dv0, private.dv()));
  if private.jb(p, 'withData') then
    begin
      select * into a from public.profiles where user_id = auth.uid();
      r := r || jsonb_build_object('_d', private.app_full(a));
    exception when others then null;
    end;
  end if;
  return r;
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.app_call(text, jsonb) from public, anon;
grant execute on function public.app_call(text, jsonb) to authenticated;
