// সার্ভার 9.14: অডিটের প্রথম দফা — নকল শিটে পরীক্ষা (কাল্পনিক নাম)
// চালান: node srv-9.14.js   (অন্য সংস্করণ: SRV=<ফাইল> node srv-9.14.js)
const { load } = require("./srv-mock");
const assert = require("assert");
const ADM = { name: "অ্যাডমিন", username: "admin", role: "admin" };
const CSH = { name: "করিম", username: "karim", role: "cashier" };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; console.log("  ✓ " + m); };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + " — got " + JSON.stringify(a)); pass++; console.log("  ✓ " + m); };
const thr = (f, re, m) => { let e = null; try { f(); } catch (x) { e = x; } ok(e && re.test(e.message), m + (e ? "" : " (ত্রুটি আসেনি)")); };
const CH = ["নাম", "নাম সংখ্যা", "জানু", "ফেব্রু", "মার্চ", "এপ্রি", "মে", "জুন", "জুলা", "আগ", "সেপ্টে", "অক্টো", "নভে", "ডিসে", "অবস্থা"];
const PH = ["আইডি", "সময়", "সদস্য", "শেষ ৪", "টাকা", "তারিখ", "ধরন", "মাস", "মাধ্যম", "অবস্থা", "কে", "কখন", "ইতিহাস", "নোট", "সময় অঞ্চল"];
const row = (n, s, paid, st) => { const r = [n, s]; for (let m = 0; m < 12; m++) r.push(paid.includes(m) ? 1000 * s : ""); r.push(st || ""); return r; };
function base(extra, props) {
  const d = {
    Contributions: [CH, row("রহিম", 2, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), row("করিম", 1, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), row("সালাম", 1, [0, 1, 2], "নিষ্ক্রিয়")],
    Special: [["আইডি", "তারিখ", "সদস্য", "টাকা", "মাস", "নোট", "কে", "কখন", "উৎস"]],
    Users: [["নাম", "ইউজার", "পাস", "ভূমিকা", "অবস্থা", "শেষ", "বদল"], ["অ্যাডমিন", "admin", "", "admin", "চালু"], ["করিম", "karim", "", "cashier", "চালু"], ["রহিম", "rahim", "", "member", "চালু"], ["সালাম", "salam", "", "member", "চালু"]],
    Fines: [["সদস্য", "টাকা", "অবস্থা", "মাস", "আইডি", "সময়", "কারণ"], ["রহিম", 400, "paid", "মে", "F1", "06-05-2026", "x"]],
    Payments: [PH],
    Arrears: [["সদস্য", "টাকা", "অবস্থা", "মাস", "আইডি", "বছর", "মাস নং", "সময়", "সংশোধন", "আসল সদস্য"], ["রহিম", "3000", "due", "নভে ২০২৫", "A1", "2025", "10", "x", "", "রহিম"]],
    "Contributions_2025": [CH, row("রহিম", 2, [])],
    Members: [["নাম"], ["রহিম"], ["করিম"]],
    MemberIDs: [["আইডি", "বর্তমান নাম", "আগের নাম", "যোগ হয়েছে"], ["M-01", "রহিম", "", ""], ["M-02", "করিম", "", ""]],
    Summary: [["key", "val"], ["prev", 0]],
  };
  if (extra) extra(d);
  return load(d, Object.assign({ set_year: "2026", fa_start: "x", cash_on: "1" }, props || {}));
}

console.log("১.৪ নাম বদলালে আগের বছরের বকেয়া ও আগের বছরের ছকেও নাম বদলায়");
{ const A = base(); A.renameEverywhere("রহিম", "রহিম উদ্দিন");
  eq([A.SH.Arrears.d[1][0], A.SH.Arrears.d[1][9]], ["রহিম উদ্দিন", "রহিম উদ্দিন"], "Arrears ঘর A ও J");
  eq(A.SH.Contributions_2025.d[1][0], "রহিম উদ্দিন", "Contributions_2025-এর সারি");
  eq(A.SH.Users.d[3][0], "রহিম উদ্দিন", "Users (আগের মতো)"); }

console.log("১.৫ বছর দেরিতে বন্ধ: জানুয়ারির শেষ সময় বাড়ে");
{ const A = base(); const base5 = Date.UTC(2027, 0, 5, 21);
  A.P.set_year = "2027"; A.propsFresh();
  eq(A.fnDl(2027, 0), base5, "বন্ধের তথ্য না থাকলে ৫ জানুয়ারি");
  A.P.yc_2027 = String(Date.UTC(2026, 11, 30, 6)); A.propsFresh();
  eq(A.fnDl(2027, 0), base5, "৩০ ডিসেম্বর বন্ধ: ৫ জানুয়ারিই (কম নয়)");
  A.P.yc_2027 = String(Date.UTC(2027, 0, 2, 6)); A.propsFresh();
  eq(A.fnDl(2027, 0), Date.UTC(2027, 0, 7, 21), "২ জানুয়ারি বন্ধ: বন্ধের দিন থেকে ৫ দিন = ৭ জানুয়ারি");
  A.P.yc_2027 = String(Date.UTC(2027, 0, 9, 6)); A.propsFresh();
  eq(A.fnDl(2027, 0), Date.UTC(2027, 0, 14, 21), "৯ জানুয়ারি বন্ধ: ১৪ জানুয়ারি সৌদি রাত ১২টা");
  eq(A.ownDl(2027, 0, "-360"), Date.UTC(2027, 0, 14, 21), "নিজের দেশের সময় থাকলেও বাড়ানো সময় সবার জন্য এক");
  eq(A.fnDl(2027, 1), Date.UTC(2027, 1, 5, 21), "ফেব্রুয়ারি অপরিবর্তিত");
  eq(A.settings().jdl, Date.UTC(2027, 0, 14, 21), "অ্যাপের জন্য settings.jdl"); }

console.log("২.১ নিজের টাকা নিজে যাচাই/ক্যাশ জমা → অ্যাডমিনদের push");
{ const A = base(); const tot = (n) => A.pkCalc(n).reduce((a, x) => a + x.amt, 0);   // ৮ ডিসেম্বর: ডিসেম্বরের শেষ সময় পেরিয়েছে → বকেয়া একসাথে
  A.payAction({ action: "pay_cash", member: "করিম", amount: tot("করিম"), type: "all" }, CSH);
  const pq = A.getPQ(), sp = pq.filter((x) => /নিজের টাকা নিজে যাচাই/.test(x.msg.t));
  eq(sp.length, 1, "ক্যাশিয়ার নিজের ক্যাশ জমা নিলে একটি push");
  eq(sp[0].users, ["admin"], "শুধু অ্যাডমিন পান"); ok(/ক্যাশ জমা নিয়েছেন/.test(sp[0].msg.b), "বার্তায় ক্যাশ জমা");
  A.propsFresh(); A.payAction({ action: "pay_cash", member: "রহিম", amount: tot("রহিম"), type: "all" }, CSH);
  eq(A.getPQ().filter((x) => /নিজের টাকা নিজে যাচাই/.test(x.msg.t)).length, 1, "অন্যের ক্যাশ জমায় নতুন push নয়"); }
{ const A = base((d) => { d.Contributions[2] = row("করিম", 1, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    d.Payments.push(["P1", "08-12-2026 09:00", "করিম", "1234", "1000", "08-12-2026", "চাঁদা", "ডিসে", "MFS", "পেন্ডিং", "", "", "", "", "-180"]); });
  A.payAction({ action: "pay_set", id: "P1", status: "a" }, CSH);
  const sp = A.getPQ().filter((x) => /নিজের টাকা নিজে যাচাই/.test(x.msg.t));
  eq(sp.length, 1, "ক্যাশিয়ার নিজের রিকোয়েস্ট \"জমা হয়েছে\" করলে push"); ok(/নিজেই "জমা হয়েছে" করেছেন/.test(sp[0].msg.b), "বার্তায় নিজে যাচাই"); }

console.log("২.৪ এক মাসে একটির বেশি জরিমানা নয়");
{ const A = base();
  thr(() => A.adminAction({ action: "fine_add", member: "রহিম", amount: 200, status: "due", month: 4 }, ADM), /এক মাসে একটির বেশি জরিমানা নয়/, "মে-তে পরিশোধিত জরিমানা থাকলেও নতুনটি আটকায়");
  A.adminAction({ action: "fine_add", member: "রহিম", amount: 200, status: "paid", month: 6 }, ADM);
  thr(() => A.adminAction({ action: "fine_add", member: "রহিম", amount: 200, status: "due", month: 6 }, ADM), /এক মাসে একটির বেশি/, "জুলাইয়ে দ্বিতীয়টি আটকায়");
  A.adminAction({ action: "fine_add", member: "রহিম", amount: 200, status: "due", month: -1 }, ADM);
  A.adminAction({ action: "fine_add", member: "রহিম", amount: 300, status: "due", month: -1 }, ADM);
  eq(A.SH.Fines.d.filter((r) => r[0] === "রহিম" && r[3] === "পুরোনো").length, 2, "\"পুরোনো\" জরিমানায় বাধা নেই"); }

console.log("৩.২ বছরের লক্ষ্যে নিষ্ক্রিয়ের বাকি চাঁদা নয়");
for (const [st, goal] of [["", 44000], ["নিষ্ক্রিয়", 24000]]) {
  const A = load({ Contributions: [CH, row("ক", 1, [0, 1, 2]), row("খ", 1, [0, 1], st)], Summary: [["k", "v"], ["prev", 0]], Fines: [["a"]], Special: [["a"]], Payments: [["a"]] }, { set_year: "2026" });
  eq(A.glCalc().goal, goal, (st || "সক্রিয়") + ": লক্ষ্য " + goal + (st ? " (খ-এর শুধু দেওয়া ২০০০)" : " (২ জন × ২২,০০০)"));
}

console.log("৩.৬ একই জরিমানার দ্বিতীয় রিকোয়েস্ট নয়");
// রহিমের আর কিছু বাকি নেই (সব মাস + বিশেষ চাঁদা দেওয়া, আগের বছরের বকেয়া নেই) — শুধু জুনের জরিমানা; প্রথম রিকোয়েস্ট "সব একসাথে" পথে যায়
{ const A = base((d) => { d.Fines.push(["রহিম", 400, "due", "জুন", "F2", "06-06-2026", "x"]); d.Arrears.length = 1;
    d.Contributions[1] = row("রহিম", 2, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    [[2, 1000], [5, 4000], [8, 1000], [11, 4000]].forEach(([m, r]) => d.Special.push(["S" + m, "", "রহিম", String(r * 2), CH[2 + m], "", "", "", "x"])); });
  const R = { name: "রহিম", username: "rahim", role: "member" };
  A.payAction({ action: "pay_add", amount: 400, date: "08-12-2026", type: "all", method: "ক্যাশ" }, R);
  eq(A.SH.Payments.d.slice(1).map((r) => [r[6], r[7], r[9]]), [["জরিমানা", "জুন", "পেন্ডিং"]], "প্রথম রিকোয়েস্ট গেছে (জুনের জরিমানা, পেন্ডিং)");
  A.propsFresh(); eq(A.pkCalc("রহিম"), null, "পেন্ডিং থাকায় আর বকেয়া দেখায় না");
  thr(() => A.payAction({ action: "pay_add", amount: 400, date: "08-12-2026", type: "fine", fineMonth: "জুন", method: "ক্যাশ" }, { name: "রহিম", username: "rahim", role: "member" }),
    /আগেই যাচাইয়ের অপেক্ষায়/, "দ্বিতীয় রিকোয়েস্ট আটকায়");
  thr(() => A.payAction({ action: "pay_cash", member: "রহিম", amount: 400, type: "fine", fineMonth: "জুন" }, ADM), /আগেই যাচাইয়ের অপেক্ষায়/, "রিকোয়েস্ট পেন্ডিং থাকলে ক্যাশ জমাও আটকায়"); }

console.log("৩.৭ হাতে চাঁদা এন্ট্রি: বিশেষ অংশ বিশেষ খাতে, নির্ধারিতের বেশি নয়");
{ const A = base(); // ডিসে ২০২৬ = বিশেষ ৪০০০/নাম; করিম ১ নাম → নির্ধারিত ৫০০০
  const r1 = A.adminAction({ action: "contrib_set", member: "করিম", month: 11, amount: 5000 }, ADM);
  eq([r1.reg, r1.sp], [1000, 4000], "৫০০০ = নিয়মিত ১০০০ + বিশেষ ৪০০০");
  eq(A.SH.Contributions.d[2][13], 1000, "চাঁদার ঘরে ১০০০");
  const sp = A.SH.Special.d.slice(1).filter((r) => r[2] === "করিম");
  eq(sp.map((r) => [r[3], r[4]]), [["4000", "ডিসে"]], "Special-এ ৪০০০ (ডিসে)");
  A.propsFresh(); const r2 = A.adminAction({ action: "contrib_set", member: "করিম", month: 11, amount: 3000 }, ADM);
  eq([r2.reg, r2.sp], [1000, 2000], "আবার লিখলে বদলায়");
  eq(A.SH.Special.d.slice(1).filter((r) => r[2] === "করিম").map((r) => r[3]), ["2000"], "আগের হাতে-এন্ট্রির সারি বাতিল, নতুন ২০০০");
  A.propsFresh(); thr(() => A.adminAction({ action: "contrib_set", member: "করিম", month: 11, amount: 6000 }, ADM), /(৫০০০|5000) ৳-এর বেশি লেখা যাবে না/, "৬০০০ আটকায়");
  thr(() => A.adminAction({ action: "contrib_set", member: "করিম", month: 0, amount: 1500 }, ADM), /১০০০ ৳-এর বেশি|1000 ৳-এর বেশি/, "সাধারণ মাসে নির্ধারিতের বেশি আটকায়");
  A.propsFresh(); A.adminAction({ action: "contrib_set", member: "করিম", month: 11, amount: 0 }, ADM);
  eq([A.SH.Contributions.d[2][13], A.SH.Special.d.slice(1).filter((r) => r[2] === "করিম").length], ["", 0], "০ দিলে ঘর খালি, বিশেষ সারিও বাতিল"); }
{ const A = base((d) => { d.Special.push(["S9", "", "করিম", "1000", "ডিসে", "", "", "", "পেমেন্ট P9"]); });
  thr(() => A.adminAction({ action: "contrib_set", member: "করিম", month: 11, amount: 5000 }, ADM), /অন্যভাবে বিশেষ চাঁদা জমা/, "অন্য উৎসের বিশেষ চাঁদা মিলিয়ে সীমা");
  A.propsFresh(); const r = A.adminAction({ action: "contrib_set", member: "করিম", month: 11, amount: 4000 }, ADM);
  eq([r.reg, r.sp], [1000, 3000], "৪০০০ চলে (১০০০ অন্যভাবে আগেই)"); }

console.log("৩.৯ শক্ত পাসওয়ার্ড");
{ const A = base();
  ["12345", "111111", "123456", "654321", "abcdef", "password", "Password", "rahim2026", "01712345678", "+966512345678"].forEach((p) => ok(A.pwWeak(p, "rahim", "রহিম"), "সহজ: " + p));
  ok(A.pwWeak("rahim786", "rahim", "রহিম"), "ইউজারনেমসহ আটকায়");
  ["Kh9#mt2q", "nodi-baari-77", "784512"].forEach((p) => eq(A.pwWeak(p, "rahim", "রহিম"), "", "চলবে: " + p));
  const h = A.pwMake("nodi-baari-77"); ok(/^s2\$1500\$[0-9a-f]{16}\$[0-9a-f]{64}$/.test(h), "নতুন সংরক্ষণের রূপ s2$1500$লবণ$hash");
  eq(A.pwCheck(h, "nodi-baari-77").ok, true, "সঠিক পাসওয়ার্ড মেলে"); eq(A.pwCheck(h, "nodi-baari-78").ok, false, "ভুল মেলে না");
  const old = "sha256$abc$" + A.hash("abc", "oldpass99");
  eq([A.pwCheck(old, "oldpass99").ok, A.pwCheck(old, "oldpass99").up], [true, true], "পুরোনো sha256 মেলে, বদলানো দরকার"); }
{ const A = base((d) => { d.Users[3][2] = "sha256$abc$" + require("crypto").createHash("sha256").update("abcoldpass99").digest("hex"); });
  const r = A.login("rahim", "oldpass99");
  ok(r && r.ok, "পুরোনো পাসওয়ার্ডে লগইন চলে");
  ok(/^s2\$/.test(A.SH.Users.d[3][2]), "লগইনের পর নিজে থেকে নতুন পদ্ধতিতে");
  ok(A.login("rahim", "oldpass99").ok, "নতুন পদ্ধতিতেও একই পাসওয়ার্ডে লগইন");
  ok(!A.login("rahim", "wrongpass1").ok, "ভুল পাসওয়ার্ডে নয়"); }
{ const A = base((d) => { d.Users[3][2] = "plain99x"; });
  ok(A.login("rahim", "plain99x").ok, "শিটে সাধারণ লেখা পাসওয়ার্ড চলে"); ok(/^s2\$/.test(A.SH.Users.d[3][2]), "সঙ্গে সঙ্গে নতুন পদ্ধতিতে"); }
{ const A = base();
  thr(() => A.adminAction({ action: "user_pass", username: "rahim", password: "123456" }, ADM), /ক্রমিক/, "অ্যাডমিনের দেওয়া সহজ পাসওয়ার্ডও আটকায়");
  A.adminAction({ action: "user_pass", username: "rahim", password: "Kh9#mt2q" }, ADM); ok(/^s2\$/.test(A.SH.Users.d[3][2]), "অ্যাডমিনের রিসেট নতুন পদ্ধতিতে");
  const u = { sh: A.SH.Users, row: 4, name: "রহিম", username: "rahim", pass: A.SH.Users.d[3][2] };
  thr(() => A.passChange(u, { old: "Kh9#mt2q", password: "qwerty" }), /পরিচিত/, "নিজের বদলেও সহজ পাসওয়ার্ড আটকায়");
  A.passChange(u, { old: "Kh9#mt2q", password: "nodi-baari-77" }); ok(A.pwCheck(A.SH.Users.d[3][2], "nodi-baari-77").ok, "নিজের বদল কাজ করে"); }

console.log(`\n${pass} পরীক্ষা সফল`);
