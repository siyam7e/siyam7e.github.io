#!/bin/bash
# শিট থেকে আনা (supabase/import): নকল ওয়ার্কবুক → SQL → স্থানীয় ডাটাবেসে চালানো → যাচাই।
# চালানো: bash supabase/tests/import_test.sh   (python3 + openpyxl, node ১৮+, স্থানীয় postgres লাগবে)
cd "$(dirname "$0")/.." || exit 1
W=$(mktemp -d); chmod 755 "$W"
python3 -I import/test/make_book.py "$W" >/dev/null || { echo "FAIL: ওয়ার্কবুক বানানো"; exit 1; }
node import/test/build.cjs "$W" >/dev/null || { echo "FAIL: রূপান্তর"; exit 1; }
cp "$W/import.sql" "$W/normal.sql"; node import/test/build.cjs "$W" force >/dev/null; cp "$W/import.sql" "$W/force.sql"
chmod 644 "$W"/*.sql
fresh() {
  su postgres -c "dropdb --if-exists uif_imp; createdb uif_imp"
  for f in tests/local_stub.sql sql/01_schema.sql sql/02_security.sql sql/03_functions.sql sql/04_server_only.sql sql/05_sessions.sql sql/10_money.sql sql/11_journal.sql sql/12_funds.sql sql/13_shares.sql sql/14_year_close.sql sql/15_access.sql sql/16_jobs.sql sql/18_push.sql sql/19_backup.sql sql/20_storage_clean.sql; do
    su postgres -c "psql -q -v ON_ERROR_STOP=1 -d uif_imp -f $f" >/dev/null 2>&1 || echo "ERR in $f"
  done
}
run() { su postgres -c "psql -q -v ON_ERROR_STOP=1 -d uif_imp -f $1" 2>&1; }
sql() { su postgres -c "psql -q -At -d uif_imp -c \"$1\"" 2>&1; }
fresh
run "$W/normal.sql" | grep -E "ERROR" && echo "FAIL: প্রথমবার আনা"
run tests/import_check.sql | grep -E "FAIL|ERROR|পাস"
# আবার আনা: আগের লগইনের আইডি একই থাকে, ফোনের পুশ নিবন্ধন থাকে
U1=$(sql "select user_id from public.profiles where username = 'karim'")
sql "insert into public.push_devices (token, user_id) select 'tok_abcdefghijklmnopqrstuvwxyz', user_id from public.profiles where username = 'karim'" >/dev/null
run "$W/normal.sql" | grep -E "ERROR" && echo "FAIL: আবার আনা"
U2=$(sql "select user_id from public.profiles where username = 'karim'")
[ "$U1" = "$U2" ] && [ "$(sql 'select count(*) from public.push_devices')" = 1 ] && echo "আবার আনা পাস ✅" || echo "FAIL: আবার আনায় আইডি/পুশ বদলেছে"
run tests/import_check.sql | grep -E "FAIL|ERROR"
# Supabase-এ সদস্যের নিজের টাকার কাজ হলে থামে; জোর করলে চলে
sql "insert into public.activity_log (at, who, role, action) values (now() + interval '1 minute', 'রহিম', 'member', 'payments.insert')" >/dev/null
run "$W/normal.sql" | grep -q "থামানো হলো" && echo "নতুন কাজে থামা পাস ✅" || echo "FAIL: নতুন কাজে থামেনি"
run "$W/force.sql" | grep -E "ERROR" && echo "FAIL: জোর করে আনা"
run tests/import_check.sql | grep -E "FAIL|ERROR"
# প্রথমবার, কিন্তু আগে থেকেই টাকার হিসাব আছে → থামে
fresh
sql "insert into public.members (id, name, shares) values ('M-09', 'পরীক্ষা', 1); insert into public.contributions values ('M-09', 2026, 0, 1000)" >/dev/null
run "$W/normal.sql" | grep -q "থামানো হলো" && echo "আগের ডাটায় থামা পাস ✅" || echo "FAIL: আগের ডাটায় থামেনি"
[ "$(sql 'select count(*) from public.contributions')" = 1 ] || echo "FAIL: থামার পরও ডাটা বদলেছে"
rm -rf "$W"
