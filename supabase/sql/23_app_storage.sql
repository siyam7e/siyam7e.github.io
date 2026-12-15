-- ============================================================================
-- 23: ছবি ও রশিদ: Storage-এর নিয়ম (22-এর পরে চালাতে হবে)
--   photos/<member_id>.jpg               সদস্যের ছবি। লগইন করা সবাই দেখেন; নিজেরটাই শুধু আপলোড/বদল।
--                                        মোছা হয় সার্ভারে (app_call photo_del → storage_trash)।
--   receipts/<member_id>/<32 hex>.jpg    ব্যাংক রশিদ। নিজের ফোল্ডারে শুধু নতুন ফাইল; বদল/মোছা নয়।
--                                        দেখেন: নিজে, ক্যাশিয়ার/অ্যাডমিন; ব্যাংক জমার (BD-…) রশিদ সবাই।
--   রশিদের সারি (public.receipts) ঢোকার আগে ট্রিগার দেখে: পথটি নিজের ফোল্ডারের, ফাইলটি সত্যিই
--   এই ব্যবহারকারী আপলোড করেছেন, আর আগে কোনো রশিদে ব্যবহার হয়নি। আকার নেওয়া হয় Storage থেকে।
-- ============================================================================

-- রশিদের ছবি দেখার অনুমতি (Storage-এর নিয়মে ব্যবহার হয়)
create or replace function public.rc_visible(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.can_read() and (
       public.is_staff()
    or split_part(p_path, '/', 1) = public.my_member_id()
    or exists (select 1 from public.receipts r where r.path = p_path and r.payment_id like 'BD-%'))
$$;
revoke all on function public.rc_visible(text) from public, anon;
grant execute on function public.rc_visible(text) to authenticated;

-- ---------- Storage নিয়ম ----------
drop policy if exists uif_photo_read on storage.objects;
drop policy if exists uif_photo_ins  on storage.objects;
drop policy if exists uif_photo_upd  on storage.objects;
drop policy if exists uif_rc_read    on storage.objects;
drop policy if exists uif_rc_ins     on storage.objects;

create policy uif_photo_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.can_read());
create policy uif_photo_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.my_member_id() is not null and name = public.my_member_id() || '.jpg');
create policy uif_photo_upd on storage.objects for update to authenticated
  using      (bucket_id = 'photos' and public.my_member_id() is not null and name = public.my_member_id() || '.jpg')
  with check (bucket_id = 'photos' and public.my_member_id() is not null and name = public.my_member_id() || '.jpg');

create policy uif_rc_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.rc_visible(name));
create policy uif_rc_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.my_member_id() is not null
              and name ~ '^[^/]+/[0-9a-f]{32}\.jpg$' and split_part(name, '/', 1) = public.my_member_id());

-- ---------- রশিদের সারি ঢোকার আগে পাহারা ----------
create or replace function private.rc_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare sz bigint;
begin
  if new.path is null or auth.uid() is null then return new; end if;   -- সার্ভারের কাজ (আমদানি ইত্যাদি)
  if new.path !~ '^[^/]+/[0-9a-f]{32}\.jpg$' or split_part(new.path, '/', 1) <> coalesce(new.member_id, '') then
    perform private.fail('রশিদের ছবির পথ সঠিক নয়');
  end if;
  select (o.metadata->>'size')::bigint into sz from storage.objects o
   where o.bucket_id = 'receipts' and o.name = new.path and o.owner_id = auth.uid()::text;
  if not found then perform private.fail('রশিদের ছবি আপলোড হয়নি — আবার চেষ্টা করুন'); end if;
  if exists (select 1 from public.receipts r where r.path = new.path) then perform private.fail('এই ছবি আগেই ব্যবহার হয়েছে'); end if;
  new.size_bytes := coalesce(sz, new.size_bytes);
  return new;
end $$;
revoke all on function private.rc_guard() from public, anon, authenticated;
drop trigger if exists receipts_guard on public.receipts;
create trigger receipts_guard before insert on public.receipts for each row execute function private.rc_guard();
