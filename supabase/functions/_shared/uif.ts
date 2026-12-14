// UIF Edge Function-গুলোর সাধারণ অংশ।
// গোপন চাবি (secret key) শুধু এখানে, সার্ভারে পড়া হয়; কখনো উত্তরে ফেরত যায় না।
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";
import { PW_MSG } from "./pw.ts";

const URL = Deno.env.get("SUPABASE_URL")!;

// নতুন চাবি (sb_secret_ / sb_publishable_) থাকলে সেটা, না থাকলে পুরনো চাবি
function key(jsonVar: string, legacyVar: string): string {
  try {
    const o = JSON.parse(Deno.env.get(jsonVar) ?? "{}");
    if (o && typeof o.default === "string" && o.default) return o.default;
  } catch { /* পুরনো চাবিতে ফিরে যাই */ }
  const v = Deno.env.get(legacyVar);
  if (!v) throw new Error("missing " + legacyVar);
  return v;
}
const SECRET = key("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
const PUBLISHABLE = key("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
const OPTS = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

/** সব তালা এড়িয়ে চলে: শুধু যাচাইয়ের পরে ব্যবহার করুন */
export const adminClient = (): SupabaseClient => createClient(URL, SECRET, OPTS);
/** সাধারণ (পাবলিক) চাবি: লগইনের পাসওয়ার্ড যাচাইয়ে */
export const publicClient = (): SupabaseClient => createClient(URL, PUBLISHABLE, OPTS);

// ইউজারনেম থেকে কৃত্রিম ইমেইল (কোথাও মেইল যায় না)
export const EMAIL_DOMAIN = "uif.invalid";
export const emailOf = (username: string) => `${username}@${EMAIL_DOMAIN}`;
export const USERNAME_RE = /^[a-z0-9._]{3,20}$/;

// ---------- উত্তর ও CORS ----------
const ALLOWED = new Set(["https://siyam7e.github.io", "http://localhost:8080", "http://127.0.0.1:8080"]);
function corsHeaders(req: Request): Record<string, string> {
  const o = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED.has(o) ? o : "https://siyam7e.github.io",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
export function reply(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
export const preflight = (req: Request) => new Response(null, { status: 204, headers: corsHeaders(req) });

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const t = await req.text();
    if (t.length > 20_000) return null;
    const v = JSON.parse(t);
    return v && typeof v === "object" ? v as Record<string, unknown> : null;
  } catch { return null; }
}

export function clientIp(req: Request): string {
  const xf = req.headers.get("x-forwarded-for") ?? "";
  return (xf.split(",")[0] || req.headers.get("x-real-ip") || "").trim().slice(0, 64);
}

// ---------- টোকেন ও হ্যাশ ----------
export function bearer(req: Request): string {
  const h = req.headers.get("authorization") ?? "";
  return h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";
}
/** টোকেনের ভেতরের তথ্য পড়া (যাচাই নয়: যাচাই হয় auth.getUser দিয়ে) */
export function claims(jwt: string): Record<string, unknown> {
  try {
    const p = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(p + "=".repeat((4 - p.length % 4) % 4)));
  } catch { return {}; }
}
export { legacyMatches, passwordProblem, PW_MSG, safeEqual, sha256hex } from "./pw.ts";
export type { Legacy } from "./pw.ts";

// ---------- ভুলের বাংলা বার্তা (অ্যাপ সরাসরি দেখাতে পারে) ----------
const MSG: Record<string, string> = {
  ...PW_MSG,
  wrong: "ইউজারনেম বা পাসওয়ার্ড ভুল",
  locked: "অনেকবার ভুল হয়েছে — ১০ মিনিট পর আবার চেষ্টা করুন",
  disabled: "এই অ্যাকাউন্ট বন্ধ আছে — অ্যাডমিনের সাথে যোগাযোগ করুন",
  suspended: "আপনার অ্যাকাউন্ট সাময়িকভাবে স্থগিত",
  maint: "অ্যাপের রক্ষণাবেক্ষণের কাজ চলছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
  need_2fa: "Authenticator অ্যাপের কোড দিন",
  must_2fa: "আগে 2FA (Authenticator অ্যাপ) চালু করুন",
  must_change_pw: "আগে নিজের নতুন পাসওয়ার্ড দিন",
  login_required: "আবার লগইন করুন",
  admin_only: "শুধু অ্যাডমিন পারেন",
  old_wrong: "বর্তমান পাসওয়ার্ড ভুল",
  pw_same: "নতুন পাসওয়ার্ড আগেরটা থেকে আলাদা হতে হবে",
  legacy_pw_rejected: "পুরনো পাসওয়ার্ডটি আর চলবে না — অ্যাডমিনের কাছ থেকে নতুন পাসওয়ার্ড নিন",
  server: "সার্ভারে সমস্যা — একটু পরে আবার চেষ্টা করুন",
};
/** ভুলের উত্তর: কোড + বাংলা বার্তা (+ বাড়তি তথ্য) */
export function fail(req: Request, status: number, error: string, extra: Record<string, unknown> = {}): Response {
  return reply(req, status, { ok: false, error, msg: MSG[error] ?? "", ...extra });
}

// ---------- কে ডাকছেন ----------
export type Caller = {
  id: string; jwt: string; sessionId: string | null; username: string; name: string; role: string; active: boolean; mustChange: boolean;
  block: string | null;   // null = কাজ করতে পারেন; নইলে login_required / suspended / maint / need_2fa
  mfa: boolean;           // 2FA চালু আছে কি না
};
/** টোকেন Supabase দিয়ে যাচাই করে ব্যবহারকারী ও প্রোফাইল ফেরত দেয়; না হলে null */
export async function getCaller(req: Request, db: SupabaseClient): Promise<Caller | null> {
  const jwt = bearer(req);
  if (!jwt) return null;
  const { data, error } = await db.auth.getUser(jwt);
  if (error || !data?.user) return null;
  const { data: p } = await db.from("profiles")
    .select("username, display_name, role, active, must_change_pw").eq("user_id", data.user.id).maybeSingle();
  if (!p) return null;
  const c = claims(jwt);
  const { data: ac } = await db.rpc("srv_access", { p_user: data.user.id, p_aal: typeof c.aal === "string" ? c.aal : "aal1" });
  return { id: data.user.id, jwt, sessionId: typeof c.session_id === "string" ? c.session_id : null, username: p.username,
           name: p.display_name, role: p.role, active: p.active, mustChange: p.must_change_pw,
           block: ac ? (ac.block ?? null) : "server", mfa: !!ac?.mfa };
}
