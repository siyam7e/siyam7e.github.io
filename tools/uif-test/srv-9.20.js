// সার্ভার 9.20: জরিমানার নিয়ম একটাই — সব বছরে নাম প্রতি ২০০ ৳; "বাকি টাকার %" ও বছরভিত্তিক সেটিং বাদ
// চালান: node srv-9.20.js   (অন্য সংস্করণ: SRV=<ফাইল> node srv-9.20.js)
const { load } = require("./srv-mock");
const assert = require("assert"), fs = require("fs"), path = require("path");
let pass = 0; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + " — got " + JSON.stringify(a)); pass++; console.log("  ✓ " + m); };
const base = (P) => load({ Contributions: [["নাম"]], Users: [["নাম", "ইউজার"]] }, Object.assign({ set_year: "2027", fa_start: "x", mig3a: "1" }, P || {}));
const N200 = { k: "n", v: 200 };
console.log("নিয়ম সব বছরে এক");
{ const fr = base().settings().fr; eq([fr[2026], fr[2027], fr[2028]], [N200, N200, N200], "২০২৬, ২০২৭, ২০২৮ — সবখানে নাম প্রতি ২০০ ৳"); }
{ const fr = base({ fine_r: JSON.stringify({ 2026: { k: "n", v: 500 }, 2027: { k: "p", v: 10 }, 2028: { k: "p", v: 10 } }) }).settings().fr;
  eq([fr[2026], fr[2027], fr[2028]], [N200, N200, N200], "আগে সংরক্ষিত ১০% বা অন্য অঙ্ক থাকলেও ধরা হয় না"); }
const code = fs.readFileSync(process.env.SRV || path.resolve(__dirname, "../../a-bc93d1f7.js"), "utf8");
eq(/\/ 100\)/.test(code.slice(code.indexOf("function fineCalc"), code.indexOf("function fineCalc") + 600)), false, "fineCalc-এ শতাংশের হিসাব নেই");
eq(code.includes('props().setProperty("fine_r"'), false, "সেটিং থেকে জরিমানার নিয়ম আর লেখা যায় না");
eq(code.includes('const UIF_VER = "9.20";'), true, "সংস্করণ 9.20");
console.log("\n" + pass + " পরীক্ষা সফল");
