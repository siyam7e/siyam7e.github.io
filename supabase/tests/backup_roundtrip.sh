#!/bin/bash
# ব্যাকআপ → ফেরত আনা পুরো পরীক্ষা: টাকার পরীক্ষার ডাটা নিয়ে JSON বানায়, restore.ts দিয়ে SQL বানায়,
# নতুন খালি ডাটাবেসে চালায়, তারপর প্রতিটি টেবিল হুবহু মেলে কি না দেখে।
cd "$(dirname "$0")/.." || exit 1
W=$(mktemp -d); chmod 755 "$W"
LOAD="tests/local_stub.sql sql/01_schema.sql sql/02_security.sql sql/03_functions.sql sql/04_server_only.sql sql/05_sessions.sql sql/10_money.sql sql/11_journal.sql sql/12_funds.sql sql/13_shares.sql sql/14_year_close.sql sql/15_access.sql sql/16_jobs.sql sql/18_push.sql sql/19_backup.sql sql/20_storage_clean.sql"
q() { su postgres -c "psql -q -At -v ON_ERROR_STOP=1 -d $1 $2"; }
fresh() {
  su postgres -c "dropdb --if-exists $1; createdb $1" 2>/dev/null
  for f in $LOAD; do q "$1" "-f $f" >/dev/null 2>&1 || { echo "FAIL: $f"; exit 1; }; done
}
fresh uif_rt_a
q uif_rt_a "-f tests/money_test.sql" >/dev/null 2>&1
cat > "$W/extra.sql" <<'SQL'
insert into auth.identities (user_id, provider_id, provider, identity_data) select id, id::text, 'email', '{}' from auth.users;
update auth.users set encrypted_password = 'h' || id, email_confirmed_at = now();
SQL
q uif_rt_a "-f $W/extra.sql" >/dev/null
echo "select srv_backup_dump()" > "$W/dump.sql"
q uif_rt_a "-f $W/dump.sql" > "$W/backup.json"
deno run -q --allow-read --allow-write backup/restore.ts "$W/backup.json" >/dev/null || { echo "FAIL: restore.ts"; exit 1; }
fresh uif_rt_b
q uif_rt_b "-f $W/restore.sql" >/dev/null 2>"$W/err" || { echo "FAIL: restore.sql"; head -5 "$W/err"; exit 1; }
A=$(q uif_rt_a "-f tests/backup_sum.sql"); B=$(q uif_rt_b "-f tests/backup_sum.sql")
ROWS=$(python3 -c "import json,sys; print(sum(json.load(open(sys.argv[1]))['counts'].values()))" "$W/backup.json")
if [ -n "$A" ] && [ "$A" = "$B" ]; then echo " ব্যাকআপ থেকে ফেরত আনার পরীক্ষা পাস ✅ ($(echo "$A" | wc -l)টি টেবিল, $ROWS সারি হুবহু মিলেছে)"
else echo "FAIL: মেলেনি"; diff <(echo "$A") <(echo "$B") | head; fi
echo "insert into activity_log (action) values ('x') returning id > (select max(id) from activity_log where action <> 'x')" > "$W/seq.sql"
[ "$(q uif_rt_b "-f $W/seq.sql" | head -1)" = "t" ] && echo " নতুন সারির নম্বর ঠিক ✅" || echo "FAIL: নতুন সারির নম্বর"
su postgres -c "dropdb uif_rt_a; dropdb uif_rt_b"; rm -rf "$W"
