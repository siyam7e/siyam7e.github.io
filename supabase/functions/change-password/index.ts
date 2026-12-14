// নিজের পাসওয়ার্ড বদল (অ্যাডমিনের দেওয়া অস্থায়ী পাসওয়ার্ডের পরেও এটাই)
//  • বর্তমান পাসওয়ার্ড যাচাই হয়, ভুলের সীমা লগইনের সাথে একই
//  • সহজ পাসওয়ার্ড নেওয়া হয় না (৯.২১-এর নিয়ম: একই অক্ষর, ক্রমিক, পরিচিত, নিজের নাম/ইউজারনেম, ফোন নাম্বার)
//  • স্থগিত বা রক্ষণাবেক্ষণে (অ্যাডমিন ছাড়া) বদলানো যায় না; অ্যাডমিনের 2FA চালু থাকলে কোড দেওয়া সেশন লাগে
//  • বদলের পর এই ডিভাইস ছাড়া বাকি সব ডিভাইস থেকে বের করে দেওয়া হয়
import {
  adminClient, publicClient, emailOf, reply, fail, preflight, readJson, clientIp, getCaller, passwordProblem,
} from "../_shared/uif.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight(req);
  if (req.method !== "POST") return fail(req, 405, "method");

  const db = adminClient();
  const me = await getCaller(req, db);
  if (!me) return fail(req, 401, "login_required");
  if (me.block) return fail(req, me.block === "login_required" ? 401 : 403, me.block);

  const body = await readJson(req);
  if (!body) return fail(req, 400, "bad_request");
  const oldPw = String(body.old ?? "");
  const newPw = String(body.password ?? "");
  if (!oldPw || !newPw) return fail(req, 400, "missing");
  if (newPw === oldPw) return fail(req, 400, "pw_same");
  const prob = passwordProblem(newPw, me.username, me.name);
  if (prob) return fail(req, 400, prob);

  const ip = clientIp(req);
  const { data: gate } = await db.rpc("srv_login_gate", { p_username: me.username, p_ip: ip });
  if (gate?.locked) return fail(req, 429, "locked");

  // বর্তমান পাসওয়ার্ড যাচাই (টোকেন হুকের জন্য টিকিট লাগে)
  await db.rpc("srv_login_ticket", { p_user: me.id });
  const { data: chk, error: ce } = await publicClient().auth.signInWithPassword({ email: emailOf(me.username), password: oldPw });
  if (ce || !chk?.session) {
    await db.rpc("srv_login_record", { p_username: me.username, p_ip: ip, p_ok: false });
    return fail(req, 401, "old_wrong");
  }

  const { error: ue } = await db.auth.admin.updateUserById(me.id, { password: newPw });
  if (ue) return fail(req, 400, "pw_rejected");
  await db.rpc("srv_set_must_change", { p_user: me.id, p_flag: false });
  await db.rpc("srv_legacy_done", { p_user: me.id });
  // যাচাইয়ের জন্য খোলা সেশনসহ বাকি সব বাতিল, শুধু এই ডিভাইস থাকে
  await db.rpc("srv_kill_sessions", { p_user: me.id, p_keep: me.sessionId, p_reason: "reset" });
  await db.rpc("srv_login_record", { p_username: me.username, p_ip: ip, p_ok: true });
  await db.rpc("srv_log", { p_user: me.id, p_action: "pass_change", p_details: "নিজের পাসওয়ার্ড বদল" });
  return reply(req, 200, { ok: true });
});
