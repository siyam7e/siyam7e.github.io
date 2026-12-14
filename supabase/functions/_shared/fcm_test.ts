// চালানো: deno test supabase/functions/_shared/fcm_test.ts
import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { accessToken, buildMessage, classify, forgetToken, parseServiceAccount, sendOne, signedJwt } from "./fcm.ts";

function assertEq(got: unknown, want: unknown, label: string) {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${label}: পাওয়া ${JSON.stringify(got)}, হওয়া উচিত ${JSON.stringify(want)}`);
}
const dec = (s: string) => JSON.parse(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4)));

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
// Google-এর JSON-এ নতুন লাইন "\n" লেখা থাকে
const pem = (privateKey.export({ type: "pkcs8", format: "pem" }) as string);
const sa = parseServiceAccount(JSON.stringify({ project_id: "uif-test", client_email: "push@uif-test.iam.gserviceaccount.com", private_key: pem }));

Deno.test("JWT: সঠিক সই ও দাবি", async () => {
  const jwt = await signedJwt(sa, 1_700_000_000);
  const [h, c, s] = jwt.split(".");
  assertEq(dec(h), { alg: "RS256", typ: "JWT" }, "মাথা");
  const cl = dec(c);
  assertEq([cl.iss, cl.aud, cl.scope, cl.exp - cl.iat], ["push@uif-test.iam.gserviceaccount.com", "https://oauth2.googleapis.com/token",
    "https://www.googleapis.com/auth/firebase.messaging", 3600], "দাবি");
  const sig = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4)), (x) => x.charCodeAt(0));
  const ok = verify("RSA-SHA256", new TextEncoder().encode(h + "." + c), createPublicKey(publicKey.export({ type: "spki", format: "pem" })), sig);
  assertEq(ok, true, "সই মেলে");
});

Deno.test("service account: ভুল হলে বাংলা কারণ", () => {
  for (const [raw, part] of [[undefined, "দেওয়া হয়নি"], ["{x", "JSON"], ['{"project_id":"p"}', "client_email"]] as const) {
    try { parseServiceAccount(raw); throw new Error("আটকানো উচিত ছিল"); } catch (e) {
      if (!(e as Error).message.includes(part)) throw e;
    }
  }
});

Deno.test("বার্তা ও ফল বোঝা (৯.২১-এর মতো)", () => {
  assertEq(buildMessage("T", { title: "শিরোনাম", body: "লেখা", page: "", tag: "pend", nid: 7 }), {
    message: { token: "T", data: { title: "শিরোনাম", body: "লেখা", url: "home", tag: "pend", nid: "7" },
      webpush: { headers: { Urgency: "high", TTL: "86400" } } },
  }, "বার্তা");
  assertEq(classify(200, ""), "ok", "২০০");
  assertEq(classify(404, ""), "bad", "৪০৪");
  assertEq(classify(400, '{"error":{"status":"INVALID_ARGUMENT"}}'), "bad", "ভুল টোকেন");
  assertEq(classify(403, '{"details":[{"errorCode":"UNREGISTERED"}]}'), "bad", "নিবন্ধন বাতিল");
  assertEq(classify(503, "unavailable"), "retry", "সাময়িক");
  assertEq(classify(401, ""), "retry", "চাবির মেয়াদ");
});

Deno.test("access token মনে রাখা ও পাঠানো", async () => {
  forgetToken();
  let calls = 0;
  const fake = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    if (u.startsWith("https://oauth2.googleapis.com/token")) {
      calls++;
      const p = new URLSearchParams(String(init?.body));
      assertEq(p.get("grant_type"), "urn:ietf:params:oauth:grant-type:jwt-bearer", "grant");
      return new Response(JSON.stringify({ access_token: "AT" + calls }), { status: 200 });
    }
    assertEq(u, "https://fcm.googleapis.com/v1/projects/uif-test/messages:send", "ঠিকানা");
    assertEq((init?.headers as Record<string, string>).Authorization, "Bearer AT1", "চাবি");
    const tok = JSON.parse(String(init?.body)).message.token;
    return tok === "dead" ? new Response('{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}', { status: 404 })
      : new Response("{}", { status: 200 });
  }) as typeof fetch;
  const at = await accessToken(sa, fake);
  assertEq(await accessToken(sa, fake), at, "দ্বিতীয়বার আবার চাওয়া নয়");
  assertEq(calls, 1, "একবারই");
  assertEq((await sendOne(sa, at, "live", { title: "a", body: "b", page: "home", tag: "t" }, 86400, fake)).result, "ok", "গেছে");
  assertEq((await sendOne(sa, at, "dead", { title: "a", body: "b", page: "home", tag: "t" }, 86400, fake)).result, "bad", "বাতিল");
  const boom = (() => Promise.reject(new Error("net down"))) as typeof fetch;
  assertEq((await sendOne(sa, at, "x", { title: "a", body: "b", page: "home", tag: "t" }, 86400, boom)).result, "retry", "নেট নেই");
  forgetToken();
});
