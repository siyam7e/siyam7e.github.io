-- =====================================================================
-- UIF → Supabase: সময়সূচি চালু (শুধু আসল Supabase প্রজেক্টে; স্থানীয় পরীক্ষায় নয়)
-- 16_jobs.sql-এর পরে চালান। আবার চালালেও ক্ষতি নেই: পুরোনো সময়সূচি সরিয়ে নতুন করে বসায়।
-- =====================================================================
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

select cron.unschedule(jobid) from cron.job where jobname in ('uif-hourly', 'uif-cron-clean');

-- প্রতি ঘণ্টার ২ মিনিটে (ঘণ্টার শুরুর শেষ সময়গুলো তখন পার হয়ে গেছে)
select cron.schedule('uif-hourly', '2 * * * *', $$select private.hourly_run()$$);

-- pg_cron নিজের চালানোর ইতিহাস মোছে না: ৭ দিনের বেশি পুরোনোগুলো প্রতিদিন মোছা
select cron.schedule('uif-cron-clean', '17 21 * * *', $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);

-- যাচাই: দুটি সারি আসতে হবে
select jobname, schedule, active from cron.job where jobname like 'uif-%' order by jobname;
