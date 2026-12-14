-- =====================================================================
-- UIF → Supabase, ধাপ ৩: লগইন সেশন মোছা (শুধু Edge Function / service_role)
--   • লগইনে "একসাথে একটি ডিভাইস": নতুন সেশন রেখে বাকিগুলো মুছে ফেলা
--   • পাসওয়ার্ড বদল, অ্যাডমিনের নতুন পাসওয়ার্ড, ইউজারনেম বদল, বন্ধ করা: সব ডিভাইস থেকে বের করে দেওয়া
-- সেশন মুছলে সেই ডিভাইস আর নতুন টোকেন পায় না; হাতে থাকা টোকেন সর্বোচ্চ ১ ঘণ্টা চলে,
-- আর বন্ধ অ্যাকাউন্টের ক্ষেত্রে সেটুকু সময়ও RLS কিছু দেখায় না।
-- =====================================================================
create or replace function public.srv_kill_sessions(p_user uuid, p_keep uuid default null) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from auth.sessions where user_id = p_user and (p_keep is null or id <> p_keep);
  get diagnostics n = row_count;
  return n;
end $$;

-- কার্যক্রমের লগে Edge Function-এর কাজ লেখা (কে করলেন তা সার্ভার ঠিক করে দেয়)
create or replace function public.srv_log(p_user uuid, p_action text, p_details text) returns void
language sql security definer set search_path = '' as $$
  insert into public.activity_log (user_id, who, role, action, details)
  select p_user, coalesce(p.display_name, 'সিস্টেম'), coalesce(p.role, 'system'), p_action, left(coalesce(p_details, ''), 500)
    from (select 1) x left join public.profiles p on p.user_id = p_user
$$;

revoke execute on function public.srv_kill_sessions(uuid, uuid), public.srv_log(uuid, text, text) from public, anon, authenticated;
grant execute on function public.srv_kill_sessions(uuid, uuid), public.srv_log(uuid, text, text) to service_role;
