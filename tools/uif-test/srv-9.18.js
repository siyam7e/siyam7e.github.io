// সার্ভার 9.18: পুশ নোটিফিকেশনের বার্তার সীমা ৩০০ → ৫০০ অক্ষর (পাঠানো ও সম্পাদনা)
// চালান: node srv-9.18.js   (অন্য সংস্করণ: SRV=<ফাইল> node srv-9.18.js)
const { load } = require("./srv-mock");
const assert = require("assert"), fs = require("fs"), path = require("path");
let pass = 0; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + " — got " + JSON.stringify(a)); pass++; console.log("  ✓ " + m); };
const N = [["আইডি", "সময়", "কে", "শিরোনাম", "বার্তা", "জন"], ["N1abc", "09-12-2026 21:45", "অ্যাডমিন", "🔔 পুরনো", "পুরনো বার্তা", "10"]];
const A = load({ Contributions: [["নাম"]], Users: [["নাম", "ইউজার"]], Notifs: N }, { set_year: "2026", fa_start: "x", mig3a: "1" });
console.log("nf_edit");
const long = "ক".repeat(450) + "খ".repeat(100);
A.nfEdit({ id: "N1abc", title: "নতুন শিরোনাম", body: long });
eq([N[1][3], String(N[1][4]).length, String(N[1][4]).slice(-3)], ["🔔 নতুন শিরোনাম", 500, "খখখ"], "সম্পাদনায় ৫০০ অক্ষর পর্যন্ত রাখে (৫৫০ দিলে ৫০০-তে কাটে)");
A.nfEdit({ id: "N1abc", title: "শি", body: "ক".repeat(420) });
eq(String(N[1][4]).length, 420, "৩০০-এর বেশি (৪২০) অক্ষর পুরোটা থাকে");
const code = fs.readFileSync(process.env.SRV || path.resolve(__dirname, "../../a-32b4c4ab.js"), "utf8");
eq((code.match(/\.slice\(0, 500\);   \/\/ 9\.18/g) || []).length, 2, "পাঠানো (push_send) ও সম্পাদনা (nf_edit) দুই জায়গায় সীমা ৫০০");
eq(/trim\(\)\.slice\(0, 300\);\s*\n\s*if \(!ti \|\| !bo\)/.test(code), false, "বার্তায় ৩০০-এর পুরনো সীমা আর নেই");
eq(code.includes('const UIF_VER = "9.18";'), true, "সংস্করণ 9.18");
console.log("\n" + pass + " পরীক্ষা সফল");
