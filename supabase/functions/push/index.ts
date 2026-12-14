// ফোনে পুশ পাঠানো (Firebase দিয়ে)। JWT যাচাই বন্ধ রেখে deploy করুন (--no-verify-jwt): নিচে নিজে যাচাই হয়।
//  ১. ডাটাবেজ জাগায় (header x-uif-push = গোপন সংকেত): সারির বার্তাগুলো পাঠায়, ফল ডাটাবেজে জানায়।
//     সংকেত ভুল হলে কিছুই হয় না। একবারে ~২০ সেকেন্ড; বাকি থাকলে পরের জাগানোয় বা ঘণ্টার কাজে যায়।
//  ২. অ্যাপ "পরীক্ষা" চাইলে ({ action: "test", token }, লগইন টোকেনসহ): শুধু নিজের এই ফোনে একটি পরীক্ষার বার্তা।
// গোপন: FCM_SERVICE_ACCOUNT (Firebase-এর service account JSON) — শুধু Edge Function secret-এ।
import { adminClient, fail, getCaller, preflight, readJson, reply, safeEqual } from "../_shared/uif.ts";
import { accessToken, forgetToken, parseServiceAccount, PushMsg, sendOne } from "../_shared/fcm.ts";

type Item = PushMsg & { nid: number; tokens: string[] };

async function pool<T>(list: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => {
    while (i < list.length) await fn(list[i++]);
  }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight(req);
  if (req.method !== "POST") return fail(req, 405, "method");
  const db = adminClient();

  // ---------- ১. ডাটাবেজের জাগানো ----------
  const sig = req.headers.get("x-uif-push");
  if (sig !== null) {
    const { data: secret } = await db.rpc("srv_push_secret");
    if (typeof secret !== "string" || !secret || !safeEqual(sig, secret)) return fail(req, 401, "login_required");
    let sa;
    try { sa = parseServiceAccount(Deno.env.get("FCM_SERVICE_ACCOUNT")); } catch (e) {
      // সারির বার্তা "ব্যর্থ" হিসেবে ফেরত যায়: অ্যাডমিন push_health-এ কারণ দেখেন
      const { data } = await db.rpc("srv_push_batch", { p_limit: 200 });
      const items = (data ?? []) as Item[];
      if (items.length) await db.rpc("srv_push_done", { p_results: items.map((x) => ({ nid: x.nid, sent: 0, err: (e as Error).message })) });
      return reply(req, 200, { ok: false, error: (e as Error).message });
    }
    const stop = Date.now() + 20_000;
    let total = 0;
    while (Date.now() < stop) {
      const { data, error } = await db.rpc("srv_push_batch", { p_limit: 50 });
      if (error) return fail(req, 500, "server");
      const items = (data ?? []) as Item[];
      if (!items.length) break;
      let at: string;
      try { at = await accessToken(sa); } catch (e) {
        await db.rpc("srv_push_done", { p_results: items.map((x) => ({ nid: x.nid, sent: 0, err: (e as Error).message })) });
        break;
      }
      const results = items.map((x) => ({ nid: x.nid, sent: 0, bad: [] as string[], err: "" }));
      const jobs = items.flatMap((x, k) => x.tokens.map((t) => ({ k, t })));
      await pool(jobs, 10, async ({ k, t }) => {
        const r = await sendOne(sa, at, t, items[k]);
        if (r.result === "ok") results[k].sent++;
        else if (r.result === "bad") results[k].bad.push(t);
        else {
          results[k].err = `FCM ${r.status} ${r.text}`.slice(0, 300);
          if (r.status === 401) forgetToken();
        }
      });
      await db.rpc("srv_push_done", { p_results: results });
      total += results.reduce((s, r) => s + r.sent, 0);
    }
    return reply(req, 200, { ok: true, sent: total });
  }

  // ---------- ২. পরীক্ষার পুশ (অ্যাপ থেকে) ----------
  const me = await getCaller(req, db);
  if (!me) return fail(req, 401, "login_required");
  if (me.block) return fail(req, 403, me.block);
  const body = await readJson(req);
  const token = String(body?.token ?? "");
  if (body?.action !== "test" || !token) return fail(req, 400, "bad_request");
  const { data: owner } = await db.rpc("srv_push_token_owner", { p_token: token });
  if (owner !== me.id) return reply(req, 400, { ok: false, error: "not_registered", msg: "এই ফোনে পুশ চালু নেই — আগে চালু করুন" });
  const { data: cfg } = await db.from("settings").select("value").eq("key", "fcm_cfg").maybeSingle();
  if (!cfg?.value) return reply(req, 400, { ok: false, error: "push_off", msg: "অ্যাডমিন এখনো পুশ চালু করেননি" });
  try {
    const sa = parseServiceAccount(Deno.env.get("FCM_SERVICE_ACCOUNT"));
    const r = await sendOne(sa, await accessToken(sa), token, {
      title: "🔔 পরীক্ষা সফল", body: `চমৎকার! ${me.name}, এই ফোনে নোটিফিকেশন ঠিকমতো আসছে ✅`, page: "home", tag: "test",
    }, 600);
    if (r.result === "ok") return reply(req, 200, { ok: true });
    if (r.result === "bad") {
      await db.from("push_devices").delete().eq("token", token);
      return reply(req, 400, { ok: false, error: "token_dead", msg: "এই ফোনের নিবন্ধন বাতিল হয়েছে — আবার চালু করুন" });
    }
    return reply(req, 502, { ok: false, error: "fcm", msg: "Firebase উত্তর দেয়নি — একটু পরে আবার চেষ্টা করুন" });
  } catch (e) {
    return reply(req, 500, { ok: false, error: "fcm_setup", msg: (e as Error).message });
  }
});
