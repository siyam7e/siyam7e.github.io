// চালানো: deno test supabase/functions/_shared/pw_test.ts
import { createHash, createHmac } from "node:crypto";
import { legacyMatches, passwordProblem, PW_MSG, s2hex } from "./pw.ts";

function assertEq(got: unknown, want: unknown, label: string) {
  if (got !== want) throw new Error(`${label}: পাওয়া গেল ${got}, হওয়া উচিত ${want}`);
}

// Apps Script-এর computeHmacSha256Signature(মান, চাবি) = HMAC(চাবি, মান) — আলাদা পদ্ধতিতে একই হিসাব
function appsScriptS2(salt: string, pw: string, n: number): string {
  let b = createHmac("sha256", Buffer.from(pw, "utf8")).update(Buffer.from(salt, "utf8")).digest();
  for (let i = 1; i < n; i++) b = createHmac("sha256", Buffer.from(pw, "utf8")).update(b).digest();
  return b.toString("hex");
}

Deno.test("s2 হ্যাশ Apps Script-এর সাথে মেলে", async () => {
  for (const [salt, pw, n] of [["3f9a0c1d2e4b5a6c", "Siyam#2025", 1500], ["abc", "পাসওয়ার্ড১২৩", 1500], ["x", "a", 1]] as const) {
    assertEq(await s2hex(salt, pw, n), appsScriptS2(salt, pw, n), `s2 ${pw}`);
  }
});

Deno.test("পুরনো পাসওয়ার্ড যাচাই", async () => {
  const s2 = { kind: "s2", iters: 1500, salt: "3f9a0c1d2e4b5a6c", hash: appsScriptS2("3f9a0c1d2e4b5a6c", "Mitu@4521", 1500) };
  assertEq(await legacyMatches(s2, "Mitu@4521"), true, "s2 ঠিক");
  assertEq(await legacyMatches(s2, "Mitu@4522"), false, "s2 ভুল");
  assertEq(await legacyMatches({ ...s2, hash: s2.hash.toUpperCase() }, "Mitu@4521"), true, "বড় হাতের hex");
  assertEq(await legacyMatches({ ...s2, iters: 1000 }, "Mitu@4521"), false, "ভুল বার");
  assertEq(await legacyMatches({ ...s2, iters: 0 }, "Mitu@4521"), false, "অবৈধ বার");
  const sh = { kind: "sha256", iters: 1, salt: "lbn", hash: createHash("sha256").update("lbn" + "রহিম৯৯x").digest("hex") };
  assertEq(await legacyMatches(sh, "রহিম৯৯x"), true, "sha256 ঠিক");
  assertEq(await legacyMatches(sh, ""), false, "খালি পাসওয়ার্ড");
});

Deno.test("সহজ পাসওয়ার্ড আটকানো (9.21-এর নিয়ম)", () => {
  const cases: [string, string, string, string | null][] = [
    ["abc12", "", "", "pw_short"],
    ["aaaaaaa", "", "", "pw_same_chars"],
    ["১১১১১১", "", "", "pw_same_chars"],
    ["123456789", "", "", "pw_sequence"],
    ["234567", "", "", "pw_sequence"],
    ["fedcba", "", "", "pw_sequence"],
    ["qwerty", "", "", "pw_sequence"],
    ["Password", "", "", "pw_common"],
    ["bangladesh", "", "", "pw_common"],
    ["xbina2025", "bina", "বীণা", "pw_name"],
    ["আমিরহিম১", "rahim", "রহিম", "pw_name"],
    ["01712345678", "", "", "pw_phone"],
    ["+966512345678", "", "", "pw_phone"],
    ["a".repeat(73), "", "", "pw_long"],
    ["নীল-আকাশ৭", "bina", "বীণা", null],
    ["Mitu@4521", "mitu", "মিতু", "pw_name"],
    ["Tiger#4521", "mitu", "মিতু", null],
  ];
  for (const [pw, un, name, want] of cases) assertEq(passwordProblem(pw, un, name), want, pw);
  for (const c of cases) if (c[3]) assertEq(typeof PW_MSG[c[3]], "string", "বার্তা " + c[3]);
});
