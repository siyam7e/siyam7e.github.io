// UIF Edge Function-গুলোর সাধারণ অংশ।
// গোপন চাবি (secret key) শুধু এখানে, সার্ভারে পড়া হয়; কখনো উত্তরে ফেরত যায় না।
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";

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
export async function sha256hex(s: string): Promise<string> {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
/** সমান সময়ে তুলনা (অনুমান করে মেলানো ঠেকাতে) */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// ---------- পাসওয়ার্ডের নিয়ম (অ্যাপের নিয়মের মতো) ----------
// ফেরত দেয় ভুলের কোড, অথবা null (ঠিক আছে)
export function passwordProblem(pw: string): string | null {
  if (pw.length < 6) return "pw_short";
  if (pw.length > 72) return "pw_long";
  if (/^(.)\1+$/.test(pw)) return "pw_simple";                  // 111111, aaaaaa
  const lower = pw.toLowerCase();
  const seqs = ["0123456789", "abcdefghijklmnopqrstuvwxyz", "qwertyuiop", "asdfghjkl"];
  for (const s of seqs) {
    if (s.includes(lower) || [...s].reverse().join("").includes(lower)) return "pw_simple";   // 123456, 654321, abcdef
  }
  if (["password", "password1", "12345678", "iloveyou", "bangladesh", "uif123", "uif1234"].includes(lower)) return "pw_simple";
  return null;
}

// ---------- কে ডাকছেন ----------
export type Caller = { id: string; jwt: string; sessionId: string | null; username: string; name: string; role: string; active: boolean; mustChange: boolean };
/** টোকেন Supabase দিয়ে যাচাই করে ব্যবহারকারী ও প্রোফাইল ফেরত দেয়; না হলে null */
export async function getCaller(req: Request, db: SupabaseClient): Promise<Caller | null> {
  const jwt = bearer(req);
  if (!jwt) return null;
  const { data, error } = await db.auth.getUser(jwt);
  if (error || !data?.user) return null;
  const { data: p } = await db.from("profiles")
    .select("username, display_name, role, active, must_change_pw").eq("user_id", data.user.id).maybeSingle();
  if (!p) return null;
  const sid = claims(jwt).session_id;
  return { id: data.user.id, jwt, sessionId: typeof sid === "string" ? sid : null, username: p.username, name: p.display_name,
           role: p.role, active: p.active, mustChange: p.must_change_pw };
}
