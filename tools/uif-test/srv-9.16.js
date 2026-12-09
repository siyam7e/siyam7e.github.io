// সার্ভার 9.16: "ফাউন্ডেশনে আমার অংশ" — Own তথ্য ফেরতের হিসাবের সঙ্গে মেলে কিনা (নকল শিট, কাল্পনিক নাম)
// চালান: node srv-9.16.js   (অন্য সংস্করণ: SRV=<ফাইল> node srv-9.16.js)
const { load } = require("./srv-mock");
const assert = require("assert");
let pass = 0; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + " — got " + JSON.stringify(a)); pass++; console.log("  ✓ " + m); };
const CH = ["নাম", "নাম সংখ্যা", "জানু", "ফেব্রু", "মার্চ", "এপ্রি", "মে", "জুন", "জুলা", "আগ", "সেপ্টে", "অক্টো", "নভে", "ডিসে", "অবস্থা"];
const row = (n, s, paid, st) => { const r = [n, s]; for (let m = 0; m < 12; m++) r.push(paid.includes(m) ? 1000 * s : ""); r.push(st || ""); return r; };
const M11 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const base = (clock) => load({
  Contributions: [CH, row("রহিম", 2, M11), row("করিম", 1, M11), row("সালাম", 1, [0, 1, 2], "নিষ্ক্রিয়")],
  Contributions_2025: [CH, row("রহিম", 2, [11]), row("করিম", 1, [])],
  Special: [["আইডি", "তারিখ", "সদস্য", "টাকা", "মাস", "নোট", "কে", "কখন", "উৎস"], ["S-001", "x", "করিম", "1000", "মার্চ", "", "x", "x", ""]],
  Users: [["নাম", "ইউজার", "পাস", "ভূমিকা", "অবস্থা"], ["অ্যাডমিন", "admin", "", "admin", "চালু"]],
  Fines: [["সদস্য", "টাকা", "অবস্থা", "মাস", "আইডি", "সময়", "কারণ"], ["রহিম", 400, "paid", "মে", "F1", "x", "x"]],
  Payments: [["আইডি"]], Arrears: [["সদস্য"]],
  Ledger: [["আইডি", "তারিখ", "ধরন", "খাত", "টাকা", "থেকে", "তে", "বিবরণ", "কে", "সময়", "বিনিয়োগ"], ["L-001", "x", "in", "গিরবির লাভ", "5000", "", "hand", "", "x", "x", ""], ["L-002", "x", "out", "সেচ খরচ", "1500", "hand", "", "", "x", "x", ""]],
  MemberIDs: [["আইডি", "বর্তমান নাম", "আগের নাম", "যোগ হয়েছে"], ["M-01", "রহিম", "", ""], ["M-02", "করিম", "", ""], ["M-03", "সালাম", "", ""]],
  Summary: [["key", "val"], ["prev", 0]],
}, { set_year: "2026", fa_start: "x", mig3a: "1" }, clock);

console.log("Own: রেকর্ডে থাকা জমা, শুধু সক্রিয়রা, নিট লাভ");
{ const A = base(), o = A.ownAll();
  eq(o.dep, { "রহিম": 22000 + 2000, "করিম": 11000 + 1000 }, "সব বছরের মাসিক + বিশেষ চাঁদা; নিষ্ক্রিয় সালাম নেই");
  eq([o.tot, o.np, o.from], [36000, 5000 - 1500 + 400, Date.UTC(2027, 0, 31, 18)], "মোট জমা, নিট লাভ (আয় − খরচ + জরিমানা), লাভ কবে থেকে");
  eq(Object.keys(A.readAll(true, { name: "অ্যাডমিন", username: "admin", role: "admin" }, false, "")).includes("Own"), true, "পুরো data-তে Own যায়"); }
console.log("কার্ডের হিসাব = ফেরতের হিসাব");
{ const A = base({ t: Date.UTC(2027, 1, 3, 6) }), o = A.ownAll();
  ["রহিম", "করিম"].forEach((n) => { const lv = A.lvCalc(n), pf = Math.round(o.np * o.dep[n] / o.tot);
    eq([o.dep[n], pf, o.dep[n] + pf], [lv.dep, lv.pf, lv.total], n + ": জমা, লাভ ও মোট — ফেরতের হিসাবের সঙ্গে হুবহু এক"); }); }
console.log("\n" + pass + " পরীক্ষা সফল");
