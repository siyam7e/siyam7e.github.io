// ব্যাকআপ (JSON) থেকে ফেরত আনার SQL বানায়। আপনার কম্পিউটারে চলে; কোনো চাবি লাগে না, ইন্টারনেটে কিছু পাঠায় না।
//   deno run --allow-read --allow-write supabase/backup/restore.ts "UIF ডাটা 14-12-2026 23-00.json"
// ফল: একই ফোল্ডারে  restore.sql  → Supabase SQL Editor-এ পুরোটা চালান (01–19 ফাইল আগে চালানো থাকতে হবে)।
// সতর্কতা: ব্যাকআপের টেবিলগুলোর এখনকার সব ডাটা মুছে ব্যাকআপের ডাটা বসে (লগইনের ব্যবহারকারী আগে থাকলে রেখে দেয়)।
// ফেরত আনার পর: অ্যাডমিন আবার 2FA চালু করবেন, সবাই আবার ফোনে পুশ চালু করবেন, আর সবাইকে নতুন করে লগইন করতে হবে।

type Dump = { app: string; format: number; made: string; order: string[]; counts: Record<string, number>; tables: Record<string, unknown[]> };

export function restoreSql(d: Dump): string {
  if (d?.app !== "UIF" || d.format !== 1 || !Array.isArray(d.order)) throw new Error("এটা UIF-এর ব্যাকআপ ফাইল নয়");
  for (const t of d.order) {
    if (!/^(auth|public|private)\.[a-z_]+$/.test(t)) throw new Error("অচেনা টেবিল: " + t);
    if ((d.tables[t] ?? []).length !== d.counts[t]) throw new Error(`${t}: সারির সংখ্যা মেলে না — ফাইলটি অসম্পূর্ণ`);
  }
  const body = JSON.stringify(d.tables);
  let tag = "uif";
  while (body.includes("$" + tag + "$")) tag = "uif" + Math.random().toString(36).slice(2, 8);
  const q = (s: string) => "$" + tag + "$" + s + "$" + tag + "$";
  const own = d.order.filter((t) => !t.startsWith("auth."));
  const L: string[] = [];
  L.push(`-- UIF ব্যাকআপ ফেরত আনা: ${d.made} সময়ের ডাটা`, `begin;`);
  L.push(`create function pg_temp.uif_restore(t text, rows jsonb) returns void language plpgsql as $f$
declare cols text; ov text := '';
begin
  if jsonb_array_length(rows) = 0 then return; end if;
  select string_agg(quote_ident(a.attname), ', ' order by a.attnum) into cols from pg_attribute a
   where a.attrelid = t::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and (rows->0) ? a.attname;
  if exists (select 1 from pg_attribute a where a.attrelid = t::regclass and a.attidentity = 'a' and (rows->0) ? a.attname) then
    ov := 'overriding system value';
  end if;
  execute format('insert into %s (%s) %s select %s from jsonb_populate_recordset(null::%s, $1) on conflict do nothing', t, cols, ov, cols, t) using rows;
end $f$;`);
  for (const t of own) L.push(`alter table ${t} disable trigger user;`);
  L.push(`truncate ${own.join(", ")} cascade;`);
  for (const t of d.order) L.push(`select pg_temp.uif_restore('${t}', ${q(JSON.stringify(d.tables[t] ?? []))}::jsonb);`);
  // identity কলামের পরের নম্বর
  L.push(`do $f$ declare r record; begin
  for r in select a.attrelid::regclass::text t, a.attname c from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
            where a.attidentity <> '' and n.nspname in ('public', 'private') loop
    execute format('select setval(pg_get_serial_sequence(%L, %L), coalesce((select max(%I) from %s), 0) + 1, false)', r.t, r.c, r.c, r.t);
  end loop;
end $f$;`);
  for (const t of own) L.push(`alter table ${t} enable trigger user;`);
  const counts = Object.entries(d.counts).map(([t, n]) => `('${t}', ${n})`).join(", ");
  L.push(`create temp table uif_check as select t, want, 0::bigint got from (values ${counts}) v(t, want);
do $f$ declare r record; n bigint; begin
  for r in select t from uif_check loop execute format('select count(*) from %s', r.t) into n; update uif_check set got = n where t = r.t; end loop;
  if exists (select 1 from uif_check where got < want) then
    raise exception 'ফেরত আনা মেলেনি: %', (select string_agg(t || ' ' || got || '/' || want, ', ') from uif_check where got < want);
  end if;
end $f$;`);
  L.push(`commit;`, `select t as "টেবিল", want as "ব্যাকআপে", got as "এখন" from uif_check order by t;`);
  return L.join("\n") + "\n";
}

if (import.meta.main) {
  const f = Deno.args[0];
  if (!f) { console.error('ব্যবহার: deno run --allow-read --allow-write restore.ts "<ব্যাকআপ>.json"'); Deno.exit(1); }
  const sql = restoreSql(JSON.parse(await Deno.readTextFile(f)));
  const out = f.replace(/[^/\\]*$/, "") + "restore.sql";
  await Deno.writeTextFile(out, sql);
  console.log("✅ তৈরি: " + out + " — Supabase SQL Editor-এ পুরোটা চালান");
}
