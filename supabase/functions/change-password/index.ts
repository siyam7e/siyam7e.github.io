// নিজের পাসওয়ার্ড বদল (অ্যাডমিনের দেওয়া অস্থায়ী পাসওয়ার্ডের পরেও এটাই)
//  • বর্তমান পাসওয়ার্ড যাচাই হয়, ভুলের সীমা লগইনের সাথে একই
//  • বদলের পর এই ডিভাইস ছাড়া বাকি সব ডিভাইস থেকে বের করে দেওয়া হয়
import {
  adminClient, publicClient, emailOf, reply, preflight, readJson, clientIp, getCaller, passwordProblem,
} from "../_shared/uif.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight(req);
  if (req.method !== "POST") return reply(req, 405, { ok: false, error: "method" });

  const db = adminClient();
  const me = await getCaller(req, db);
  if (!me || !me.active) return reply(req, 401, { ok: false, error: "login_required" });

  const body = await readJson(req);
  if (!body) return reply(req, 400, { ok: false, error: "bad_request" });
  const oldPw = String(body.old ?? "");
  const newPw = String(body.password ?? "");
  if (!oldPw || !newPw) return reply(req, 400, { ok: false, error: "missing" });
  if (newPw === oldPw) return reply(req, 400, { ok: false, error: "pw_same" });
  const prob = passwordProblem(newPw);
  if (prob) return reply(req, 400, { ok: false, error: prob });

  const ip = clientIp(req);
  const { data: gate } = await db.rpc("srv_login_gate", { p_username: me.username, p_ip: ip });
  if (gate?.locked) return reply(req, 429, { ok: false, error: "locked" });

  // বর্তমান পাসওয়ার্ড যাচাই
  const { data: chk, error: ce } = await publicClient().auth.signInWithPassword({ email: emailOf(me.username), password: oldPw });
  if (ce || !chk?.session) {
    await db.rpc("srv_login_record", { p_username: me.username, p_ip: ip, p_ok: false });
    return reply(req, 401, { ok: false, error: "old_wrong" });
  }

  const { error: ue } = await db.auth.admin.updateUserById(me.id, { password: newPw });
  if (ue) return reply(req, 400, { ok: false, error: "pw_rejected" });
  await db.rpc("srv_set_must_change", { p_user: me.id, p_flag: false });
  await db.rpc("srv_legacy_done", { p_user: me.id });
  // যাচাইয়ের জন্য খোলা সেশনসহ বাকি সব বাতিল, শুধু এই ডিভাইস থাকে
  await db.rpc("srv_kill_sessions", { p_user: me.id, p_keep: me.sessionId });
  await db.rpc("srv_login_record", { p_username: me.username, p_ip: ip, p_ok: true });
  await db.rpc("srv_log", { p_user: me.id, p_action: "pass_change", p_details: "নিজের পাসওয়ার্ড বদল" });
  return reply(req, 200, { ok: true });
});
