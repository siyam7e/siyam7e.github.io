// অ্যাডমিন: লগইন অ্যাকাউন্ট ব্যবস্থাপনা (Supabase Auth-এ লিখতে গোপন চাবি লাগে, তাই সার্ভারে)
//   create        { member_id, username, password }  নতুন অ্যাকাউন্ট (প্রথম লগইনে নিজের পাসওয়ার্ড দিতে হবে)
//   set_password  { user_id, password }               অস্থায়ী পাসওয়ার্ড; সব ডিভাইস থেকে বের করা
//   rename        { user_id, username }               ইউজারনেম বদল; সব ডিভাইস থেকে বের করা
//   set_active    { user_id, active }                 চালু/বন্ধ; বন্ধ হলে সব ডিভাইস থেকে বের করা
//   mfa_reset     { user_id }                         অন্য অ্যাডমিনের 2FA মুছে দেওয়া (নিজেরটা নয়)
// user_id-এর বদলে target_username দেওয়া যায়; create-এ member_id-এর বদলে সদস্যের name দেওয়া যায়।
// প্রতিটি কাজে ডাকা ব্যক্তির ভূমিকা সার্ভারে যাচাই হয়; অ্যাপ কী পাঠাল তা বিশ্বাস করা হয় না।
import { adminClient, emailOf, reply, fail, preflight, readJson, getCaller, passwordProblem, USERNAME_RE } from "../_shared/uif.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight(req);
  if (req.method !== "POST") return reply(req, 405, { ok: false, error: "method" });

  const db = adminClient();
  const me = await getCaller(req, db);
  if (!me) return fail(req, 401, "login_required");
  if (me.block) return fail(req, me.block === "login_required" ? 401 : 403, me.block);   // স্থগিত, রক্ষণাবেক্ষণ, 2FA কোড
  if (me.mustChange) return fail(req, 403, "must_change_pw");
  if (me.role !== "admin") return fail(req, 403, "admin_only");
  if (!me.mfa) return fail(req, 403, "must_2fa");   // অ্যাডমিন আগে 2FA চালু করবেন

  const b = await readJson(req);
  if (!b) return reply(req, 400, { ok: false, error: "bad_request" });
  const action = String(b.action ?? "");
  const log = (a: string, d: string) => db.rpc("srv_log", { p_user: me.id, p_action: a, p_details: d });

  // লক্ষ্য ব্যবহারকারী (create ছাড়া সব কাজে)
  async function target() {
    const id = String(b!.user_id ?? "");
    const un = String(b!.target_username ?? "").trim().toLowerCase();
    const q = db.from("profiles").select("user_id, username, display_name, role");
    if (UUID_RE.test(id)) return (await q.eq("user_id", id).maybeSingle()).data;
    if (USERNAME_RE.test(un)) return (await q.eq("username", un).maybeSingle()).data;
    return null;
  }

  switch (action) {
    case "create": {
      let memberId = String(b.member_id ?? "").trim();
      const username = String(b.username ?? "").trim().toLowerCase();
      const password = String(b.password ?? "");
      if (!USERNAME_RE.test(username)) return reply(req, 400, { ok: false, error: "username_bad" });
      if (!memberId && b.name) {
        const { data: byName } = await db.from("members").select("id").eq("name", String(b.name).trim()).maybeSingle();
        memberId = byName?.id ?? "";
      }
      const { data: m } = await db.from("members").select("id, name").eq("id", memberId).maybeSingle();
      if (!m) return reply(req, 400, { ok: false, error: "member_missing" });
      const prob = passwordProblem(password, username, m.name);
      if (prob) return fail(req, 400, prob);
      const { data: linked } = await db.from("profiles").select("user_id").eq("member_id", memberId).maybeSingle();
      if (linked) return reply(req, 400, { ok: false, error: "member_linked" });
      const { data: taken } = await db.from("profiles").select("user_id").eq("username", username).maybeSingle();
      if (taken) return reply(req, 400, { ok: false, error: "username_taken" });

      const { data: cu, error: ce } = await db.auth.admin.createUser({ email: emailOf(username), password, email_confirm: true });
      if (ce || !cu?.user) return reply(req, 400, { ok: false, error: "create_failed", detail: ce?.message });
      const { error: pe } = await db.from("profiles").insert({
        user_id: cu.user.id, member_id: m.id, display_name: m.name, username, role: "member", must_change_pw: true,
      });
      if (pe) {   // অর্ধেক তৈরি অ্যাকাউন্ট না রাখা
        await db.auth.admin.deleteUser(cu.user.id);
        return reply(req, 400, { ok: false, error: "create_failed" });
      }
      await log("user_add", `username=${username}, member=${m.id}`);
      return reply(req, 200, { ok: true, user_id: cu.user.id });
    }

    case "set_password": {
      const t = await target();
      if (!t) return reply(req, 404, { ok: false, error: "user_missing" });
      const password = String(b.password ?? "");
      const prob = passwordProblem(password, t.username, t.display_name);
      if (prob) return fail(req, 400, prob);
      const { error } = await db.auth.admin.updateUserById(t.user_id, { password });
      if (error) return reply(req, 400, { ok: false, error: "pw_rejected" });
      await db.rpc("srv_legacy_done", { p_user: t.user_id });
      await db.rpc("srv_set_must_change", { p_user: t.user_id, p_flag: true });
      if (t.user_id !== me.id) await db.rpc("srv_kill_sessions", { p_user: t.user_id, p_keep: null, p_reason: "reset" });
      await log("user_pass", `username=${t.username} (পাসওয়ার্ড বদল)`);
      return reply(req, 200, { ok: true });
    }

    case "rename": {
      const t = await target();
      if (!t) return reply(req, 404, { ok: false, error: "user_missing" });
      const username = String(b.username ?? "").trim().toLowerCase();
      if (!USERNAME_RE.test(username)) return reply(req, 400, { ok: false, error: "username_bad" });
      if (username === t.username) return reply(req, 200, { ok: true });
      const { data: taken } = await db.from("profiles").select("user_id").eq("username", username).maybeSingle();
      if (taken) return reply(req, 400, { ok: false, error: "username_taken" });
      const { error } = await db.auth.admin.updateUserById(t.user_id, { email: emailOf(username), email_confirm: true });
      if (error) return reply(req, 400, { ok: false, error: "rename_failed" });
      const { error: pe } = await db.from("profiles").update({ username }).eq("user_id", t.user_id);
      if (pe) {
        await db.auth.admin.updateUserById(t.user_id, { email: emailOf(t.username), email_confirm: true });
        return reply(req, 400, { ok: false, error: "rename_failed" });
      }
      if (t.user_id !== me.id) await db.rpc("srv_kill_sessions", { p_user: t.user_id, p_keep: null, p_reason: "reset" });
      await log("user_rename", `${t.username} → ${username}`);
      return reply(req, 200, { ok: true });
    }

    case "set_active": {
      const t = await target();
      if (!t) return reply(req, 404, { ok: false, error: "user_missing" });
      const active = b.active === true;
      if (t.role === "admin" && !active) return reply(req, 400, { ok: false, error: "admin_protected" });
      const { error } = await db.from("profiles").update({ active }).eq("user_id", t.user_id);
      if (error) return reply(req, 400, { ok: false, error: "server" });
      if (!active) await db.rpc("srv_kill_sessions", { p_user: t.user_id, p_keep: null, p_reason: "disabled" });
      await log("user_active", `username=${t.username}, active=${active}`);
      return reply(req, 200, { ok: true });
    }

    case "mfa_reset": {
      const t = await target();
      if (!t) return reply(req, 404, { ok: false, error: "user_missing" });
      if (t.user_id === me.id) return reply(req, 400, { ok: false, error: "self" });
      const { data: fl, error: le } = await db.auth.admin.mfa.listFactors({ userId: t.user_id });
      if (le) return reply(req, 400, { ok: false, error: "server" });
      for (const f of fl?.factors ?? []) {
        const { error: de } = await db.auth.admin.mfa.deleteFactor({ userId: t.user_id, id: f.id });
        if (de) return reply(req, 400, { ok: false, error: "server" });
      }
      await db.rpc("srv_kill_sessions", { p_user: t.user_id, p_keep: null, p_reason: "reset" });
      await log("tfa_reset", `username=${t.username}`);
      return reply(req, 200, { ok: true });
    }
  }
  return reply(req, 400, { ok: false, error: "unknown_action" });
});
