// পাসওয়ার্ডের নিয়ম ও পুরনো Apps Script পাসওয়ার্ড যাচাই (সার্ভার 9.21 থেকে)।
// এখানে কোনো import নেই, যাতে আলাদা করে পরীক্ষা করা যায় (pw_test.ts)।

// ---------- সহজ পাসওয়ার্ড আটকানো (9.21-এর pwWeak) ----------
const COMMON = new Set([
  "password", "passw0rd", "password1", "qwerty", "qwerty123", "abc123", "abcd1234", "123123", "112233", "121212", "123321",
  "1234567890", "12345678", "iloveyou", "admin", "admin123", "uif123", "uif1234", "bangladesh", "allah", "asdfgh", "zxcvbn",
  "000000", "111111", "123456", "654321",
]);
const KEY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

export const PW_MSG: Record<string, string> = {
  pw_short: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে",
  pw_long: "পাসওয়ার্ড ৭২ অক্ষরের বেশি হতে পারবে না",
  pw_same_chars: "সব অক্ষর একই — এমন সহজ পাসওয়ার্ড নেওয়া যাবে না",
  pw_sequence: "ক্রমিক অক্ষর/সংখ্যা (যেমন 123456, abcdef) — এমন সহজ পাসওয়ার্ড নেওয়া যাবে না",
  pw_common: "খুব পরিচিত পাসওয়ার্ড — অন্য কিছু দিন",
  pw_name: "পাসওয়ার্ডে নিজের ইউজারনেম বা নাম রাখা যাবে না",
  pw_phone: "ফোন নাম্বার পাসওয়ার্ড হিসেবে নেওয়া যাবে না",
};

function consecutive(x: string): boolean {
  for (let i = 1; i < x.length; i++) if (x.charCodeAt(i) - x.charCodeAt(i - 1) !== 1) return false;
  return true;
}

/** ভুলের কোড (PW_MSG-এ বাংলা বার্তা), অথবা null = ঠিক আছে */
export function passwordProblem(pw: string, username = "", name = ""): string | null {
  const lw = pw.toLowerCase();
  const squash = (x: string) => x.replace(/\s+/g, "").toLowerCase();
  if ([...pw].length < 6) return "pw_short";
  if (new TextEncoder().encode(pw).length > 72) return "pw_long";            // Supabase (bcrypt) ৭২ বাইটের বেশি পড়ে না
  if (/^(.)\1+$/su.test(pw)) return "pw_same_chars";
  const rev = [...lw].reverse().join("");
  if (consecutive(lw) || consecutive(rev)) return "pw_sequence";
  if (KEY_ROWS.some((r) => r.includes(lw) || [...r].reverse().join("").includes(lw))) return "pw_sequence";   // qwerty…
  if (COMMON.has(lw)) return "pw_common";
  if ((username && lw.includes(username.toLowerCase())) || (name && squash(name).length >= 3 && squash(pw).includes(squash(name)))) return "pw_name";
  if (/^\+?\d{10,15}$/.test(pw)) return "pw_phone";
  return null;
}

// ---------- পুরনো পাসওয়ার্ড ----------
const enc = new TextEncoder();
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function sha256hex(s: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s))));
}

/** 9.21-এর pwH2: পাসওয়ার্ডকে চাবি করে HMAC-SHA256 — প্রথমে লবণের ওপর, তারপর আগের ফলের ওপর মোট n বার */
export async function s2hex(salt: string, pw: string, n: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  let b = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(salt)));
  for (let i = 1; i < n; i++) b = new Uint8Array(await crypto.subtle.sign("HMAC", key, b));
  return hex(b);
}

/** সমান সময়ে তুলনা (অনুমান করে মেলানো ঠেকাতে) */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export type Legacy = { kind: string; iters: number; salt: string; hash: string };
/** পুরনো পাসওয়ার্ড মেলে কি না: sha256 = SHA-256(লবণ + পাসওয়ার্ড), s2 = উপরের HMAC */
export async function legacyMatches(l: Legacy, pw: string): Promise<boolean> {
  if (!pw) return false;
  let h: string;
  if (l.kind === "s2") {
    const n = Number(l.iters);
    if (!Number.isInteger(n) || n < 1 || n > 100000) return false;
    h = await s2hex(String(l.salt), pw, n);
  } else {
    h = await sha256hex(String(l.salt) + pw);
  }
  return safeEqual(h, String(l.hash).toLowerCase());
}
