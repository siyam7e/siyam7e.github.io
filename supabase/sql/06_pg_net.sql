-- ধাপ ৬: pg_net (ডাটাবেজ থেকে ওয়েব অনুরোধ)। পরে পুশ নোটিফিকেশন ও দৈনিক রিমাইন্ডারে লাগবে।
-- public স্কিমায় নয়, আলাদা extensions স্কিমায় রাখা হয় (Security Advisor-এর পরামর্শ)।
create extension if not exists pg_net with schema extensions;

-- লগইন ছাড়া বা সাধারণ ব্যবহারকারী যেন এটা ডাকতে না পারেন।
-- (net স্কিমা API-তে খোলা নয়, তাই অ্যাপ থেকে এমনিতেই ডাকা যায় না; এটা দ্বিতীয় দেয়াল।
--  Supabase নিজে PUBLIC-কে যে অনুমতি দেয়, তা postgres সরাতে পারে না — সেটা স্বাভাবিক।)
revoke execute on all functions in schema net from anon, authenticated;
revoke usage on schema net from anon, authenticated;
