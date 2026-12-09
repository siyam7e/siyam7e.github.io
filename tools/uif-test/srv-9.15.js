// সার্ভার 9.15: অডিটের দ্বিতীয় দফা — ফেরত দিয়ে নিষ্ক্রিয়, নতুন নাম যোগ, বছর বন্ধ ধাপে ধাপে (নকল শিট, কাল্পনিক নাম)
// চালান: node srv-9.15.js   (অন্য সংস্করণ: SRV=<ফাইল> node srv-9.15.js)
const { load } = require("./srv-mock");
const assert = require("assert");
const ADM = { name: "অ্যাডমিন", username: "admin", role: "admin" };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; console.log("  ✓ " + m); };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + " — got " + JSON.stringify(a)); pass++; console.log("  ✓ " + m); };
const thr = (f, re, m) => { let e = null; try { f(); } catch (x) { e = x; } ok(e && re.test(e.message), m + (e ? " [" + e.message.slice(0, 60) + "]" : " (ত্রুটি আসেনি)")); };
const CH = ["নাম", "নাম সংখ্যা", "জানু", "ফেব্রু", "মার্চ", "এপ্রি", "মে", "জুন", "জুলা", "আগ", "সেপ্টে", "অক্টো", "নভে", "ডিসে", "অবস্থা"];
const PH = ["আইডি", "সময়", "সদস্য", "শেষ ৪", "টাকা", "তারিখ", "ধরন", "মাস", "মাধ্যম", "অবস্থা", "কে", "কখন", "ইতিহাস", "নোট", "সময় অঞ্চল"];
const LH = ["আইডি", "তারিখ", "ধরন", "খাত", "টাকা", "থেকে", "তে", "বিবরণ", "কে", "সময়", "বিনিয়োগ"];
const row = (n, s, paid, st) => { const r = [n, s]; for (let m = 0; m < 12; m++) r.push(paid.includes(m) ? 1000 * s : ""); r.push(st || ""); return r; };
const M11 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
function base(extra, clock) {
  const d = {
    Contributions: [CH, row("রহিম", 2, M11), row("করিম", 1, M11), row("সালাম", 1, [0, 1, 2], "নিষ্ক্রিয়")],
    Special: [["আইডি", "তারিখ", "সদস্য", "টাকা", "মাস", "নোট", "কে", "কখন", "উৎস"]],
    Users: [["নাম", "ইউজার", "পাস", "ভূমিকা", "অবস্থা", "শেষ", "বদল"], ["অ্যাডমিন", "admin", "", "admin", "চালু"], ["রহিম", "rahim", "", "member", "চালু"], ["করিম", "karim", "", "member", "চালু"], ["সালাম", "salam", "", "member", "বন্ধ"]],
    Fines: [["সদস্য", "টাকা", "অবস্থা", "মাস", "আইডি", "সময়", "কারণ"], ["রহিম", 400, "paid", "মে", "F1", "06-05-2026", "x"], ["করিম", 200, "due", "জুন", "F2", "06-06-2026", "x"]],
    Payments: [PH],
    Arrears: [["সদস্য", "টাকা", "অবস্থা", "মাস", "আইডি", "বছর", "মাস নং", "সময়", "সংশোধন", "আসল সদস্য"]],
    Ledger: [LH, ["L-001", "01-03-2026", "in", "গিরবির লাভ", "5000", "", "hand", "", "x", "x", ""], ["L-002", "01-04-2026", "out", "ব্যাংক ট্যাক্স", "500", "hand", "", "", "x", "x", ""]],
    MemberIDs: [["আইডি", "বর্তমান নাম", "আগের নাম", "যোগ হয়েছে"], ["M-01", "রহিম", "", ""], ["M-02", "করিম", "", ""], ["M-03", "সালাম", "", ""]],
    Summary: [["key", "val"], ["prev", 0]],
  };
  if (extra) extra(d);
  return load(d, { set_year: "2026", fa_start: "x", mig3a: "1" }, clock);
}
const rowOf = (A, n) => A.SH.Contributions.d.find((r) => r[0] === n);

console.log("২.৩ ফেরতের হিসাব (১ ফেব্রুয়ারি ২০২৭-এর আগে লাভ নেই)");
{ const A = base();
  eq(A.netProfit(), 5000 - 500 + 400, "নিট লাভ = লাভ ৫০০০ − ট্যাক্স ৫০০ + পরিশোধিত জরিমানা ৪০০");
  const x = A.lvCalc("রহিম");
  eq([x.dep, x.pf, x.total, x.pfOn], [22000, 0, 22000, false], "জমা ২২০০০, লাভ ০ (এখনো ২০২৭-এর ফেব্রুয়ারি নয়)");
  eq(x.waived, 2000 + 8000 + 2000 + 10000, "বাকি চাঁদা (মার্চ/জুন/সেপ্টে-এর বিশেষ + ডিসেম্বর) — কাটা হয় না, শুধু দেখানো");
  eq(x.avail, { hand: 22000 + 11000 + 3000 + 400 + 5000 - 500, bank: 0 }, "হাতে/ব্যাংকে কত আছে"); }
{ const A = base(null, { t: Date.UTC(2027, 1, 2, 6) });
  const x = A.lvCalc("রহিম");
  eq([x.pfOn, x.tot, x.pf, x.total], [true, 33000, Math.round(4900 * 22000 / 33000), 22000 + 3267], "২০২৭-এর ফেব্রুয়ারির পর লাভের অংশ জমার অনুপাতে (নিষ্ক্রিয় সালাম বাদে)"); }

console.log("২.৩ ফেরত দিয়ে নিষ্ক্রিয় (mem_leave)");
{ const A = base(), q = (o) => Object.assign({ action: "mem_leave", row: 2, key: "রহিম", src: "hand", total: 22000 }, o);
  thr(() => A.adminAction(q({ total: 21000 }), ADM), /হিসাব বদলেছে/, "অঙ্ক না মিললে আটকায়");
  thr(() => A.adminAction(q({ src: "" }), ADM), /হাত \/ ব্যাংক/, "হাত/ব্যাংক বাছাই বাধ্যতামূলক");
  thr(() => A.adminAction(q({ src: "bank" }), ADM), /ব্যাংকে আছে/, "ব্যাংকে টাকা না থাকলে আটকায়");
  const before = A.jState()["1100"];
  const r = A.adminAction(q(), ADM); eq(r.total, 22000, "ফেরত ২২০০০");
  const L = A.SH.Ledger.d[A.SH.Ledger.d.length - 1]; eq([L[2], L[3], L[4], L[5]], ["out", "সদস্যকে ফেরত", "22000", "hand"], "আয়-ব্যয়ের খাতায় হাত থেকে খরচ");
  const R = A.SH.Refunds.d[1]; eq([R[2], R[3], R[4], R[5], R[6]], ["রহিম", "22000", "0", "22000", "hand"], "Refunds শিটে রেকর্ড");
  eq(rowOf(A, "রহিম")[14], "নিষ্ক্রিয়", "সদস্য নিষ্ক্রিয়"); eq(A.SH.Users.d[2][4], "বন্ধ", "লগইন বন্ধ");
  const js = A.jState(); eq([js["3200"], before - js["1100"], js["5900"]], [22000, 22000, 0], "Journal: 3200 সদস্যকে ফেরত, নগদ কমেছে, অন্যান্য ব্যয়ে নয়");
  eq(A.pkCalc("রহিম"), null, "এরপর কিছু চাওয়া হয় না");
  thr(() => A.adminAction(q(), ADM), /আগেই ফেরত/, "দ্বিতীয়বার ফেরত হয় না");
  thr(() => A.adminAction({ action: "led_void", id: L[0], reason: "ভুল এন্ট্রি" }, ADM), /বাতিল করা যায় না/, "ফেরতের এন্ট্রি বাতিল হয় না");
  thr(() => A.adminAction({ action: "mem_active", row: 2, key: "রহিম", active: true }, ADM), /সক্রিয় করা যায় না/, "আগের নামে আবার সক্রিয় হয় না");
  thr(() => A.adminAction({ action: "mem_active", row: 3, key: "করিম", active: false }, ADM), /ফেরত দিয়ে নিষ্ক্রিয়/, "পুরোনো নিষ্ক্রিয় বোতাম নতুন পথে পাঠায়");
  const n = A.netProfit(); eq(n, 4900, "ফেরত লাভের হিসাবে খরচ নয়"); }
{ const A = base();
  const x = A.lvCalc("সালাম"); eq([x.inact, x.dep, x.waived], [true, 3000, 0], "৩.৪: আগে নিষ্ক্রিয় সালাম — জমা ৩০০০");
  A.adminAction({ action: "mem_leave", row: 4, key: "সালাম", src: "hand", total: 3000 }, ADM);
  eq(A.SH.Refunds.d[1][2], "সালাম", "আগে নিষ্ক্রিয় সদস্যের ফেরত একবার লেখা যায়"); }
{ const A = base((d) => d.Payments.push(["P1", "x", "রহিম", "1234", "2000", "x", "চাঁদা", "ডিসে", "MFS", "পেন্ডিং", "", "", "", "", ""]));
  thr(() => A.lvCalc("রহিম"), /যাচাইয়ের অপেক্ষায়/, "পেন্ডিং রিকোয়েস্ট থাকলে আগে যাচাই"); }

console.log("২.২ নতুন নাম যোগ (ns_add)");
{ const A = base();
  const p = A.nsPlan({ member: "জামাল", isNew: true, shares: 1 });
  eq([p.past, p.curT, p.total, p.upto], [11000 + 4000, 12000 + 10000, 37000, 11], "আগের বছর ১৫০০০ (ফেব্রু–ডিসে ২০২৫ + ডিসেম্বরের বিশেষ), চলতি বছর ২২০০০");
  thr(() => A.adminAction({ action: "ns_add", member: "জামাল", isNew: true, shares: 1, src: "bank", total: 36000 }, ADM), /হিসাব বদলেছে/, "অঙ্ক না মিললে আটকায়");
  const j0 = A.jState();
  A.adminAction({ action: "ns_add", member: "জামাল", isNew: true, shares: 1, src: "bank", total: 37000 }, ADM);
  const r = rowOf(A, "জামাল"); eq([r[1], r.slice(2, 14).every((v) => v === 1000)], [1, true], "নতুন সারি: ১ নাম, ১২ মাসের ঘরে ১০০০");
  eq(A.SH.Special.d.slice(1).filter((x) => x[2] === "জামাল").map((x) => [x[4], x[3]]), [["মার্চ", "1000"], ["জুন", "4000"], ["সেপ্টে", "1000"], ["ডিসে", "4000"]], "বিশেষ চাঁদা মাস অনুযায়ী");
  eq(A.SH.Summary.d[1][1], 15000, "আগের বছরের অংশ পূর্ববর্তী তহবিলে");
  eq(A.trDeposit("জামাল"), 37000, "রেকর্ডে মোট জমা ৩৭০০০ (ফেরতের হিসাবে লাগবে)");
  ok(A.SH.MemberIDs.d.some((x) => x[1] === "জামাল"), "সদস্য আইডি দেওয়া হয়েছে");
  const L = A.SH.Ledger.d[A.SH.Ledger.d.length - 1]; eq([L[2], L[4], L[5], L[6]], ["tr", "37000", "hand", "bank"], "ব্যাংকে এলে হাত → ব্যাংক স্থানান্তর");
  const j1 = A.jState(); eq([j1["3100"] - j0["3100"], j1["4100"] - j0["4100"], j1["4200"] - j0["4200"], j1["1100"] - j0["1100"]], [15000, 12000, 10000, 37000], "Journal: তহবিল + নিয়মিত + বিশেষ = নগদ ৩৭০০০");
  eq(A.bkAvail().bank, 37000, "ব্যাংকে ৩৭০০০");
  thr(() => A.nsPlan({ member: "জামাল", isNew: true, shares: 1 }), /আগেই আছে/, "একই নামে দ্বিতীয় সদস্য নয়"); }
{ const A = base();
  const p = A.nsPlan({ member: "করিম", isNew: false, shares: 1 });
  A.adminAction({ action: "ns_add", member: "করিম", isNew: false, shares: 1, src: "hand", total: p.total }, ADM);
  const r = rowOf(A, "করিম"); eq([r[1], r[2], r[12], r[13]], [2, 2000, 2000, 1000], "বর্তমান সদস্য: নাম ২, পরিশোধিত মাসে ২০০০, বাকি ডিসেম্বরে নতুন নামের ১০০০");
  eq(A.monDue("করিম", 11).exp - A.monDue("করিম", 11).paid, 1000 + 4000, "ডিসেম্বরে আগের ১ নামের বাকি (১০০০ + বিশেষ ৪০০০) আগের মতোই বাকি");
  thr(() => A.nsPlan({ member: "সালাম", isNew: false, shares: 1 }), /নিষ্ক্রিয়/, "নিষ্ক্রিয় সদস্যের নামে যোগ হয় না");
  thr(() => A.adminAction({ action: "mem_add", name: "নতুন", shares: 1 }, ADM), /নতুন নাম যোগ/, "পুরোনো mem_add নতুন পথে পাঠায়"); }
{ const A = base();
  A.adminAction({ action: "mem_leave", row: 4, key: "সালাম", src: "hand", total: 3000 }, ADM);
  thr(() => A.nsPlan({ member: "সালাম", isNew: true, shares: 1 }), /আগেই আছে|আলাদা নাম/, "ফেরত নেওয়া সদস্যের নামে নতুন সদস্য নয়"); }

console.log("২.৫ বছর বন্ধ ধাপে ধাপে");
const snap = (A) => ({ c: A.SH.Contributions.d.map((r) => r.slice(0, 15)), f: A.SH.Fines.d, s: A.SH.Summary.d, a: A.SH.Arrears.d.map((r) => [r[0], r[1], r[2], r[3], r[5], r[6]]),
  sp: A.SH.Special.d.length, p: A.SH.Payments.d.length, y: A.P.set_year, c26: A.SH.Contributions_2026.d.length });
const prep = (d) => { d.Special.push(["S-001", "x", "রহিম", "1000", "সেপ্টে", "", "x", "x", ""]); d.Payments.push(["P1", "x", "রহিম", "1", "1000", "x", "চাঁদা", "জানু", "MFS", "জমা হয়েছে", "", "", "", "", ""]); };
let full;
{ const A = base(prep);
  A.adminAction({ action: "mem_leave", row: 4, key: "সালাম", src: "hand", total: 3000 }, ADM);
  const r = A.adminAction({ action: "year_close", confirmYear: 2026 }, ADM);
  full = snap(A);
  eq([r.year, r.partial, A.P.set_year, A.P.ycs_2026], [2026, undefined, "2027", undefined], "একবারে শেষ: নতুন বছর ২০২৭, অবস্থা মুছে গেছে");
  eq(r.added, 22000 + 11000 + 3000 + 400 + 1000, "পূর্ববর্তী তহবিলে যোগ (চাঁদা + পরিশোধিত জরিমানা + বিশেষ)");
  eq(A.SH.Summary.d[1][1], r.added, "Summary prev");
  eq(A.SH.Contributions.d.slice(1).map((x) => x[0]), ["রহিম", "করিম"], "টাকা ফেরত পাওয়া নিষ্ক্রিয় সালাম নতুন বছরের ছক থেকে সরেছেন");
  ok(A.SH.Contributions.d.slice(1).every((x) => x.slice(2, 14).every((v) => v === "")), "মাসের ঘর খালি");
  eq(A.SH.Fines.d.slice(1).map((x) => [x[0], x[3]]), [["করিম", "জুন ২০২৬"]], "পরিশোধিত জরিমানা সরেছে, বাকিটা মাস-সালসহ");
  eq(A.SH.Arrears.d.slice(1).map((x) => [x[0], x[1], x[3]]), [["রহিম", "2000", "মার্চ ২০২৬"], ["রহিম", "8000", "জুন ২০২৬"], ["রহিম", "1000", "সেপ্টে ২০২৬"], ["রহিম", "10000", "ডিসে ২০২৬"],
    ["করিম", "1000", "মার্চ ২০২৬"], ["করিম", "4000", "জুন ২০২৬"], ["করিম", "1000", "সেপ্টে ২০২৬"], ["করিম", "5000", "ডিসে ২০২৬"]], "বাকি চাঁদা (নিয়মিত + বিশেষ) বকেয়ায়; নিষ্ক্রিয়ের নয়");
  eq([A.SH.Special.d.length, A.SH.Payments.d.length], [1, 1], "বিশেষ চাঁদা ও টাকার রেকর্ড খালি (শিরোনাম থাকে)");
  eq(A.SH.Contributions_2026.d.length, 4, "আগের বছরের কপিতে সবাই (সালামসহ)");
  thr(() => A.adminAction({ action: "year_close", confirmYear: 2026 }, ADM), /সঠিক বছর/, "আবার বন্ধ করা যায় না");
  thr(() => A.nsPlan({ member: "সালাম", isNew: true, shares: 1 }), /আলাদা নাম/, "ছক থেকে সরার পরেও ফেরত নেওয়া সদস্যের নামে নতুন সদস্য নয়"); }
{ const clk = { t: Date.now() }, A = base(prep, clk);
  A.adminAction({ action: "mem_leave", row: 4, key: "সালাম", src: "hand", total: 3000 }, ADM);
  clk.t += 300000;   // ৫ মিনিট পেরিয়েছে ধরে নেওয়া — প্রতিটি ধাপের পর থামবে
  const steps = []; let r;
  for (let i = 0; i < 8; i++) { r = A.adminAction({ action: "year_close", confirmYear: 2026 }, ADM); if (!r.partial) break; steps.push(r.step);
    if (i === 0) { ok(A.ycBusy(), "মাঝপথে: অবস্থা রাখা আছে"); A.fineAutoRun(); eq(A.SH.Fines.d.length, 3, "মাঝপথে স্বয়ংক্রিয় জরিমানা বসে না"); } }
  eq(steps, [1, 2, 3], "প্রতি চাপে এক ধাপ (১, ২, ৩), তারপর শেষ");
  eq(snap(A), full, "ধাপে ধাপে শেষের ফল একবারে করার মতোই"); }
{ const clk = { t: Date.now() }, A = base(prep, clk);
  clk.t += 300000;
  A.adminAction({ action: "year_close", confirmYear: 2026 }, ADM); A.adminAction({ action: "year_close", confirmYear: 2026 }, ADM); A.adminAction({ action: "year_close", confirmYear: 2026 }, ADM);
  const st = JSON.parse(A.P.ycs_2026); eq(st.s, 3, "তিন ধাপ শেষ");
  st.s = 1; A.P.ycs_2026 = JSON.stringify(st); A.propsFresh();   // ধাপ ২-৩ আবার চালালে (যেমন লেখার পর থেমে গেলে)
  A.adminAction({ action: "year_close", confirmYear: 2026 }, ADM); A.adminAction({ action: "year_close", confirmYear: 2026 }, ADM);
  clk.t = null; const r = A.adminAction({ action: "year_close", confirmYear: 2026 }, ADM);
  eq([r.partial, A.SH.Summary.d[1][1], A.SH.Arrears.d.length - 1], [undefined, 22000 + 11000 + 3000 + 400 + 1000, 8], "আবার চালালেও তহবিল দুবার যোগ হয় না, বকেয়া দুবার লেখা হয় না"); }
{ const A = base((d) => d.Payments.push(["P1", "x", "রহিম", "1", "1000", "x", "চাঁদা", "ডিসে", "MFS", "পেন্ডিং", "", "", "", "", ""]));
  thr(() => A.adminAction({ action: "year_close", confirmYear: 2026 }, ADM), /পেন্ডিং/, "পেন্ডিং রিকোয়েস্ট থাকলে শুরু হয় না");
  eq(A.P.ycs_2026, undefined, "শুরু না হলে অবস্থাও নেই"); }

console.log("\n" + pass + " পরীক্ষা সফল");
