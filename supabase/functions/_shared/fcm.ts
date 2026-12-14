// Firebase Cloud Messaging (HTTP v1): service account দিয়ে চাবি বানানো, বার্তা গড়া, ফল বোঝা।
// service account শুধু Edge Function-এর secret FCM_SERVICE_ACCOUNT-এ থাকে; ডাটাবেজ, অ্যাপ বা রিপোতে কখনো নয়।

export type ServiceAccount = { project_id: string; client_email: string; private_key: string };
export type PushMsg = { title: string; body: string; page: string; tag: string; nid?: number };

/** secret থেকে service account পড়া; ভুল হলে বাংলায় কারণ */
export function parseServiceAccount(raw: string | undefined): ServiceAccount {
  if (!raw) throw new Error("FCM_SERVICE_ACCOUNT secret দেওয়া হয়নি");
  let o: Record<string, unknown>;
  try { o = JSON.parse(raw); } catch { throw new Error("FCM_SERVICE_ACCOUNT সঠিক JSON নয়"); }
  const sa = { project_id: String(o.project_id ?? ""), client_email: String(o.client_email ?? ""), private_key: String(o.private_key ?? "") };
  if (!sa.project_id || !sa.client_email || !sa.private_key.includes("PRIVATE KEY")) {
    throw new Error("service account-এ project_id, client_email বা private_key নেই");
  }
  return sa;
}

const b64url = (b: Uint8Array | string): string => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : b;
  let s = "";
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/** PEM (PKCS#8) → সই করার চাবি */
export async function importKey(pem: string): Promise<CryptoKey> {
  const body = pem.replace(/\\n/g, "\n").replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
}

/** Google-এর কাছে চাওয়ার জন্য সই করা JWT (১ ঘণ্টা) */
export async function signedJwt(sa: ServiceAccount, nowSec = Math.floor(Date.now() / 1000), key?: CryptoKey): Promise<string> {
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat: nowSec, exp: nowSec + 3600,
  }));
  const input = head + "." + claim;
  const k = key ?? await importKey(sa.private_key);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", k, new TextEncoder().encode(input)));
  return input + "." + b64url(sig);
}

// access token ~৫০ মিনিট মনে রাখা (একই চলমান Edge Function-এর ভেতরে)
let cached: { token: string; until: number; who: string } | null = null;
export async function accessToken(sa: ServiceAccount, fetchFn: typeof fetch = fetch): Promise<string> {
  if (cached && cached.who === sa.client_email && cached.until > Date.now()) return cached.token;
  const r = await fetchFn("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: await signedJwt(sa) }),
  });
  const j = await r.json().catch(() => ({})) as Record<string, unknown>;
  if (typeof j.access_token !== "string") {
    throw new Error("Firebase-এ ঢোকা যায়নি: " + String(j.error_description ?? j.error ?? r.status));
  }
  cached = { token: j.access_token, until: Date.now() + 50 * 60_000, who: sa.client_email };
  return j.access_token;
}
export const forgetToken = () => { cached = null; };

/** ৯.২১-এর মতো শুধু data বার্তা: অ্যাপের service worker নিজে দেখায় (ট্যাগ একই হলে আগেরটা বদলায়) */
export function buildMessage(token: string, m: PushMsg, ttlSec = 86400): Record<string, unknown> {
  const data: Record<string, string> = {
    title: String(m.title).slice(0, 120), body: String(m.body).slice(0, 500),
    url: String(m.page || "home"), tag: String(m.tag || "uif"),
  };
  if (m.nid != null) data.nid = String(m.nid);
  return { message: { token, data, webpush: { headers: { Urgency: "high", TTL: String(ttlSec) } } } };
}

/** ফল: ok = গেছে; bad = টোকেন বাতিল (মুছে দিতে হবে); নইলে সাময়িক সমস্যা */
export function classify(status: number, text: string): "ok" | "bad" | "retry" {
  if (status === 200) return "ok";
  if (status === 404 || /UNREGISTERED|registration-token-not-registered|INVALID_ARGUMENT/.test(text)) return "bad";
  return "retry";
}

export const sendUrl = (sa: ServiceAccount) => `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`;

/** একটি ফোনে পাঠানো */
export async function sendOne(sa: ServiceAccount, at: string, token: string, m: PushMsg, ttlSec = 86400,
  fetchFn: typeof fetch = fetch): Promise<{ result: "ok" | "bad" | "retry"; status: number; text: string }> {
  try {
    const r = await fetchFn(sendUrl(sa), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + at },
      body: JSON.stringify(buildMessage(token, m, ttlSec)),
    });
    const text = r.status === 200 ? "" : (await r.text()).slice(0, 300);
    return { result: classify(r.status, text), status: r.status, text };
  } catch (e) {
    return { result: "retry", status: 0, text: String((e as Error)?.message ?? e).slice(0, 300) };
  }
}
