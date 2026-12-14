-- =====================================================================
-- UIF → Supabase: বছর শেষ (সার্ভার 9.21-এর ycRun থেকে)
-- একটি লেনদেনেই পুরো কাজ: মাঝপথে ভুল হলে কিছুই বদলায় না (Sheets-এর মতো ধাপে ধাপে চালানোর দরকার নেই)।
-- বছরের রেকর্ড (চাঁদা, বিশেষ চাঁদা, পেমেন্ট, হস্তান্তর) year ঘরসহ টেবিলেই থাকে — সেটাই আর্কাইভ।
--  ১. সক্রিয় সদস্যের প্রতিটি মাসের বাকি চাঁদা → আগের বছরের বকেয়া (নিষ্ক্রিয়ের কিছুই যায় না; তাঁদের পুরোনো বাকি বকেয়াও বাদ)
--  ২. পূর্ববর্তী তহবিল += এ বছরের চাঁদা + বিশেষ চাঁদা + পরিশোধিত জরিমানা (হিসাব খাতায় আয় → তহবিল ভাউচার)
--  ৩. পরিশোধিত জরিমানা ও নিষ্ক্রিয়ের বাকি জরিমানা আর্কাইভে; সক্রিয়ের বাকি জরিমানা চলতি তালিকায় থাকে
--  ৪. নতুন বছর চালু; বন্ধের সময় রাখা হয় (জানুয়ারির শেষ সময় বাড়ানোর জন্য)
-- =====================================================================

-- অ্যাপের জন্য: বন্ধ করলে কী হবে (কিছু লেখে না)
create or replace function private.yc_plan() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare y int := private.cur_year(); m record; d private.due; lft int; arr jsonb := '[]'; arrt int := 0; c int; sp int; fp int;
begin
  for m in select id from public.members where active order by id loop
    for mo in 0 .. 11 loop
      d := private.mon_due(m.id, mo);
      lft := round(d.exp - d.paid);
      if lft > 0 then arr := arr || jsonb_build_object('member', m.id, 'month', mo, 'amount', lft); arrt := arrt + lft; end if;
    end loop;
  end loop;
  select coalesce(sum(amount), 0) into c from public.contributions where year = y;
  select coalesce(sum(amount), 0) into sp from public.special_contributions where year = y and voided_at is null;
  select coalesce(sum(amount), 0) into fp from public.fines where status = 'paid' and voided_at is null and closed_year is null;
  return jsonb_build_object('year', y, 'contrib', c, 'special', sp, 'fines', fp, 'added', c + sp + fp,
    'arrears', arr, 'arrN', jsonb_array_length(arr), 'arrT', arrt,
    'pending', (select count(*) from public.payments where status = 'pending'));
end $$;

create or replace function public.year_close_preview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a public.profiles := private.actor(); p jsonb;
begin
  perform private.need_admin(a);
  p := private.yc_plan();
  return p - 'arrears';
end $$;

create or replace function public.year_close(p_confirm_year int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.profiles := private.actor(); y int; p jsonb; x jsonb;
begin
  perform private.need_admin(a);
  select value::int into y from public.settings where key = 'year' for update;           -- একসাথে দুবার নয়
  if p_confirm_year is distinct from y then perform private.fail('নিশ্চিত করতে সঠিক বছর লিখুন'); end if;
  if exists (select 1 from public.payments where status = 'pending') then
    perform private.fail('আগে সব পেন্ডিং টাকার রিকোয়েস্ট যাচাই করুন');
  end if;
  perform private.fn_wait_run();                       -- যাচাই শেষ হওয়া অপেক্ষার জরিমানা বন্ধের আগেই হিসাব
  p := private.yc_plan();
  -- ১. বকেয়া: নিষ্ক্রিয়ের বাকি বকেয়া বাদ (০), তারপর সক্রিয়দের এ বছরের বাকি চাঁদা
  update public.arrears r set amount = 0,
         edits = edits || jsonb_build_object('at', now(), 'by', a.display_name, 'old', r.amount, 'new', 0, 'why', private.bn(y::text) || ' বছর শেষে — সদস্য নিষ্ক্রিয়')
   where r.status = 'due' and r.amount > 0 and exists (select 1 from public.members m where m.id = r.member_id and not m.active);
  for x in select * from jsonb_array_elements(p->'arrears') loop
    insert into public.arrears (member_id, year, month, amount, source)
    values (x->>'member', y, (x->>'month')::smallint, (x->>'amount')::int, private.bn(y::text) || ' বছর শেষ');
  end loop;
  -- ২. পূর্ববর্তী তহবিল
  insert into public.summary (key, value) values ('prev', (p->>'added')::int)
    on conflict (key) do update set value = public.summary.value + excluded.value;
  -- ৩. জরিমানা আর্কাইভ
  update public.fines f set closed_year = y
   where f.closed_year is null and f.voided_at is null
     and (f.status = 'paid' or exists (select 1 from public.members m where m.id = f.member_id and not m.active));
  -- ৪. নতুন বছর
  update public.settings set value = (y + 1)::text where key = 'year';
  insert into public.settings (key, value, is_public) values ('year_closed_at', private.clock()::text, true)
    on conflict (key) do update set value = excluded.value;
  delete from public.fine_wait;
  perform private.after_fin('year_close', private.bn(y::text) || ' · তহবিলে ' || private.tk((p->>'added')::int));
  perform private.notify(private.all_users(), '📅 নতুন বছর ' || private.bn((y + 1)::text),
    private.bn(y::text) || '-এর হিসাব বন্ধ হয়েছে। ' || private.tk((p->>'added')::int) || ' পূর্ববর্তী তহবিলে যোগ হয়েছে।' ||
    case when (p->>'arrN')::int > 0 then ' বাকি চাঁদা ' || private.tk((p->>'arrT')::int) || ' বকেয়া হিসেবে পরের বছরে গেছে।' else '' end, 'home', 'sys', a.user_id);
  return jsonb_build_object('year', y, 'added', (p->>'added')::int, 'arrN', (p->>'arrN')::int, 'arrT', (p->>'arrT')::int);
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.year_close(int), public.year_close_preview() from public, anon;
grant execute on function public.year_close(int), public.year_close_preview() to authenticated;
