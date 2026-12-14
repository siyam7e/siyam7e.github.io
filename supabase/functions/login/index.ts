// লগইন: ইউজারনেম + পাসওয়ার্ড → Supabase সেশন
//  • ভুলের সীমা: একটি ইউজারনেমে ১০ মিনিটে ৮টি, একটি IP থেকে ৩০টি (ডাটাবেজে গোনা হয়, রিলোডে মোছে না)
//  • পুরনো Apps Script পাসওয়ার্ড প্রথম সফল লগইনে নীরবে Supabase-এ সরে যায়
//  • একসাথে একটি ডিভাইস: নতুন লগইনে আগের সব সেশন বাতিল
//  • ভুল হলে সবসময় একই উত্তর ("wrong"): ইউজারনেম আছে কি না বোঝা যায় না
import {
  adminClient, publicClient, emailOf, reply, preflight, readJson, clientIp, claims, sha256hex, safeEqual, USERNAME_RE,
} from "../_shared/uif.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight(req);
  if (req.method !== "POST") return reply(req, 405, { ok: false, error: "method" });

  const body = await readJson(req);
  if (!body) return reply(req, 400, { ok: false, error: "bad_request" });
  const username = String(body.username ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!username || !password) return reply(req, 400, { ok: false, error: "missing" });

  const ip = clientIp(req);
  const db = adminClient();
  const record = (ok: boolean) => db.rpc("srv_login_record", { p_username: username, p_ip: ip, p_ok: ok });
  const wrong = async () => { await record(false); return reply(req, 401, { ok: false, error: "wrong" }); };

  if (!USERNAME_RE.test(username) || password.length > 200) return wrong();

  const { data: gate, error: ge } = await db.rpc("srv_login_gate", { p_username: username, p_ip: ip });
  if (ge || !gate) return reply(req, 500, { ok: false, error: "server" });
  if (gate.locked) return reply(req, 429, { ok: false, error: "locked" });
  if (!gate.found) return wrong();

  // পুরনো পাসওয়ার্ড (sha256$লবণ$হ্যাশ) এখনো সরানো না হলে
  if (gate.legacy) {
    const h = await sha256hex(String(gate.legacy.salt) + password);
    if (!safeEqual(h, String(gate.legacy.hash))) return wrong();
    if (!gate.active) return reply(req, 403, { ok: false, error: "disabled" });
    const { error: ue } = await db.auth.admin.updateUserById(gate.user_id, { password });
    if (ue) return reply(req, 400, { ok: false, error: "legacy_pw_rejected" });   // যেমন খুব ছোট: অ্যাডমিন নতুন পাসওয়ার্ড দেবেন
    await db.rpc("srv_legacy_done", { p_user: gate.user_id });
    await db.rpc("srv_log", { p_user: gate.user_id, p_action: "pw_migrated", p_details: "পুরনো পাসওয়ার্ড Supabase-এ সরানো হয়েছে" });
  }

  const pub = publicClient();
  const { data: s, error: se } = await pub.auth.signInWithPassword({ email: emailOf(username), password });
  if (se || !s?.session) return wrong();

  if (!gate.active) {
    await db.rpc("srv_kill_sessions", { p_user: gate.user_id, p_keep: null });
    return reply(req, 403, { ok: false, error: "disabled" });
  }

  // একসাথে একটি ডিভাইস
  const sid = claims(s.session.access_token).session_id;
  await db.rpc("srv_kill_sessions", { p_user: gate.user_id, p_keep: typeof sid === "string" ? sid : null });
  await record(true);

  const { data: p } = await db.from("profiles")
    .select("display_name, username, role, member_id, must_change_pw").eq("user_id", gate.user_id).single();

  return reply(req, 200, {
    ok: true,
    session: {
      access_token: s.session.access_token,
      refresh_token: s.session.refresh_token,
      expires_at: s.session.expires_at,
      expires_in: s.session.expires_in,
    },
    user: p ? { name: p.display_name, username: p.username, role: p.role, member_id: p.member_id, must_change_pw: p.must_change_pw } : null,
  });
});
