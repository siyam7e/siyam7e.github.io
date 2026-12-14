// চালানো: deno test supabase/backup/restore_test.ts  (পুরো ফেরত আনার পরীক্ষা: tests/backup_roundtrip.sh)
import { restoreSql } from "./restore.ts";
const base = () => ({ app: "UIF", format: 1, made: "2026-12-14", order: ["auth.users", "public.members"],
  counts: { "auth.users": 1, "public.members": 1 }, tables: { "auth.users": [{ id: "u" }], "public.members": [{ id: "M-01", name: "$uif$ x" }] } });
const throws = (f: () => unknown, part: string) => {
  try { f(); } catch (e) { if (String((e as Error).message).includes(part)) return; throw e; }
  throw new Error("আটকানো উচিত ছিল: " + part);
};
Deno.test("অন্য ফাইল, অসম্পূর্ণ ফাইল ও অচেনা টেবিল আটকায়", () => {
  throws(() => restoreSql({ ...base(), app: "X" }), "UIF-এর ব্যাকআপ ফাইল নয়");
  throws(() => restoreSql({ ...base(), counts: { "auth.users": 1, "public.members": 2 } }), "অসম্পূর্ণ");
  throws(() => restoreSql({ ...base(), order: ["public.members; drop table x"] }), "অচেনা টেবিল");
});
Deno.test("লেখার ভেতরের $uif$ ভাঙে না; auth মোছে না", () => {
  const s = restoreSql(base());
  if (s.includes("$uif$ x")) { if (!/\$uif[a-z0-9]{1,6}\$/.test(s)) throw new Error("আলাদা চিহ্ন লাগবে"); }
  if (/truncate[^;]*auth\./.test(s)) throw new Error("auth টেবিল মোছা উচিত নয়");
  if (!s.trimEnd().endsWith('order by t;')) throw new Error("শেষে মিলানোর তালিকা");
});
