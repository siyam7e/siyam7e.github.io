-- 21: অ্যাপের জন্য পুরনো সার্ভারের (9.21) "data" উত্তরের মতো আকারে সব তথ্য।
-- অ্যাপ (index.html) শিটের সারি পড়ে (r[0], r[1] …) — এখানে টেবিল থেকে সেই সারিগুলো আবার বানানো হয়।
-- কে কী দেখবেন তা টেবিলের RLS-এর নিয়মেই: শুধু সক্রিয় লগইন; অ্যাডমিন/ক্যাশিয়ারের আলাদা অংশ আলাদা করে যাচাই।
-- সারির ক্রম স্থির (id/created_at), কারণ অ্যাপ সম্পাদনায় সারি নম্বর (k+2) ফেরত পাঠায় — app_call সেই ক্রমে মিলিয়ে দেখে।

-- ---------- লেখার ছোট সাহায্যকারী ----------
create or replace function private.t_bd(t timestamptz) returns text language sql stable set search_path = '' as $$
  select case when t is null then '' else to_char(t at time zone 'Asia/Dhaka', 'DD-MM-YYYY HH24:MI') end $$;
create or replace function private.d_bd(d date) returns text language sql immutable set search_path = '' as $$
  select case when d is null then '' else to_char(d, 'DD-MM-YYYY') end $$;
create or replace function private.ms(t timestamptz) returns bigint language sql immutable set search_path = '' as $$
  select case when t is null then null else (extract(epoch from t) * 1000)::bigint end $$;
create or replace function private.num(v numeric) returns jsonb language sql immutable set search_path = '' as $$
  select case when v is null then to_jsonb(''::text) else to_jsonb(trim_scale(v)) end $$;
create or replace function private.st_label(s text) returns text language sql immutable set search_path = '' as $$
  select case split_part(coalesce(s, ''), ':', 1) when 'pending' then 'পেন্ডিং' when 'approved' then 'জমা হয়েছে'
              when 'rejected' then 'হয়নি' when 'cancelled' then 'বাতিল' else coalesce(s, '') end $$;
create or replace function private.kind_label(k text) returns text language sql immutable set search_path = '' as $$
  select case k when 'contribution' then 'চাঁদা' when 'special' then 'বিশেষ চাঁদা' when 'fine' then 'জরিমানা'
              when 'arrears' then 'বকেয়া চাঁদা' else coalesce(k, '') end $$;
create or replace function private.void_txt(at timestamptz, who text, why text) returns text language sql stable set search_path = '' as $$
  select case when at is null then '' else 'বাতিল: ' || coalesce(why, '') || ' (' || coalesce(who, '') || ', ' || private.t_bd(at) || ')' end $$;
-- জরিমানার মাসের লেখা (Fines ঘর D): চলতি বছরে "নভে", আগের বছরে "নভে ২০২৫", মাস নেই = "পুরোনো"
create or replace function private.fine_label(f public.fines) returns text language sql stable set search_path = '' as $$
  select case when f.month is null then 'পুরোনো'
              when f.year = private.cur_year() then private.mon_short(f.month)
              else private.mon_short(f.month) || ' ' || f.year end $$;
create or replace function private.arr_label(a public.arrears) returns text language sql immutable set search_path = '' as $$
  select private.mon_short(a.month) || ' ' || a.year $$;
-- Payments ঘর M: প্রথম ধাপ (পেন্ডিং) ছাড়া প্রতিটি বদল এক লাইনে
create or replace function private.hist_txt(h jsonb) returns text language sql stable set search_path = '' as $$
  select coalesce(string_agg(private.t_bd((x->>'at')::timestamptz) || ' ' || coalesce(x->>'by', '') || ': ' || private.st_label(x->>'status') ||
           case when position(':' in coalesce(x->>'status', '')) > 0 then ' (কারণ: ' || trim(substr(x->>'status', position(':' in x->>'status') + 1)) || ')' else '' end,
           e'\n' order by o), '')
    from jsonb_array_elements(coalesce(h, '[]')) with ordinality as t(x, o) where o > 1 $$;
-- Arrears ঘর I: সংশোধনের ইতিহাস
create or replace function private.edits_txt(e jsonb) returns text language sql stable set search_path = '' as $$
  select coalesce(string_agg(case when x ? 'note' then x->>'note' else
           private.t_bd((x->>'at')::timestamptz) || ' ' || coalesce(x->>'by', '') || ': ' || coalesce(x->>'old', '') || ' → ' || coalesce(x->>'new', '') || ' ৳' ||
           case when coalesce(x->>'why', '') <> '' then ' (কারণ: ' || (x->>'why') || ')' else '' end end, e'\n' order by o), '')
    from jsonb_array_elements(coalesce(e, '[]')) with ordinality as t(x, o) $$;
-- ডাটা বদলের সংস্করণ: যেকোনো টেবিলে লেখা হলে activity_log-এ সারি পড়ে (ping দেখে অ্যাপ নতুন করে আনে)
create or replace function private.dv() returns text language sql stable security definer set search_path = '' as $$
  select coalesce(max(id), 0)::text from public.activity_log $$;

-- ---------- শিটের সারি (অ্যাপ এই ক্রম ধরে সারি নম্বর পাঠায়) ----------
-- চাঁদা: চলতি বছরে বর্তমান সদস্যেরা (M-), আগের বছরে যাঁদের চাঁদা আছে
create or replace function private.sh_contrib(y int) returns jsonb language sql stable security definer set search_path = '' as $$
  with ms as (
    select m.* from public.members m
     where (y = private.cur_year() and m.id like 'M-%')
        or (y <> private.cur_year() and exists (select 1 from public.contributions c where c.member_id = m.id and c.year = y)))
  select coalesce(jsonb_agg(
           jsonb_build_array(m.name, private.num(case when y = private.cur_year() then m.shares else private.shares_at(m.id, y, 11) end))
           || (select jsonb_agg(coalesce((select to_jsonb(c.amount) from public.contributions c
                                          where c.member_id = m.id and c.year = y and c.month = g and c.amount > 0), '""'::jsonb) order by g)
                 from generate_series(0, 11) g)
           || jsonb_build_array(case when m.active then '' else 'নিষ্ক্রিয়' end)
         order by m.id), '[]')
    from ms m $$;

create or replace function private.fines_rows(y int) returns setof public.fines language sql stable security definer set search_path = '' as $$
  select * from public.fines f
   where f.voided_at is null and f.superseded_at is null
     and ((y = private.cur_year() and f.closed_year is null) or (y <> private.cur_year() and f.closed_year = y))
   order by f.created_at, f.id $$;
create or replace function private.sh_fines(y int) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_array(private.member_name(f.member_id), f.amount, f.status, private.fine_label(f), f.id,
                                              private.t_bd(f.created_at), coalesce(f.reason, ''))), '[]')
    from private.fines_rows(y) f $$;

create or replace function private.arr_rows() returns setof public.arrears language sql stable security definer set search_path = '' as $$
  select * from public.arrears a where a.amount > 0 or a.status = 'paid' order by a.created_at, a.id $$;
create or replace function private.sh_arrears() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_array(private.member_name(a.member_id), a.amount, a.status, private.arr_label(a), a.id,
                                              a.year, a.month, private.t_bd(a.created_at), private.edits_txt(a.edits))), '[]')
    from private.arr_rows() a $$;

create or replace function private.sh_special(y int) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_array(s.id, private.d_bd(s.entry_date), private.member_name(s.member_id), s.amount,
                                              coalesce(private.mon_short(s.month), ''), coalesce(s.note, ''), coalesce(s.created_by, ''),
                                              private.t_bd(s.created_at), coalesce(s.source, ''))
                            order by s.created_at, s.id), '[]')
    from public.special_contributions s where s.year = y and s.voided_at is null $$;

create or replace function private.inv_rows() returns setof public.investments language sql stable security definer set search_path = '' as $$
  select * from public.investments i where i.voided_at is null order by i.created_at, i.id $$;

create or replace function private.notice_rows() returns setof public.notices language sql stable security definer set search_path = '' as $$
  select * from public.notices order by id desc $$;
create or replace function private.rule_rows() returns setof public.rules language sql stable security definer set search_path = '' as $$
  select * from public.rules order by position, id $$;
create or replace function private.image_rows() returns setof public.images language sql stable security definer set search_path = '' as $$
  select * from public.images order by id $$;

create or replace function private.pay_mon(p public.payments) returns text language sql stable security definer set search_path = '' as $$
  select case p.kind
           when 'fine' then coalesce((select private.fine_label(f) from public.fines f where f.id = p.fine_id), 'পুরোনো')
           when 'arrears' then coalesce((select private.arr_label(a) from public.arrears a where a.id = p.arrears_id), '')
           else coalesce(private.mon_short(p.month), '') end $$;

-- ---------- পুরো তথ্য ----------
create or replace function public.app_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.profiles := private.reader(); y int := private.cur_year();
        adm boolean := a.role = 'admin'; stf boolean := a.role in ('admin','cashier'); d jsonb; x jsonb; me text := a.member_id;
begin
  if not public.can_read() then perform private.fail('login_required'); end if;
  d := jsonb_build_object(
    'Contributions', private.sh_contrib(y),
    'Fines', private.sh_fines(y),
    'Arrears', private.sh_arrears(),
    'Summary', (select coalesce(jsonb_agg(jsonb_build_array(s.key, private.num(s.value)) order by s.key), '[]') from public.summary s),
    'Investments', (select coalesce(jsonb_agg(jsonb_build_array(i.sector, i.amount, coalesce(i.invest_date, ''), coalesce(i.current_value, 0),
                      coalesce(i.note, ''), i.id, coalesce(i.owner, ''), coalesce(i.land, ''), private.d_bd(i.until_date),
                      case when i.returned_on is null then '' else 'ফেরত ' || private.d_bd(i.returned_on) end, coalesce(i.value_date, ''))), '[]')
                    from private.inv_rows() i),
    'Notices', (select coalesce(jsonb_agg(jsonb_build_array(coalesce(n.notice_date, ''), coalesce(n.title, ''), coalesce(n.body, ''))), '[]')
                from private.notice_rows() n),
    'Members', (select coalesce(jsonb_agg(jsonb_build_array(m.name, coalesce(m.full_name, ''), coalesce(p.father_name, ''), coalesce(p.mother_name, ''),
                  coalesce(p.present_address, ''), coalesce(p.permanent_address, ''), coalesce(p.birth_date, ''), coalesce(m.profession, ''),
                  case when adm then coalesce((select n.nid from public.member_nid n where n.member_id = m.id), p.nid_last4, '') else coalesce(p.nid_last4, '') end,
                  coalesce(p.mobile, ''), coalesce(p.email, ''), coalesce(m.join_date, ''), coalesce(m.monthly_note, ''), coalesce(m.name_en, ''))
                  order by m.id), '[]')
                from public.members m left join public.member_private p on p.member_id = m.id
               where m.id like 'M-%' and (p.member_id is not null or m.full_name is not null)),
    'Images', (select coalesce(jsonb_agg(jsonb_build_array(i.url, coalesce(i.note, ''))), '[]') from private.image_rows() i),
    'Payments', (select coalesce(jsonb_agg(jsonb_build_array(p.id, private.t_bd(p.created_at), private.member_name(p.member_id), coalesce(p.last4, ''),
                   p.amount, coalesce(p.sent_date, ''), private.kind_label(p.kind), private.pay_mon(p), coalesce(p.method, ''),
                   private.st_label(p.status), coalesce(p.verified_by, ''), private.t_bd(p.verified_at), private.hist_txt(p.history),
                   coalesce(p.receipt, ''), coalesce(p.tz_offset::text, ''), coalesce(p.group_id, ''))
                   order by p.created_at, p.id), '[]')
                 from public.payments p where p.year = y),
    'Rules', (select coalesce(jsonb_agg(jsonb_build_array(r.title, coalesce(r.body, ''))), '[]') from private.rule_rows() r),
    'Ledger', (select coalesce(jsonb_agg(jsonb_build_array(l.id, coalesce(l.entry_date, ''), l.type, coalesce(l.category, ''), l.amount,
                 coalesce(l.from_acc, ''), coalesce(l.to_acc, ''), coalesce(l.note, ''), coalesce(l.created_by, ''), private.t_bd(l.created_at),
                 coalesce(l.investment_id, '')) order by l.created_at, l.id), '[]')
               from public.ledger l where l.voided_at is null),
    'Polls', (select coalesce(jsonb_agg(jsonb_build_array(p.id, p.question, array_to_string(p.options, '|'), p.rule, private.d_bd(p.ends_on),
                case when p.is_open then 'চালু' else 'বন্ধ' end, private.t_bd(p.created_at), coalesce(p.description, ''), private.t_bd(p.edited_at))
                order by p.created_at, p.id), '[]')
              from public.polls p),
    'MemberIDs', (select coalesce(jsonb_agg(jsonb_build_array(m.id, m.name, array_to_string(m.former_names, ';')) order by m.id), '[]') from public.members m),
    'Special', private.sh_special(y),
    'InvValues', (select coalesce(jsonb_agg(jsonb_build_array(v.investment_id, coalesce(v.value_date, ''), v.value, coalesce(v.created_by, ''),
                    private.t_bd(v.created_at)) order by v.id), '[]') from public.inv_values v),
    'Transfers', (select coalesce(jsonb_agg(jsonb_build_array(t.id, private.d_bd(t.entry_date), t.year, private.mon_short(t.month),
                    private.member_name(t.from_member), private.member_name(t.to_member), private.num(t.shares), t.moved_amount, coalesce(t.reason, ''),
                    coalesce(t.created_by, ''), private.t_bd(t.created_at), private.void_txt(t.voided_at, t.voided_by, t.void_reason),
                    case when t.new_member then '1' else '' end, coalesce(t.donor_prev_id, ''),
                    (select coalesce(string_agg(v, ',' order by o), '') from jsonb_array_elements_text(coalesce(t.recv_due_months, '[]')) with ordinality as q(v, o)),
                    coalesce(t.fine_changes, '{}')::text,
                    (select coalesce(string_agg(v, ',' order by o), '') from jsonb_array_elements_text(coalesce(t.donor_paid_months, '[]')) with ordinality as q(v, o)))
                    order by t.created_at, t.id), '[]') from public.transfers t),
    'BankDeposits', (select coalesce(jsonb_agg(jsonb_build_array(b.id, private.d_bd(b.entry_date), b.amount, coalesce(b.note, ''), coalesce(b.created_by, ''),
                       private.t_bd(b.created_at), case when b.verified_by is null then '' else b.verified_by || ', ' || private.t_bd(b.verified_at) end,
                       private.void_txt(b.voided_at, b.voided_by, b.void_reason), coalesce(b.receipt, '')) order by b.created_at, b.id), '[]')
                     from public.bank_deposits b),
    'Refunds', (select coalesce(jsonb_agg(jsonb_build_array(r.id, private.d_bd(r.entry_date), private.member_name(r.member_id), r.deposit, r.profit, r.total,
                  r.paid_from) order by r.created_at, r.id), '[]') from public.refunds r),
    'NewShares', (select coalesce(jsonb_agg(jsonb_build_array(n.id, private.d_bd(n.entry_date), private.member_name(n.member_id), private.num(n.shares),
                    n.prev_years, n.this_year, n.total, n.received_in, coalesce(n.created_by, ''), private.t_bd(n.created_at)) order by n.created_at, n.id), '[]')
                  from public.new_shares n));

  -- ভোট: সবাই মোট সংখ্যা, নিজের ভোট; কে কী দিয়েছেন শুধু অ্যাডমিন
  d := d || jsonb_build_object(
    'VoteCounts', (select coalesce(jsonb_object_agg(p.id, (select jsonb_agg(coalesce((select count(*) from public.votes v where v.poll_id = p.id and v.choice = g), 0) order by g)
                                                         from generate_series(0, cardinality(p.options) - 1) g)), '{}') from public.polls p),
    'MyVotes', (select coalesce(jsonb_object_agg(v.poll_id, v.choice), '{}') from public.votes v where v.user_id = a.user_id),
    'Roles', (select coalesce(jsonb_agg(jsonb_build_array(p.display_name, p.role) order by p.display_name), '[]') from public.profiles p where p.active and p.role <> 'member'),
    'Seen', (select coalesce(jsonb_agg(jsonb_build_array(r.name, r.seconds_ago, case when r.online then 1 else 0 end)), '[]') from public.roster() r),
    'ArchF', (select coalesce(jsonb_object_agg(z.closed_year, z.t), '{}') from (select f.closed_year, sum(f.amount) t from public.fines f
               where f.closed_year is not null and f.status = 'paid' and f.voided_at is null and f.superseded_at is null group by 1 having sum(f.amount) > 0) z),
    'FVm', (select coalesce(jsonb_agg(jsonb_build_array(private.fine_label(f), f.amount, coalesce(f.void_reason, ''), private.t_bd(f.voided_at),
              private.t_bd(f.created_at), coalesce(f.reason, '')) order by f.voided_at), '[]')
            from public.fines f where me is not null and f.member_id = me and f.voided_at is not null and f.year = y),
    'FW', (select coalesce(jsonb_agg(jsonb_build_array(private.member_name(f.member_id), f.year, f.month) order by f.voided_at), '[]')
           from public.fines f where f.voided_at is not null and f.no_fault and f.month is not null),
    'MyPush', jsonb_build_object('prefs', coalesce((select p.prefs from public.push_prefs p where p.user_id = a.user_id), '{}')),
    'Notifs', (select coalesce(jsonb_agg(jsonb_build_array(n.id, private.t_bd(n.at), n.title, n.body, coalesce(n.page, ''), case when n.is_read then 1 else 0 end)), '[]')
               from public.nf_list(80) n),
    'PhotoV', (select coalesce(jsonb_object_agg(m.name, p.version), '{}') from public.member_photos p join public.members m on m.id = p.member_id));
  begin
    x := public.share_view();
    d := d || jsonb_build_object('Own', jsonb_build_object(
      'dep', (select coalesce(jsonb_object_agg(private.member_name(k), v), '{}') from jsonb_each(x->'dep') e(k, v)),
      'tot', x->'tot', 'np', x->'np', 'from', private.ms((x->>'from')::timestamptz)));
  exception when others then null;
  end;

  if stf then
    d := d || jsonb_build_object(
      'RemSent', (select coalesce(jsonb_object_agg(private.member_name(r.member_id), private.ms(r.sent_at)), '{}') from public.reminders r),
      'PiReq', (select case when coalesce(value, '') = '' then null else value::jsonb end from public.settings where key = 'pi_req'),
      'RcW', (select coalesce(jsonb_object_agg(r.payment_id, r.similar_to), '{}') from public.receipts r where coalesce(r.similar_to, '') <> ''));
    begin
      x := public.journal_view();
      d := d || jsonb_build_object('Acc', x || jsonb_build_object('rows',
             (select coalesce(jsonb_agg(jsonb_set(r, '{1}', to_jsonb(private.t_bd((r->>1)::timestamptz))) order by o), '[]')
                from jsonb_array_elements(x->'rows') with ordinality as q(r, o))));
    exception when others then d := d || jsonb_build_object('Acc', null);
    end;
  end if;

  if adm then
    d := d || jsonb_build_object(
      'Votes', (select coalesce(jsonb_agg(jsonb_build_array(v.poll_id, private.member_name(v.member_id), v.choice, private.t_bd(v.created_at)) order by v.created_at), '[]') from public.votes v),
      'FWa', (select coalesce(jsonb_agg(jsonb_build_array(private.member_name(f.member_id), f.month) order by f.voided_at), '[]')
              from public.fines f where f.voided_at is not null and f.year = y and f.month is not null),
      'Logins', (select coalesce(jsonb_agg(jsonb_build_array(private.t_bd(h.at), coalesce(p.username, ''), coalesce(p.display_name, ''), h.kind, coalesce(h.device, '')) order by h.at), '[]')
                 from public.login_history h left join public.profiles p on p.user_id = h.user_id where h.at > now() - interval '30 days'),
      'Srv', jsonb_build_object('ver', 'supabase', 'sha', '', 'prev', '', 'prevVer', '', 'fail', '', 'loader', false),
      'Tfa', jsonb_build_object('on', private.has_mfa(a.user_id), 'bk', 0, 'at', ''),
      'Users', (select coalesce(jsonb_agg(jsonb_build_array(p.display_name, p.username, p.role, case when p.active then 'চালু' else 'বন্ধ' end,
                  private.t_bd(p.last_seen), case when p.must_change_pw then '1' else '' end,
                  case when p.suspended_until > now() then jsonb_build_object('r', coalesce(p.suspend_reason, ''), 'until', private.sus_day(p.suspended_until),
                         'by', coalesce((select s.by_name from public.suspensions s where s.user_id = p.user_id and s.lifted_at is null order by s.at desc limit 1), ''))
                       else '""'::jsonb end,
                  (select count(*) from auth.sessions s where s.user_id = p.user_id), case when private.has_mfa(p.user_id) then 1 else 0 end)
                  order by p.created_at, p.username), '[]') from public.profiles p));
    begin
      d := d || jsonb_build_object('NfSent', (select coalesce(jsonb_agg(jsonb_build_array(n.id, private.t_bd(n.at), n.title, n.body, n.people, n.devices)), '[]') from public.nf_sent() n));
    exception when others then null;
    end;
    begin
      x := public.backup_status();
      d := d || jsonb_build_object('Backup', jsonb_build_object('last', private.t_bd(nullif(x->'last'->>'at', '')::timestamptz), 'url', '', 'auto', coalesce((x->>'on')::boolean, false),
               'n', coalesce((x->'last'->>'tables')::int, 0), 'daily', true, 'err', coalesce(x->'error'->>'msg', x->>'error', ''), 'info', x->'last' || jsonb_build_object('rc', coalesce((x->'last'->>'files')::int, 0))));
    exception when others then null;
    end;
    d := d || jsonb_build_object('Push', jsonb_build_object(
      'on', exists (select 1 from public.settings where key = 'fcm_cfg' and coalesce(value, '') <> ''),
      'sa', true, 'sched', true,
      'devices', (select count(*) from public.push_devices),
      'users', (select coalesce(jsonb_object_agg(p.username, c), '{}') from (select user_id, count(*) c from public.push_devices group by 1) z
                 join public.profiles p on p.user_id = z.user_id),
      'cfg', (select case when coalesce(value, '') = '' then null else value::jsonb end from public.settings where key = 'fcm_cfg'),
      'vapid', coalesce((select value from public.settings where key = 'fcm_vapid'), '')));
  end if;
  return d;
end $$;

-- অ্যাপের "settings" অংশ (পুরনো settings()-এর আকার)
create or replace function private.app_settings() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare y int := private.cur_year();
begin
  return jsonb_build_object(
    'est', coalesce(nullif(private.setting('est'), ''), '০২ | ২০২৫'),
    'slogan', coalesce(nullif(private.setting('slogan'), ''), 'ঐক্য • বিনিয়োগ • উন্নয়ন'),
    'msgr', coalesce(private.setting('msgr'), ''),
    'year', y,
    'jdl', private.ms(private.fn_dl(y, 0)),
    'ycp', false,
    'years', (select coalesce(jsonb_agg(distinct c.year order by c.year), '[]') from public.contributions c where c.year < y and c.year >= 2025),
    'spr', coalesce(nullif(private.setting('spr'), ''), '[]')::jsonb,
    'fr', jsonb_build_object((y - 1)::text, jsonb_build_object('k', 'n', 'v', 200), y::text, jsonb_build_object('k', 'n', 'v', 200),
                             (y + 1)::text, jsonb_build_object('k', 'n', 'v', 200)),
    'mnt', case when private.mnt_on() then private.mnt_msg() else null end,
    'nfl', case when coalesce(private.setting('nf_lock'), '') like '{%' then private.setting('nf_lock')::jsonb else '{}' end,
    'pay', jsonb_build_object('num', coalesce(private.setting('pay_num'), ''), 'type', coalesce(private.setting('pay_type'), ''),
                              'wa', coalesce(private.setting('pay_wa'), '')),
    'fcm', case when coalesce(private.setting('fcm_cfg'), '') = '' then null
                else jsonb_build_object('cfg', private.setting('fcm_cfg')::jsonb, 'vapid', coalesce(private.setting('fcm_vapid'), '')) end);
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.app_data() from public, anon;
grant execute on function public.app_data() to authenticated;
