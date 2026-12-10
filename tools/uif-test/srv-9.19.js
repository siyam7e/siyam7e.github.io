// সার্ভার 9.19: ২০২৭ সালের জরিমানার নিয়ম ২০২৬-এর মতো — নাম প্রতি ২০০ ৳ (আগে ঠিক ছিল বাকি টাকার ১০%)
// চালান: node srv-9.19.js   (অন্য সংস্করণ: SRV=<ফাইল> node srv-9.19.js)
process.env.SRV = process.env.SRV || require("path").resolve(__dirname, "../../a-e5744a4b.js");   // এই পরীক্ষা 9.19-এর জন্য
const { load } = require("./srv-mock");
const assert = require("assert"), fs = require("fs"), path = require("path");
let pass = 0; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + " — got " + JSON.stringify(a)); pass++; console.log("  ✓ " + m); };
const base = (P) => load({ Contributions: [["নাম"]], Users: [["নাম", "ইউজার"]] }, Object.assign({ set_year: "2027", fa_start: "x", mig3a: "1" }, P || {}));
console.log("বছরের জরিমানার নিয়ম (settings().fr)");
{ const fr = base().settings().fr;
  eq(fr[2026], { k: "n", v: 200 }, "২০২৬: নাম প্রতি ২০০ ৳ (আগের মতো)");
  eq(fr[2027], { k: "n", v: 200 }, "২০২৭: নাম প্রতি ২০০ ৳ — ২০২৬-এর মতো");
  eq(fr[2028], { k: "p", v: 10 }, "২০২৮: অপরিবর্তিত (বাকি টাকার ১০%)"); }
{ const fr = base({ fine_r: JSON.stringify({ 2027: { k: "p", v: 5 } }) }).settings().fr;
  eq(fr[2027], { k: "p", v: 5 }, "অ্যাডমিন সেটিংয়ে ২০২৭-এর নিয়ম রাখা থাকলে সেটাই চলে"); }
const code = fs.readFileSync(process.env.SRV || path.resolve(__dirname, "../../a-e5744a4b.js"), "utf8");
eq(code.includes('const UIF_VER = "9.19";'), true, "সংস্করণ 9.19");
console.log("\n" + pass + " পরীক্ষা সফল");
