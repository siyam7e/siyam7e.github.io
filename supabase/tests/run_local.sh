#!/bin/bash
# স্থানীয় Postgres-এ সব পরীক্ষা চালায় (প্রতিটি ফাইল আলাদা নতুন ডাটাবেসে)।
# চালানো: bash supabase/tests/run_local.sh   (postgres ব্যবহারকারী লাগবে; বন্ধ থাকলে: service postgresql start)
cd "$(dirname "$0")/.." || exit 1
ERR=$(mktemp)
for test in tests/rls_test.sql tests/money_test.sql tests/journal_test.sql tests/funds_test.sql tests/shares_test.sql tests/yearclose_test.sql tests/access_test.sql tests/jobs_test.sql tests/push_test.sql tests/backup_test.sql tests/storage_test.sql; do
  su postgres -c "dropdb --if-exists uif_test; createdb uif_test"
  for f in tests/local_stub.sql sql/01_schema.sql sql/02_security.sql sql/03_functions.sql sql/04_server_only.sql sql/05_sessions.sql sql/10_money.sql sql/11_journal.sql sql/12_funds.sql sql/13_shares.sql sql/14_year_close.sql sql/15_access.sql sql/16_jobs.sql sql/18_push.sql sql/19_backup.sql sql/20_storage_clean.sql; do
    su postgres -c "psql -q -v ON_ERROR_STOP=1 -d uif_test -f $f" >/dev/null 2>"$ERR" || { echo "ERR in $f"; head -5 "$ERR"; }
  done
  echo "== $test"
  su postgres -c "psql -q -d uif_test -f $test" 2>&1 | grep -E "ERROR|FAIL|পাস|CONTEXT" | head -6
done
rm -f "$ERR"
echo "== backup round trip"
bash tests/backup_roundtrip.sh
echo "== import"
bash tests/import_test.sh
