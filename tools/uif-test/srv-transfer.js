// সার্ভার 9.12: শেয়ার হস্তান্তরে জরিমানা ও বকেয়া — নকল শিটে trPrev/trAdd/trVoid/fineCalc/pkCalc/arrPay পরীক্ষা (কাল্পনিক নাম)
// চালান: node srv-transfer.js
const { load } = require("./srv-mock");
const assert = require("assert");
const U = { name: "অ্যাডমিন", username: "admin", role: "admin" };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; console.log("  ✓ " + m); };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + " — got " + JSON.stringify(a)); pass++; console.log("  ✓ " + m); };
const CH = ["নাম", "নাম সংখ্যা", "জানু", "ফেব্রু", "মার্চ", "এপ্রি", "মে", "জুন", "জুলা", "আগ", "সেপ্টে", "অক্টো", "নভে", "ডিসে", "অবস্থা"];
const MO = ["জানু", "ফেব্রু", "মার্চ", "এপ্রি", "মে", "জুন", "জুলা", "আগ", "সেপ্টে", "অক্টো", "নভে", "ডিসে"];
const SPR = { 2: 1000, 5: 4000, 8: 1000, 11: 4000 };
// paidMonths: list of months fully paid (reg 1000*s + special rows)
function member(name, s, paidMonths, spc) { const r = [name, s]; for (let m = 0; m < 12; m++) r.push(paidMonths.includes(m) ? 1000 * s : ""); r.push("");
  paidMonths.forEach((m) => { if (SPR[m]) spc.push(["S" + name + m, "01-01-2026", name, SPR[m] * s, MO[m]]); }); return r; }
function base(extra) {
  const spc = [["আইডি", "তারিখ", "সদস্য", "টাকা", "মাস"]];
  const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0];
  const d = {
    Contributions: [CH, member("রহিম", 2, [3, 4, 5, 6, 7, 8, 9, 10], spc), member("করিম", 1, all, spc), member("সালাম", 2, [0, 2, 3, 4, 5, 6, 7, 8, 9, 10], spc)],
    Special: spc,
    Users: [["নাম", "ইউজার", "পাস", "ভূমিকা", "অবস্থা"], ["রহিম", "rahim", "", "member", "চালু"], ["করিম", "karim", "", "member", "চালু"], ["সালাম", "salam", "", "member", "চালু"]],
    Fines: [["সদস্য", "টাকা", "অবস্থা", "মাস", "আইডি", "সময়", "কারণ"],
      ["রহিম", 400, "due", "জানু", "F1", "06-01-2026", "সময়মতো চাঁদা দেননি"], ["রহিম", 400, "due", "ফেব্রু", "F2", "06-02-2026", "x"], ["রহিম", 400, "due", "মার্চ", "F3", "06-03-2026", "x"],
      ["রহিম", 400, "paid", "মে", "F4", "06-05-2026", "x"], ["সালাম", 400, "due", "ফেব্রু", "F5", "06-02-2026", "x"]],
    Payments: [["আইডি", "সময়", "সদস্য", "", "টাকা", "", "ধরন", "মাস", "", "অবস্থা"]],
    Arrears: [["সদস্য", "টাকা", "অবস্থা", "মাস", "আইডি", "বছর", "মাস নং", "সময়", "সংশোধন"], ["সালাম", "4000", "due", "নভে ২০২৫", "A1", "2025", "10", "x", ""]],
    "Contributions_2025": [CH, ["সালাম", 2, "", "", "", "", "", "", "", "", "", "", "", "", ""]],
    MemberIDs: [["আইডি", "বর্তমান নাম", "আগের নাম", "যোগ হয়েছে"], ["M-01", "রহিম", "", ""], ["M-02", "করিম", "", ""], ["M-03", "সালাম", "", ""]],
    Summary: [["key", "val"], ["prev", 0]],
  };
  if (extra) extra(d);
  return load(d, { set_year: "2026" });
}
const fines = (A, n) => A.SH.Fines.d.slice(1).filter((r) => r[0] === n).map((r) => [r[3], Number(r[1]), r[2]]);
const shares = (A, n) => Number(A.SH.Contributions.d.find((r) => r[0] === n)[1]);

console.log("১. ব্যবহারকারীর উদাহরণ: রহিম ২ নাম, জানু-মার্চ বাকি, ১টি করিমকে (ডিসে থেকে)");
{ const A = base(); const q = { from: "রহিম", to: "করিম", shares: 1, month: 11, reason: "বিক্রি" };
  const pv = A.trPrev(q);
  eq([pv.fOld, pv.fNew, pv.inh, pv.im], [1200, 600, 4000, [0, 1, 2]], "আগে দেখুন: জরিমানা ১২০০→৬০০, করিমের দায় ৪০০০ (জানু১০০০+ফেব্রু১০০০+মার্চ২০০০)");
  eq(A.SH.Fines.d.length, 6, "আগে দেখুন কিছু লেখেনি");
  const r = A.trAdd(q, U);
  eq([r.fOld, r.fNew, r.inh], [1200, 600, 4000], "হস্তান্তরের উত্তর");
  eq(fines(A, "রহিম"), [["জানু", 200, "due"], ["ফেব্রু", 200, "due"], ["মার্চ", 200, "due"], ["মে", 400, "paid"]], "বাকি জরিমানা অর্ধেক, পরিশোধিত অপরিবর্তিত");
  eq([shares(A, "রহিম"), shares(A, "করিম")], [1, 2], "নাম সংখ্যা");
  A.propsFresh();
  const dr = A.monDue("রহিম", 0), dk = A.monDue("করিম", 0), dk2 = A.monDue("করিম", 2);
  eq([dr.s, dr.exp, dr.paid], [1, 1000, 0], "রহিমের জানু: ১ নাম, ১০০০ বাকি");
  eq([dk.s, dk.exp, dk.paid], [2, 2000, 1000], "করিমের জানু: ২ নাম, নিজের ১০০০ দেওয়া, ১০০০ বাকি");
  eq([dk2.exp - dk2.paid], [2000], "করিমের মার্চ (বিশেষ মাস): ২০০০ বাকি");
  eq([A.fineCalc("করিম", 0), A.fineCalc("করিম", 1), A.fineCalc("করিম", 2)], [0, 0, 0], "করিমের দায়ের মাসে জরিমানা ০");
  eq(A.fineCalc("রহিম", 0), 200, "রহিমের নিজের বাকি নামে জরিমানা ২০০");
  eq(A.fineCalc("করিম", 11), 400, "ডিসে (হস্তান্তরের পর) করিমের ২ নামে স্বাভাবিক জরিমানা");
  const pk = A.pkCalc("করিম"); ok(pk && pk.filter((x) => x.type === "চাঁদা" && x.mon !== "ডিসে").reduce((a, x) => a + x.amt, 0) === 4000, "করিমের বকেয়ায় আগের ৪০০০ ৳");
  const tr = A.SH.Transfers.d[1]; eq(tr[14], "0,1,2", "Transfers ঘর O"); ok(JSON.parse(tr[15]).f.length === 3, "Transfers ঘর P-তে ৩টি জরিমানার হিসাব");
  ok(/হস্তান্তরে কমেছে/.test(A.SH.Fines.d[1][6]), "জরিমানার কারণে লেখা: হস্তান্তরে কমেছে");
  A.propsFresh(); A.trVoid({ id: "T-001", reason: "ভুল" }, U);
  eq(fines(A, "রহিম").map((x) => x[1]), [400, 400, 400, 400], "বাতিলে জরিমানা আগের মতো");
  eq([shares(A, "রহিম"), shares(A, "করিম")], [2, 1], "বাতিলে নাম সংখ্যা আগের মতো");
  A.propsFresh(); eq([A.monDue("করিম", 0).exp, A.monDue("রহিম", 0).exp], [1000, 2000], "বাতিলে চাঁদার দায় আগের মতো");
}

console.log("২. সব নাম হস্তান্তর + আগের বছরের বকেয়া (সালাম ২ নাম → নতুন সদস্য)");
{ const A = base(); const q = { from: "সালাম", to: "নতুন", isNew: true, shares: 2, month: 11, reason: "সব বিক্রি" };
  const r = A.trAdd(q, U);
  eq([r.fOld, r.fNew, r.inh, r.aMv, r.former], [400, 0, 2000, 4000, true], "জরিমানা সব মাফ, ফেব্রু ২০০০ ও আগের বছরের ৪০০০ গ্রহীতার");
  eq(fines(A, "সালাম"), [], "সালামের বাকি জরিমানা সরেছে");
  ok(A.SH.Voided.d.some((r) => r[1] === "Fines" && r[2] === "F5"), "Voided শিটে জরিমানার রেকর্ড");
  ok(A.fvList().some((o) => o.m === "সালাম" && /হস্তান্তরে মাফ/.test(o.r)), "সালাম মাফের কারণ দেখতে পাবেন");
  const ar = A.SH.Arrears.d.slice(1); eq(ar.map((x) => [x[0], x[1], x[9]]), [["নতুন", "4000", "সালাম"]], "আগের বছরের বকেয়া নতুনের নামে, আসল সদস্য সালাম");
  eq(A.SH.Contributions.d.find((x) => x[0] === "সালাম")[14], "নিষ্ক্রিয়", "সালাম নিষ্ক্রিয়");
  A.propsFresh(); eq(A.fineCalc("নতুন", 1), 0, "নতুনের ফেব্রু দায়ে জরিমানা ০");
  A.propsFresh(); A.trVoid({ id: "T-001", reason: "ভুল" }, U);
  eq(fines(A, "সালাম").map((x) => [x[0], x[1], x[2]]), [["ফেব্রু", 400, "due"]], "বাতিলে জরিমানা ফিরেছে");
  eq(A.SH.Arrears.d.slice(1).map((x) => [x[0], String(x[1])]), [["সালাম", "4000"]], "বাতিলে বকেয়া সালামের নামে ফিরেছে");
  ok(!A.fvList().some((o) => o.m === "সালাম"), "মাফের নোটিশ সরেছে");
  ok(!A.SH.Contributions.d.some((x) => x[0] === "নতুন"), "নতুন সদস্যের সারি সরেছে");
}

console.log("৩. আংশিক: সালাম ২টির ১টি করিমকে — বকেয়া ভাগ, পরিশোধে আগের বছরের ছকে সালামের সারি");
{ const A = base(); A.trAdd({ from: "সালাম", to: "করিম", shares: 1, month: 11, reason: "বিক্রি" }, U);
  eq(A.SH.Arrears.d.slice(1).map((x) => [x[0], String(x[1])]), [["সালাম", "2000"], ["করিম", "2000"]], "বকেয়া ২০০০ + ২০০০");
  eq(fines(A, "সালাম").map((x) => x[1]), [200], "জরিমানা ৪০০→২০০");
  A.arrPay([0, 0, "করিম", 0, 2000, 0, "বকেয়া চাঁদা", "নভে ২০২৫"], 1);
  eq(Number(A.SH["Contributions_2025"].d[1][12]), 2000, "করিমের বকেয়া পরিশোধ সালামের ২০২৫ সারিতে লেখা হলো");
  A.propsFresh(); let err = ""; try { A.trVoid({ id: "T-001", reason: "ভুল" }, U); } catch (e) { err = e.message; }
  ok(/পরিশোধ বা বদল/.test(err), "পরিশোধের পর বাতিল আটকায়: " + err);
}

console.log("৪. যা আটকাবে");
{ const A = base((d) => d.Payments.push(["P1", "x", "করিম", "", 1000, "", "চাঁদা", "ডিসে", "", "পেন্ডিং"]));
  let e = ""; try { A.trPrev({ from: "রহিম", to: "করিম", shares: 1, month: 11, reason: "বিক্রি" }); } catch (x) { e = x.message; } ok(/যাচাইয়ের অপেক্ষায়/.test(e), "গ্রহীতার পেন্ডিং রিকোয়েস্ট: " + e); }
{ const A = base((d) => { d.Contributions[1][2] = 1500; });
  let e = ""; try { A.trPrev({ from: "রহিম", to: "করিম", shares: 1, month: 11, reason: "বিক্রি" }); } catch (x) { e = x.message; } ok(/আংশিক চাঁদা/.test(e), "আংশিক চাঁদা: " + e); }
{ const A = base((d) => { d.Contributions[1][2] = 1000; });
  const pv = A.trPrev({ from: "রহিম", to: "করিম", shares: 1, month: 11, reason: "বিক্রি" });
  eq(pv.inh, 4000, "জানুতে রহিম ১ নামের ১০০০ দিয়েছেন — হস্তান্তর করা নামের ১০০০ তবুও করিমের"); }
console.log("\nসব " + pass + "টি পরীক্ষা পাস ✓");
console.log("৫. পুরোনো হস্তান্তর (নতুন ঘর ছাড়া) আগের মতো চলে ও বাতিল হয়");
{ const A = base((d) => { d.Contributions[1][1] = 1; d.Contributions[2][1] = 2;
    d.Transfers = [["আইডি", "তারিখ", "বছর", "মাস", "দাতা", "গ্রহীতা", "নাম সংখ্যা", "জমা", "কারণ", "কে", "সময়", "অবস্থা", "নতুন", "আগের আইডি"],
      ["T-001", "x", "2026", "জুন", "রহিম", "করিম", "1", "0", "পুরোনো", "a", "x", "", "", ""]]; });
  eq([A.monDue("রহিম", 4).s, A.monDue("রহিম", 6).s, A.monDue("করিম", 4).s], [2, 1, 1], "জুনের আগে পুরোনো সংখ্যা, পরে নতুন");
  A.trVoid({ id: "T-001", reason: "ভুল" }, U);
  eq([shares(A, "রহিম"), shares(A, "করিম")], [2, 1], "পুরোনো হস্তান্তর বাতিল হলো");
  eq(fines(A, "রহিম").map((x) => x[1]), [400, 400, 400, 400], "পুরোনো হস্তান্তর বাতিলে জরিমানায় হাত পড়েনি"); }
console.log("\nমোট " + pass + "টি পরীক্ষা পাস ✓");
