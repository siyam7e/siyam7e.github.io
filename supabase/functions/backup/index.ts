// ব্যাকআপ: শুধু আপনার Google Apps Script (backup/UIFBackup.gs) ডাকে, header x-uif-backup = BACKUP_KEY সহ।
// JWT যাচাই বন্ধ রেখে deploy করুন (--no-verify-jwt): নিচে নিজে চাবি যাচাই হয় (ডাটাবেজে শুধু চাবির হ্যাশ থাকে)।
//  { action: "dump" }   → পুরো ডাটা (JSON)
//  { action: "files" }  → রশিদ ও সদস্যের ছবির তালিকা, প্রতিটির ১ ঘণ্টার ডাউনলোড লিংক
//  { action: "report", ok, info } → ফল জানানো (ব্যর্থ হলে অ্যাডমিন খবর পান)
import { adminClient, readJson, safeEqual, sha256hex } from "../_shared/uif.ts";

const out = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return out(405, { ok: false, error: "method" });
  const db = adminClient();
  const key = req.headers.get("x-uif-backup") ?? "";
  const { data: hash } = await db.rpc("srv_backup_key_hash");
  if (typeof hash !== "string" || !hash || key.length < 32 || !safeEqual(await sha256hex(key), hash)) {
    return out(401, { ok: false, error: "চাবি মেলেনি — SQL Editor-এ নতুন চাবি বানিয়ে Apps Script-এ BACKUP_KEY বদলান" });
  }
  const body = await readJson(req);
  const action = String(body?.action ?? "");

  if (action === "dump") {
    const { data, error } = await db.rpc("srv_backup_dump");
    if (error || !data) return out(500, { ok: false, error: "ডাটা পড়া যায়নি: " + (error?.message ?? "") });
    return out(200, { ok: true, dump: data });
  }

  if (action === "files") {
    const { data, error } = await db.rpc("srv_backup_files");
    if (error) return out(500, { ok: false, error: "ছবির তালিকা পড়া যায়নি" });
    const list = (data ?? []) as { bucket: string; path: string; size: number; updated: string }[];
    const files: (typeof list[number] & { url: string })[] = [];
    for (const bucket of ["receipts", "photos"]) {
      const mine = list.filter((f) => f.bucket === bucket);
      for (let i = 0; i < mine.length; i += 100) {
        const part = mine.slice(i, i + 100);
        const { data: s } = await db.storage.from(bucket).createSignedUrls(part.map((f) => f.path), 3600);
        (s ?? []).forEach((x, j) => { if (x.signedUrl) files.push({ ...part[j], url: x.signedUrl }); });
      }
    }
    return out(200, { ok: true, files, missing: list.length - files.length });
  }

  if (action === "report") {
    const info = body?.info && typeof body.info === "object" ? body.info : {};
    if (JSON.stringify(info).length > 4000) return out(400, { ok: false, error: "too_big" });
    const { error } = await db.rpc("srv_backup_report", { p_ok: body?.ok === true, p_info: info });
    return out(error ? 500 : 200, { ok: !error });
  }

  return out(400, { ok: false, error: "bad_request" });
});
