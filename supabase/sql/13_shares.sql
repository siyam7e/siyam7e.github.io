-- =====================================================================
-- UIF → Supabase: নাম হস্তান্তর, নতুন নাম, সদস্যকে টাকা ফেরত (সার্ভার 9.21 থেকে)
-- সব কাজ শুধু অ্যাডমিন; প্রতিটির "আগে দেখুন" ফাংশন আছে, যা কিছু লেখে না।
-- =====================================================================

-- ===================== সাহায্যকারী =====================
-- পরের আইডি (M-07, X-03 …); হস্তান্তরে ছেড়ে যাওয়া সদস্যের আগের আইডিও ধরা হয়, যাতে বাতিলে ফেরত দেওয়া যায়
create or replace function private.next_id(p text) returns text language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtext('uif_member_id'));
  select coalesce(max(x), 0) + 1 into n from (
    select substring(id from '^' || p || '-(\d+)$')::int x from public.members
    union all select substring(donor_prev_id from '^' || p || '-(\d+)$')::int from public.transfers) z;
  return p || '-' || lpad(n::text, 2, '0');
end $$;

-- এখন (ঢাকা) চলতি বছরের কোন মাস পর্যন্ত: বছর পেরিয়ে গেলে ১১, শুরু না হলে −১
create or replace function private.month_max() returns int language sql stable security definer set search_path = '' as $$
  select case when extract(year from t) > private.cur_year() then 11 when extract(year from t) < private.cur_year() then -1
              else extract(month from t)::int - 1 end
    from (select private.clock() at time zone 'Asia/Dhaka' t) x $$;

create or replace function private.tr_pend(p_ids text[]) returns void language plpgsql stable security definer set search_path = '' as $$
declare nm text;
begin
  select m.name into nm from public.payments p join public.members m on m.id = p.member_id
   where p.member_id = any (p_ids) and p.status = 'pending' limit 1;
  if nm is not null then
    perform private.fail(nm || '-এর একটি টাকার রিকোয়েস্ট যাচাইয়ের অপেক্ষায় আছে — আগে যাচাই করুন (জমা হয়েছে / হয়নি), তারপর এই কাজ।');
  end if;
end $$;

-- সদস্যের লগইন চালু/বন্ধ (অ্যাডমিন বাদে); বন্ধ হলে সব ডিভাইস থেকে লগআউট
create or replace function private.set_login(p_member text, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  for u in update public.profiles set active = p_on where member_id = p_member and role <> 'admin' returning user_id loop
    if not p_on then perform private.kill_sessions(u, null, 'disabled'); end if;
  end loop;
end $$;

-- রেকর্ডে থাকা মোট জমা: সব বছরের মাসিক + বিশেষ চাঁদা ± হস্তান্তরিত জমা + নতুন নামের আগের বছরের অংশ
create or replace function private.deposit_of(p_member text) returns int language sql stable security definer set search_path = '' as $$
  select greatest(0, round(
      coalesce((select sum(amount) from public.contributions where member_id = p_member), 0)
    + coalesce((select sum(amount) from public.special_contributions where member_id = p_member and voided_at is null), 0)
    + coalesce((select sum(case when to_member = p_member then moved_amount else -moved_amount end) from public.transfers
                 where voided_at is null and (to_member = p_member or from_member = p_member)), 0)
    + coalesce((select sum(prev_years) from public.new_shares where member_id = p_member), 0)))::int $$;

-- শুরু থেকে আদায় হওয়া নিট লাভ: বিনিয়োগের লাভ + অন্যান্য আয় + পরিশোধিত জরিমানা − ব্যয় (সদস্যকে ফেরত বাদে) − আগে দেওয়া লাভ
create or replace function private.net_profit() returns int language sql stable security definer set search_path = '' as $$
  select round(
      coalesce((select sum(case when key = 'profit' then value when key in ('tax','irr') then -value else 0 end) from public.summary), 0)
    + coalesce((select sum(case when type = 'in' then amount when type = 'out' and trim(category) <> 'সদস্যকে ফেরত' then -amount else 0 end)
                  from public.ledger where voided_at is null), 0)
    + coalesce((select sum(amount) from public.fines where status = 'paid' and voided_at is null), 0)
    - coalesce((select sum(profit) from public.refunds), 0))::int $$;

-- লাভের অংশ দেওয়া শুরু: ১-২-২০২৭ (ঢাকা) — এর আগে ২ বছর লাভ না দেওয়ার নিয়ম
create or replace function private.pf_from() returns timestamptz language sql immutable set search_path = '' as $$
  select '2027-01-31 18:00:00+00'::timestamptz $$;

-- অ্যাপের "ফাউন্ডেশনে আমার অংশ": সক্রিয় সদস্যদের জমা, মোট, নিট লাভ, লাভ কবে থেকে
create or replace function public.share_view() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a public.profiles := private.actor(); d jsonb;
begin
  select coalesce(jsonb_object_agg(id, private.deposit_of(id)), '{}') into d from public.members where active;
  return jsonb_build_object('dep', d, 'tot', (select coalesce(sum(value::int), 0) from jsonb_each_text(d)),
                            'np', private.net_profit(), 'from', private.pf_from());
end $$;

-- ===================== নাম হস্তান্তর =====================
-- হিসাব শুধু (কিছু লেখে না)। p_to: বর্তমান সদস্যের আইডি, অথবা p_new = true হলে নতুন সদস্যের নাম
create or replace function private.tr_plan(p_from text, p_to text, p_new boolean, p_shares numeric, p_month int, p_reason text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare y int := private.cur_year(); why text := trim(coalesce(p_reason, '')); k numeric := round(coalesce(p_shares, 0) * 2) / 2;
        mx int := private.month_max(); f public.members; t public.members; s numeric; mins numeric; lft numeric; is_full boolean;
        d private.due; per int; keep int; im jsonb := '[]'; ima jsonb := '[]'; inh int := 0; pre jsonb := '[]'; prea jsonb := '[]'; pret int := 0;
        fl jsonb := '[]'; fo int := 0; fn int := 0; ar jsonb := '[]'; amv int := 0; r record; n int; mv int; tname text := trim(coalesce(p_to, ''));
begin
  if length(why) < 3 then perform private.fail('হস্তান্তরের কারণ লিখুন (কমপক্ষে ৩ অক্ষর)'); end if;
  if coalesce(p_from, '') = '' or tname = '' then perform private.fail('দাতা ও গ্রহীতা দুজনকেই বাছাই করুন'); end if;
  if not p_new and p_from = tname then perform private.fail('একই সদস্যকে হস্তান্তর করা যায় না'); end if;
  if k < 0.5 then perform private.fail('নাম সংখ্যা সঠিক নয়'); end if;
  if p_month is null or p_month < 0 or p_month > mx then perform private.fail('মাস সঠিক নয় (চলতি বছরের এ মাস পর্যন্ত)'); end if;
  select * into f from public.members where id = p_from;
  if not found then perform private.fail('দাতা সদস্য পাওয়া যায়নি'); end if;
  if not f.active then perform private.fail('দাতা সদস্য নিষ্ক্রিয়'); end if;
  s := f.shares; mins := s;
  for j in p_month .. 11 loop mins := least(mins, private.shares_at(p_from, y, j)); end loop;
  if k > mins then perform private.fail('দাতার ' || private.bn(trim_scale(mins)::text) || 'টির বেশি নাম নেই (সেই মাস থেকে)'); end if;
  if p_new then
    if exists (select 1 from public.members where name = tname or tname = any (former_names)) then
      perform private.fail('এই নামে সদস্য আছে — "বর্তমান সদস্য" বাছুন');
    end if;
    perform private.tr_pend(array[p_from]);
  else
    select * into t from public.members where id = tname;
    if not found then perform private.fail('গ্রহীতা সদস্য পাওয়া যায়নি'); end if;
    if not t.active then perform private.fail('গ্রহীতা সদস্য নিষ্ক্রিয় — নিষ্ক্রিয় সদস্য আর সক্রিয় হন না'); end if;
    perform private.tr_pend(array[p_from, tname]);
  end if;
  lft := s - k; is_full := lft = 0;
  -- আগের মাসগুলোর বাকি চাঁদা: হস্তান্তর করা নামের অংশ গ্রহীতার দায়ে
  for j in 0 .. p_month - 1 loop
    d := private.mon_due(p_from, j);
    if d.paid >= d.exp then continue; end if;
    if d.s < k then perform private.fail(private.mon_full(j) || ' মাসে দাতার ' || private.bn(trim_scale(d.s)::text) || 'টি নাম ছিল — ' || private.bn(trim_scale(k)::text) || 'টির বাকি চাঁদা সরানো যায় না। হস্তান্তরের মাস বদলান।'); end if;
    per := 1000 + d.rate; keep := round((d.s - k) * per);
    if d.paid > keep then perform private.fail(private.mon_full(j) || ' মাসে দাতার আংশিক চাঁদা জমা আছে (' || private.tk(d.paid) || ' / ' || private.tk(d.exp) || ') — আগে মাসটি ঠিক করুন, তারপর হস্তান্তর।'); end if;
    im := im || to_jsonb(j); ima := ima || to_jsonb(round(k * per)::int); inh := inh + round(k * per);
  end loop;
  -- হস্তান্তরের মাস ও পরের মাস: দাতা পুরো চাঁদা আগেই দিয়ে থাকলে সেই টাকা গ্রহীতার জমা
  for j in p_month .. 11 loop
    d := private.mon_due(p_from, j);
    if d.paid <= 0 then continue; end if;
    per := 1000 + d.rate; keep := round((d.s - k) * per);
    if d.paid <= keep then continue; end if;
    if d.paid < d.exp then perform private.fail(private.mon_full(j) || ' মাসে দাতার আংশিক চাঁদা জমা আছে (' || private.tk(d.paid) || ' / ' || private.tk(d.exp) || ') — আগে মাসটি ঠিক করুন, তারপর হস্তান্তর।'); end if;
    pre := pre || to_jsonb(j); prea := prea || to_jsonb(round(k * per)::int); pret := pret + round(k * per);
  end loop;
  -- দাতার বাকি জরিমানা বাকি নামের অনুপাতে (সব নাম দিলে সব মাফ)
  for r in select id, amount, month from public.fines where member_id = p_from and status = 'due' and voided_at is null and closed_year is null and amount > 0 order by created_at loop
    n := case when is_full then 0 else round(r.amount * lft / s) end;
    fl := fl || jsonb_build_object('id', r.id, 'o', r.amount, 'n', n); fo := fo + r.amount; fn := fn + n;
  end loop;
  -- আগের বছরের বকেয়া চাঁদা একই অনুপাতে গ্রহীতার নামে
  for r in select id, amount, year, month, origin from public.arrears where member_id = p_from and status = 'due' and amount > 0 order by year, month loop
    mv := case when is_full then r.amount else round(r.amount * k / s) end;
    if mv <= 0 then continue; end if;
    ar := ar || jsonb_build_object('id', r.id, 'o', r.amount, 'n', r.amount - mv, 'mv', mv, 'y', r.year, 'm', r.month, 'org', coalesce(nullif(r.origin, ''), p_from));
    amv := amv + mv;
  end loop;
  return jsonb_build_object('from', p_from, 'to', tname, 'new', p_new, 'k', k, 'm', p_month, 'y', y, 'why', left(why, 200), 'S', s,
    'full', is_full, 'dep', round(private.deposit_of(p_from) * k / s)::int,
    'im', im, 'imAmt', ima, 'inh', inh, 'pre', pre, 'preAmt', prea, 'preT', pret,
    'fines', fl, 'fOld', fo, 'fNew', fn, 'ar', ar, 'aMv', amv);
end $$;

create or replace function public.transfer_preview(p_from text, p_to text, p_new boolean, p_shares numeric, p_month int, p_reason text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a public.profiles := private.actor(); p jsonb;
begin
  perform private.need_admin(a);
  p := private.tr_plan(p_from, p_to, p_new, p_shares, p_month, p_reason);
  return p - 'fines' - 'ar' || jsonb_build_object('nF', jsonb_array_length(p->'fines'), 'nA', jsonb_array_length(p->'ar'));
end $$;

create or replace function public.transfer_add(p_from text, p_to text, p_new boolean, p_shares numeric, p_month int, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); p jsonb; tid text; fid text := p_from; toid text; old_id text := ''; k numeric;
        x jsonb; fu jsonb := '[]'; au jsonb := '[]'; rid text; wv text; fnm text; tnm text; msg text; fx text; tx text; px text;
begin
  perform private.need_admin(a);
  p := private.tr_plan(p_from, p_to, p_new, p_shares, p_month, p_reason);
  k := (p->>'k')::numeric;
  perform pg_advisory_xact_lock(hashtext('uif_transfer'));
  select 'T-' || lpad((count(*) + 1)::text, 3, '0') into tid from public.transfers;
  wv := 'শেয়ার হস্তান্তরে মাফ (' || tid || ')';
  select name into fnm from public.members where id = p_from;
  -- নাম সংখ্যা
  update public.members set shares = shares - k where id = p_from;
  if p_new then
    toid := private.next_id('M'); tnm := p->>'to';
    insert into public.members (id, name, shares) values (toid, tnm, k);
  else
    toid := p->>'to'; update public.members set shares = shares + k where id = toid returning name into tnm;
  end if;
  -- দাতার বাকি জরিমানা: কমানো, বা পুরো মাফ
  for x in select * from jsonb_array_elements(p->'fines') loop
    if (x->>'n')::int > 0 then
      update public.fines set amount = (x->>'n')::int,
             reason = left(case when reason <> '' then reason || ' · ' else '' end || 'হস্তান্তরে কমেছে ' || private.tk((x->>'o')::int) || ' → ' || private.tk((x->>'n')::int) || ' (' || tid || ')', 200)
       where id = x->>'id';
      fu := fu || jsonb_build_object('id', x->>'id', 'o', (x->>'o')::int, 'n', (x->>'n')::int);
    else
      update public.fines set voided_at = now(), voided_by = a.display_name, void_reason = wv where id = x->>'id';
      fu := fu || jsonb_build_object('id', x->>'id', 'o', (x->>'o')::int, 'n', 0, 'v', 1);
    end if;
  end loop;
  -- আগের বছরের বকেয়া: গ্রহীতার নামে নতুন সারি, দাতার সারি কমে (০ = সরে গেছে)
  for x in select * from jsonb_array_elements(p->'ar') loop
    insert into public.arrears (member_id, year, month, amount, source, origin)
    values (toid, (x->>'y')::int, (x->>'m')::smallint, (x->>'mv')::int, 'হস্তান্তর ' || tid || ' — ' || fnm || ' থেকে', x->>'org')
    returning id into rid;
    update public.arrears set amount = (x->>'n')::int,
           edits = edits || jsonb_build_object('at', now(), 'by', a.display_name, 'old', (x->>'o')::int, 'new', (x->>'n')::int, 'why', 'হস্তান্তর ' || tid || ' — ' || tnm || '-এর নামে গেছে')
     where id = x->>'id';
    au := au || jsonb_build_object('id', x->>'id', 'o', (x->>'o')::int, 'n', (x->>'n')::int, 'r', rid, 'mv', (x->>'mv')::int);
  end loop;
  -- সব নাম দিলে প্রাক্তন সদস্য: নিষ্ক্রিয়, লগইন বন্ধ, X-আইডি (সব টেবিলে আইডি নিজে বদলায়)
  if (p->>'full')::boolean then
    update public.members set active = false where id = p_from;
    perform private.set_login(p_from, false);
    old_id := p_from; fid := private.next_id('X');
    update public.members set id = fid where id = p_from;
  end if;
  insert into public.transfers (id, entry_date, year, month, from_member, to_member, shares, moved_amount, reason, new_member, donor_prev_id,
                                recv_due_months, fine_changes, donor_paid_months, created_by)
  values (tid, (private.clock() at time zone 'Asia/Dhaka')::date, (p->>'y')::int, (p->>'m')::smallint, fid, toid, k, (p->>'dep')::int, p->>'why',
          p_new, old_id, p->'im', case when fu = '[]' and au = '[]' then '{}' else jsonb_build_object('f', fu, 'a', au) end, p->'pre', a.display_name);
  msg := fnm || ' → ' || tnm || ': ' || private.bn(trim_scale(k)::text) || 'টি নাম (' || private.mon_full((p->>'m')::int) || ' থেকে)। জমা ' || private.tk((p->>'dep')::int) || ' নতুন মালিকের হিসাবে।';
  fx := case when (p->>'fOld')::int > (p->>'fNew')::int then ' আপনার বাকি জরিমানা ' || private.tk((p->>'fOld')::int) || ' → ' || private.tk((p->>'fNew')::int) ||
             ' (মাফ ' || private.tk((p->>'fOld')::int - (p->>'fNew')::int) || ')।' else '' end;
  tx := case when (p->>'inh')::int + (p->>'aMv')::int > 0 then ' হস্তান্তর করা নামের আগের বাকি চাঁদা ' || private.tk((p->>'inh')::int + (p->>'aMv')::int) ||
             ' আপনার দায়ে এসেছে — এর জন্য জরিমানা হবে না।' else '' end;
  px := case when jsonb_array_length(p->'pre') > 0 then ' ' || (select string_agg(private.mon_full(v::int), ', ') from jsonb_array_elements_text(p->'pre') v) ||
             ' মাসের চাঁদা দাতা আগেই দিয়েছেন — এই নামের সেই টাকা আপনার জমায় গণ্য, আবার দিতে হবে না।' else '' end;
  perform private.notify(private.users_of(array[fid]), '🔁 শেয়ার হস্তান্তর', msg || fx, 'mem', 'msg');
  perform private.notify(private.users_of(array[toid]), '🔁 শেয়ার হস্তান্তর', msg || px || tx, 'mem', 'msg');
  return jsonb_build_object('id', tid, 'to', toid, 'dep', (p->>'dep')::int, 'pre', p->'pre', 'former', (p->>'full')::boolean,
                            'fOld', (p->>'fOld')::int, 'fNew', (p->>'fNew')::int, 'inh', (p->>'inh')::int, 'aMv', (p->>'aMv')::int);
end $$;

-- বাতিল: সব আগের মতো (শেষেরটা আগে; মাঝে টাকা পরিশোধ বা বদল হলে বাতিল হয় না)
create or replace function public.transfer_void(p_id text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); why text := private.need_reason(p_reason); t public.transfers; ts numeric; x jsonb;
        uf jsonb; ua jsonb; d private.due; fr public.fines; ar public.arrears; fid text; toid text; fnm text; tnm text; j int; empty boolean;
begin
  perform private.need_admin(a);
  select * into t from public.transfers where id = p_id for update;
  if not found then perform private.fail('হস্তান্তর পাওয়া যায়নি'); end if;
  if t.voided_at is not null then perform private.fail('এটি আগেই বাতিল হয়েছে'); end if;
  if t.year <> private.cur_year() then perform private.fail('পুরোনো বছরের হস্তান্তর বাতিল করা যায় না'); end if;
  if exists (select 1 from public.transfers where voided_at is null and created_at > t.created_at) then
    perform private.fail('আগে পরের হস্তান্তরগুলো বাতিল করুন (শেষেরটা আগে)');
  end if;
  fid := t.from_member; toid := t.to_member;
  if exists (select 1 from public.refunds where member_id in (fid, toid)) then
    perform private.fail('এই হস্তান্তরের একজন সদস্যকে টাকা ফেরত দেওয়া হয়েছে — বাতিল করা যায় না');
  end if;
  select shares, name into ts, tnm from public.members where id = toid;
  select name into fnm from public.members where id = fid;
  if ts < t.shares then perform private.fail('গ্রহীতার কাছে এখন ' || private.bn(trim_scale(ts)::text) || 'টি নাম — বাতিল করা যাচ্ছে না'); end if;
  uf := coalesce(t.fine_changes->'f', '[]'); ua := coalesce(t.fine_changes->'a', '[]');
  -- আগে সব যাচাই, তারপর লেখা
  if jsonb_array_length(t.recv_due_months) > 0 or jsonb_array_length(uf) > 0 or jsonb_array_length(ua) > 0 then
    perform private.tr_pend(array[fid, toid]);
  end if;
  for j in select v::int from jsonb_array_elements_text(t.recv_due_months) v loop
    d := private.mon_due(toid, j);
    if d.paid > round((d.s - t.shares) * (1000 + d.rate)) then
      perform private.fail(tnm || ' ' || private.mon_full(j) || ' মাসের হস্তান্তর করা চাঁদা দিয়ে ফেলেছেন — বাতিল করা যাবে না');
    end if;
  end loop;
  for x in select * from jsonb_array_elements(uf) loop
    select * into fr from public.fines where id = x->>'id';
    if (x->>'v') is not null then
      if exists (select 1 from public.fines where member_id = fr.member_id and year = fr.year and month = fr.month and voided_at is null and fr.month is not null) then
        perform private.fail(fnm || '-এর ' || private.mon_full(fr.month) || ' মাসে এখন আরেকটি জরিমানা আছে — বাতিল করা যাবে না');
      end if;
    elsif fr.id is null or fr.voided_at is not null or fr.status = 'paid' or fr.amount <> (x->>'n')::int then
      perform private.fail(fnm || '-এর একটি জরিমানা হস্তান্তরের পর পরিশোধ বা বদল হয়েছে — বাতিল করা যাবে না');
    end if;
  end loop;
  for x in select * from jsonb_array_elements(ua) loop
    select * into ar from public.arrears where id = x->>'r';
    if ar.id is null or ar.status = 'paid' or ar.amount <> (x->>'mv')::int then
      perform private.fail(tnm || '-এর নামে যাওয়া আগের বছরের বকেয়া পরিশোধ বা বদল হয়েছে — বাতিল করা যাবে না');
    end if;
    select * into ar from public.arrears where id = x->>'id';
    if ar.id is null or ar.status = 'paid' or ar.amount <> (x->>'n')::int then
      perform private.fail(fnm || '-এর আগের বছরের বকেয়া হস্তান্তরের পর পরিশোধ বা বদল হয়েছে — বাতিল করা যাবে না');
    end if;
  end loop;
  -- জরিমানা ফেরত
  for x in select * from jsonb_array_elements(uf) loop
    if (x->>'v') is not null then
      update public.fines set voided_at = null, voided_by = null, void_reason = null,
             reason = left(case when reason <> '' then reason || ' · ' else '' end || 'হস্তান্তর বাতিলে ফেরত (' || t.id || ')', 200) where id = x->>'id';
    else
      update public.fines set amount = (x->>'o')::int,
             reason = left(case when reason <> '' then reason || ' · ' else '' end || 'হস্তান্তর বাতিলে আগের টাকা (' || t.id || ')', 200) where id = x->>'id';
    end if;
  end loop;
  -- বকেয়া ফেরত: গ্রহীতার সারি মোছা (কোনো রিকোয়েস্টে না থাকলে; থাকলে ০), দাতার আগের টাকা
  for x in select * from jsonb_array_elements(ua) loop
    if exists (select 1 from public.payments where arrears_id = x->>'r') then
      update public.arrears set amount = 0, edits = edits || jsonb_build_object('at', now(), 'by', a.display_name, 'old', (x->>'mv')::int, 'new', 0, 'why', 'হস্তান্তর বাতিল (' || t.id || ')') where id = x->>'r';
    else delete from public.arrears where id = x->>'r'; end if;
    update public.arrears set amount = (x->>'o')::int,
           edits = edits || jsonb_build_object('at', now(), 'by', a.display_name, 'old', (x->>'n')::int, 'new', (x->>'o')::int, 'why', 'হস্তান্তর বাতিল (' || t.id || ')')
     where id = x->>'id';
  end loop;
  -- দাতাকে ফেরত (সব নাম দিয়ে থাকলে আগের আইডি ও লগইন ফেরে)
  update public.members set shares = shares + t.shares where id = fid;
  if t.donor_prev_id <> '' then
    update public.members set id = t.donor_prev_id, active = true where id = fid;
    fid := t.donor_prev_id;
    perform private.set_login(fid, true);
  end if;
  -- গ্রহীতা: নাম কমে; সব চলে গেলে নিষ্ক্রিয়
  empty := t.new_member and ts = t.shares
       and not exists (select 1 from public.contributions where member_id = toid)
       and not exists (select 1 from public.fines where member_id = toid)
       and not exists (select 1 from public.special_contributions where member_id = toid)
       and not exists (select 1 from public.payments where member_id = toid);
  update public.members set shares = shares - t.shares, active = case when shares - t.shares = 0 then false else active end where id = toid;
  if ts = t.shares then perform private.set_login(toid, false); end if;
  update public.transfers set voided_at = now(), voided_by = a.display_name, void_reason = why where id = t.id;
  -- হস্তান্তরেই তৈরি হওয়া, কোনো টাকার রেকর্ড নেই এমন নতুন সদস্য তালিকা থেকে সরে (হস্তান্তরের রেকর্ডে নাম থাকে)
  if empty then update public.members set name = name || ' (বাতিল ' || t.id || ')' where id = toid; end if;
  perform private.notify(private.users_of(array[fid, toid]), '↩️ হস্তান্তর বাতিল',
    fnm || ' → ' || tnm || ': ' || private.bn(trim_scale(t.shares)::text) || 'টি নাম — বাতিল হয়েছে।' ||
    case when jsonb_array_length(uf) + jsonb_array_length(ua) + jsonb_array_length(t.recv_due_months) > 0 then ' জরিমানা ও বকেয়া আগের মতো।' else '' end, 'mem', 'msg');
end $$;

-- ===================== সদস্যকে টাকা ফেরত দিয়ে নিষ্ক্রিয় =====================
-- ফেরত = রেকর্ডে থাকা মোট জমা + লাভের অংশ (১-২-২০২৭ থেকে; নিট লাভ × নিজের জমা / সবার জমা)। বাকি চাঁদা/জরিমানা কাটা হয় না
create or replace function private.lv_calc(p_member text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.members; dep int; np int; tot int; pon boolean := private.clock() >= private.pf_from(); pf int; pk jsonb; waived int := 0; c numeric; b numeric;
begin
  select * into m from public.members where id = p_member;
  if not found then perform private.fail('সদস্য পাওয়া যায়নি'); end if;
  if exists (select 1 from public.refunds where member_id = p_member) then perform private.fail(m.name || '-কে আগেই ফেরত দেওয়া হয়েছে'); end if;
  perform private.tr_pend(array[p_member]);
  dep := private.deposit_of(p_member); np := private.net_profit();
  select coalesce(sum(private.deposit_of(id)), 0) into tot from public.members where active or id = p_member;
  pf := case when pon and np > 0 and tot > 0 then round(np::numeric * dep / tot) else 0 end;
  if m.active then pk := private.pk_calc(p_member); end if;
  select coalesce(sum((x->>'amount')::int), 0) into waived from jsonb_array_elements(coalesce(pk, '[]')) x;
  select bal into c from private.j_book() where code = '1100'; b := private.bank_bal();
  return jsonb_build_object('member', p_member, 'name', m.name, 'dep', dep, 'pf', pf, 'total', dep + pf, 'np', np, 'tot', tot,
    'pfOn', pon, 'waived', waived, 'inact', not m.active, 'avail', jsonb_build_object('hand', round(c - b), 'bank', round(b)));
end $$;

create or replace function public.refund_preview(p_member text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin perform private.need_admin(a); return private.lv_calc(p_member); end $$;

-- p_total = অ্যাপে দেখানো মোট (হিসাব বদলে গেলে থামে); p_src = hand | bank
create or replace function public.member_leave(p_member text, p_src text, p_total int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); x jsonb; tot int; av numeric; lid text; rid text; src text := coalesce(p_src, '');
begin
  perform private.need_admin(a);
  perform pg_advisory_xact_lock(hashtext('uif_bank_deposit'));
  x := private.lv_calc(p_member); tot := (x->>'total')::int;
  if src not in ('hand','bank') then perform private.fail('টাকা কোথা থেকে দেওয়া হলো বাছাই করুন (হাত / ব্যাংক)'); end if;
  if coalesce(p_total, -1) <> tot then perform private.fail('হিসাব বদলেছে — আবার দেখে নিশ্চিত করুন (এখন মোট ' || private.tk(tot) || ')'); end if;
  av := (x->'avail'->>src)::numeric;
  if tot > av then perform private.fail(case when src = 'bank' then 'ব্যাংকে' else 'হাতে' end || ' আছে ' || private.tk(av) || ' — ' || private.tk(tot) || ' ফেরত দেওয়া যায় না'); end if;
  if tot > 0 then
    insert into public.ledger (entry_date, type, category, amount, from_acc, note, created_by)
    values (private.today_bd(), 'out', 'সদস্যকে ফেরত', tot, src,
            left(x->>'name' || ': জমা ' || private.tk((x->>'dep')::int) || case when (x->>'pf')::int > 0 then ' + লাভ ' || private.tk((x->>'pf')::int) else '' end, 200), a.display_name)
    returning id into lid;
  end if;
  insert into public.refunds (entry_date, member_id, deposit, profit, total, paid_from, ledger_id, created_by)
  values ((private.clock() at time zone 'Asia/Dhaka')::date, p_member, (x->>'dep')::int, (x->>'pf')::int, tot, src, lid, a.display_name)
  returning id into rid;
  update public.members set active = false, left_on = (private.clock() at time zone 'Asia/Dhaka')::date where id = p_member;
  perform private.set_login(p_member, false);
  perform private.notify(private.admin_users(), '👋 সদস্যকে ফেরত', (x->>'name') || '-কে ' || private.tk(tot) || ' ফেরত দিয়ে নিষ্ক্রিয় করা হয়েছে (' ||
    case when src = 'bank' then 'ব্যাংক' else 'হাত' end || ' থেকে)', 'mem', 'msg', a.user_id);
  perform private.after_fin('mem_leave', (x->>'name') || ' · ' || private.tk(tot) || ' · ' || case when src = 'bank' then 'ব্যাংক' else 'হাত' end || ' থেকে');
  return jsonb_build_object('id', rid, 'total', tot);
end $$;

-- ===================== নতুন নাম যোগ =====================
-- শুরু (ফেব্রুয়ারি ২০২৫) থেকে এ মাস পর্যন্ত প্রতি নামে মাসিক ১,০০০ ৳ + সে মাসের বিশেষ চাঁদা একসাথে।
-- আগের বছরগুলোর অংশ → পূর্ববর্তী তহবিল; চলতি বছরের অংশ → মাসের চাঁদা ও বিশেষ চাঁদা। p_member: আইডি, বা p_new হলে নতুন নাম
create or replace function private.ns_plan(p_member text, p_new boolean, p_shares numeric) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare nm text := trim(coalesce(p_member, '')); k numeric := round(coalesce(p_shares, 0) * 2) / 2; m public.members;
        y int := private.cur_year(); mx int := private.month_max(); past numeric := 0; cur jsonb := '[]'; ct numeric := 0; r int;
begin
  if nm = '' then perform private.fail(case when p_new then 'নতুন সদস্যের নাম লিখুন' else 'সদস্য বাছাই করুন' end); end if;
  if k < 0.5 or k > 50 then perform private.fail('নাম সংখ্যা সঠিক নয়'); end if;
  if p_new then
    if exists (select 1 from public.members where name = nm or nm = any (former_names)) then perform private.fail('এই নামে সদস্য আগেই আছে'); end if;
  else
    select * into m from public.members where id = nm;
    if not found then perform private.fail('সদস্য পাওয়া যায়নি'); end if;
    if not m.active then perform private.fail('নিষ্ক্রিয় সদস্যের নামে যোগ হয় না — নতুন সদস্য হিসেবে যোগ করুন'); end if;
    perform private.tr_pend(array[nm]);
  end if;
  if mx < 0 then perform private.fail('চলতি বছর এখনো শুরু হয়নি'); end if;
  for yy in 2025 .. y - 1 loop
    for mm in case when yy = 2025 then 1 else 0 end .. 11 loop past := past + (1000 + private.sp_rate(yy, mm)) * k; end loop;
  end loop;
  for mm in 0 .. mx loop
    r := private.sp_rate(y, mm);
    cur := cur || jsonb_build_object('m', mm, 'reg', round(1000 * k)::int, 'sp', round(r * k)::int);
    ct := ct + 1000 * k + r * k;
  end loop;
  return jsonb_build_object('member', nm, 'name', coalesce(m.name, nm), 'new', p_new, 'shares', k, 'past', round(past)::int, 'cur', cur,
    'curT', round(ct)::int, 'total', round(past)::int + round(ct)::int, 'year', y, 'upto', mx, 'have', coalesce(m.shares, 0));
end $$;

create or replace function public.new_shares_preview(p_member text, p_new boolean, p_shares numeric) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.profiles := private.actor();
begin perform private.need_admin(a); return private.ns_plan(p_member, p_new, p_shares); end $$;

create or replace function public.new_shares_add(p_member text, p_new boolean, p_shares numeric, p_src text, p_total int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); p jsonb; mid text; nid text; x jsonb; y int := private.cur_year(); src text := coalesce(p_src, ''); k numeric;
begin
  perform private.need_admin(a);
  p := private.ns_plan(p_member, p_new, p_shares); k := (p->>'shares')::numeric;
  if src not in ('hand','bank') then perform private.fail('টাকা কোথায় এসেছে বাছাই করুন (হাতে / ব্যাংকে)'); end if;
  if coalesce(p_total, -1) <> (p->>'total')::int then perform private.fail('হিসাব বদলেছে — আবার দেখে নিশ্চিত করুন (এখন মোট ' || private.tk((p->>'total')::int) || ')'); end if;
  if p_new then
    mid := private.next_id('M');
    insert into public.members (id, name, shares) values (mid, p->>'member', k);
  else
    mid := p->>'member'; update public.members set shares = shares + k where id = mid;
  end if;
  nid := 'N' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  for x in select * from jsonb_array_elements(p->'cur') loop
    insert into public.contributions values (mid, y, (x->>'m')::int, (x->>'reg')::int)
      on conflict (member_id, year, month) do update set amount = public.contributions.amount + excluded.amount;
    if (x->>'sp')::int > 0 then
      insert into public.special_contributions (member_id, year, month, amount, note, source, created_by)
      values (mid, y, (x->>'m')::int, (x->>'sp')::int, 'নতুন নাম (' || private.bn(trim_scale(k)::text) || 'টি) — ' || private.mon_full((x->>'m')::int) || ' মাসের বিশেষ চাঁদা',
              'নতুন নাম ' || nid, a.display_name);
    end if;
  end loop;
  if (p->>'past')::int > 0 then
    insert into public.summary (key, value) values ('prev', (p->>'past')::int)
      on conflict (key) do update set value = public.summary.value + excluded.value;
  end if;
  if src = 'bank' and (p->>'total')::int > 0 then
    insert into public.ledger (entry_date, type, category, amount, from_acc, to_acc, note, created_by)
    values (private.today_bd(), 'tr', 'নতুন নাম', (p->>'total')::int, 'hand', 'bank',
            left((p->>'name') || ': নতুন নামের টাকা সরাসরি ব্যাংকে (' || nid || ')', 200), a.display_name);
  end if;
  insert into public.new_shares (id, entry_date, member_id, shares, prev_years, this_year, total, received_in, created_by)
  values (nid, (private.clock() at time zone 'Asia/Dhaka')::date, mid, k, (p->>'past')::int, (p->>'curT')::int, (p->>'total')::int, src, a.display_name);
  perform private.notify(private.users_of(array[mid]), '🆕 নতুন নাম যোগ', case when p_new then 'স্বাগতম! ' else '' end || private.bn(trim_scale(k)::text) ||
    'টি নাম যোগ হয়েছে — শুরু থেকে এ মাস পর্যন্ত ' || private.tk((p->>'total')::int) || ' জমা। পরের মাস থেকে নিয়মিত চাঁদা।', 'pay', 'pay', a.user_id);
  perform private.after_fin('ns_add', (p->>'name') || ' · ' || private.bn(trim_scale(k)::text) || 'টি নাম');
  return jsonb_build_object('id', nid, 'member', mid, 'total', (p->>'total')::int);
end $$;

-- ---------- অনুমতি ----------
revoke all on all functions in schema private from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array[
    'public.share_view()',
    'public.transfer_preview(text, text, boolean, numeric, int, text)', 'public.transfer_add(text, text, boolean, numeric, int, text)',
    'public.transfer_void(text, text)', 'public.refund_preview(text)', 'public.member_leave(text, text, int)',
    'public.new_shares_preview(text, boolean, numeric)', 'public.new_shares_add(text, boolean, numeric, text, int)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;
