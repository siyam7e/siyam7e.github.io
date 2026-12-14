// পুরোনো রশিদের ছবি ও অ্যাডমিনের মোছা রিকোয়েস্টের ফাইল Storage থেকে মোছা।
// শুধু ডাটাবেজ জাগায় (header x-uif-push = পুশের গোপন সংকেত)। JWT যাচাই বন্ধ রেখে deploy করুন (--no-verify-jwt)।
// কোন ফাইল মুছবে, তা ডাটাবেজ ঠিক করে (20_storage_clean.sql); এখানে শুধু মোছা ও ফল জানানো।
import { adminClient, safeEqual } from "../_shared/uif.ts";

type Item = { bucket: string; path: string };
const out = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return out(405, { ok: false });
  const db = adminClient();
  const sig = req.headers.get("x-uif-push") ?? "";
  const { data: secret } = await db.rpc("srv_push_secret");
  if (typeof secret !== "string" || !secret || !safeEqual(sig, secret)) return out(401, { ok: false });

  const stop = Date.now() + 20_000;
  let removed = 0, failed = 0;
  while (Date.now() < stop) {
    const { data, error } = await db.rpc("srv_trash_list", { p_limit: 200 });
    if (error) return out(500, { ok: false });
    const items = (data ?? []) as Item[];
    if (!items.length) break;
    for (const bucket of [...new Set(items.map((x) => x.bucket))]) {
      const mine = items.filter((x) => x.bucket === bucket);
      for (let i = 0; i < mine.length; i += 100) {
        const part = mine.slice(i, i + 100);
        // না থাকা ফাইলও "মোছা" ধরা হয় (Storage ভুল দেয় না, শুধু তালিকায় কম ফেরত দেয়)
        const { error: e } = await db.storage.from(bucket).remove(part.map((x) => x.path));
        if (e) { failed += part.length; await db.rpc("srv_trash_done", { p_done: [], p_failed: part, p_err: String(e.message ?? e).slice(0, 200) }); }
        else { removed += part.length; await db.rpc("srv_trash_done", { p_done: part }); }
      }
    }
    if (failed) break;   // Storage-এ সমস্যা: পরের ঘণ্টায় আবার
  }
  return out(200, { ok: true, removed, failed });
});
