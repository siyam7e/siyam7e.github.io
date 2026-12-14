// লগইন: ইউজারনেম + পাসওয়ার্ড → Supabase সেশন (সার্ভার 9.21-এর নিয়মে)
//  • ভুলের সীমা: একটি ইউজারনেমে ১০ মিনিটে ৮টি, একটি IP থেকে ৩০টি (ডাটাবেজে গোনা হয়, রিলোডে মোছে না)
//  • পুরনো Apps Script পাসওয়ার্ড (sha256$ বা s2$) প্রথম সফল লগইনে নীরবে Supabase-এ সরে যায়
//  • পাসওয়ার্ড ঠিক হলে তবেই জানানো হয়: বন্ধ, স্থগিত (কারণ ও শেষ দিন), রক্ষণাবেক্ষণ (অ্যাডমিন ছাড়া)
//  • একসাথে সর্বোচ্চ ২টি ডিভাইস: নতুন লগইনে সবচেয়ে পুরোনোটা বের হয়
//  • অ্যাডমিন: mfa = "need" হলে অ্যাপ Authenticator কোড চায় (supabase.auth.mfa), "setup" হলে আগে 2FA চালু করতে হয়
//  • ভুল হলে সবসময় একই উত্তর ("wrong"): ইউজারনেম আছে কি না বোঝা যায় না
// অনুরোধ: { username, password, dev? (ডিভাইসের নাম) }
import {
  adminClient, publicClient, emailOf, reply, fail, preflight, readJson, clientIp, claims, legacyMatches, USERNAME_RE,
} from "../_shared/uif.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight(req);
  if (req.method !== "POST") return fail(req, 405, "method");

  const body = await readJson(req);
  if (!body) return fail(req, 400, "bad_request");
  const username = String(body.username ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const dev = String(body.dev ?? "").slice(0, 80);
  if (!username || !password) return fail(req, 400, "missing");

  const ip = clientIp(req);
  const db = adminClient();
  const record = (ok: boolean, sid: string | null = null) =>
    db.rpc("srv_login_record", { p_username: username, p_ip: ip, p_ok: ok, p_dev: dev, p_sid: sid });
  const wrong = async () => { await record(false); return fail(req, 401, "wrong"); };

  if (!USERNAME_RE.test(username) || password.length > 200) return wrong();

  const { data: gate, error: ge } = await db.rpc("srv_login_gate", { p_username: username, p_ip: ip });
  if (ge || !gate) return fail(req, 500, "server");
  if (gate.locked) return fail(req, 429, "locked");
  if (!gate.found) return wrong();

  // পুরনো পাসওয়ার্ড এখনো সরানো না হলে: আগে সেটা মেলানো
  if (gate.legacy) {
    if (!(await legacyMatches(gate.legacy, password))) return wrong();
    if (!gate.active) { await record(true); return fail(req, 403, "disabled"); }
    const { error: ue } = await db.auth.admin.updateUserById(gate.user_id, { password });
    if (ue) return fail(req, 400, "legacy_pw_rejected");   // যেমন ৬ অক্ষরের কম: অ্যাডমিন নতুন পাসওয়ার্ড দেবেন
    await db.rpc("srv_legacy_done", { p_user: gate.user_id });
    await db.rpc("srv_log", { p_user: gate.user_id, p_action: "pw_migrated", p_details: "পুরনো পাসওয়ার্ড Supabase-এ সরানো হয়েছে" });
  }

  // টোকেন হুক এই এক মিনিটের টিকিট ছাড়া পাসওয়ার্ডে লগইন মানে না
  await db.rpc("srv_login_ticket", { p_user: gate.user_id });
  const pub = publicClient();
  const { data: s, error: se } = await pub.auth.signInWithPassword({ email: emailOf(username), password });
  if (se || !s?.session) {
    // ভুল পাসওয়ার্ডে Supabase ৪০০ দেয়। ৪০৩ মানে পাসওয়ার্ড ঠিক, কিন্তু টোকেন হুক আটকেছে (বন্ধ / স্থগিত)
    const m = String(se?.message ?? "");
    const hooked = (se as { status?: number } | null)?.status === 403;
    if (hooked && (!gate.active || m.includes("login_required"))) { await record(true); return fail(req, 403, "disabled"); }
    if (hooked && (gate.suspended || m.includes("suspended"))) { await record(true); return fail(req, 403, "suspended", { sus: gate.suspended }); }
    return wrong();
  }

  // রক্ষণাবেক্ষণে (অ্যাডমিন ছাড়া): এইমাত্র খোলা সেশনটা বন্ধ করে বার্তা
  if (gate.maint) {
    await pub.auth.signOut({ scope: "local" });
    await record(true);
    return fail(req, 503, "maint", { maint: gate.maint });
  }

  // সর্বোচ্চ ২টি ডিভাইস
  const sid = claims(s.session.access_token).session_id;
  const sidStr = typeof sid === "string" ? sid : null;
  await db.rpc("srv_trim_sessions", { p_user: gate.user_id, p_keep: sidStr, p_max: 2 });
  await record(true, sidStr);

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
    mfa: gate.mfa ?? null,   // null = লাগবে না; "need" = কোড দিন; "setup" = 2FA চালু করুন
    user: p ? { name: p.display_name, username: p.username, role: p.role, member_id: p.member_id, must_change_pw: p.must_change_pw } : null,
  });
});
