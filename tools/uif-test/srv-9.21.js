// সার্ভার 9.21: অতিরিক্ত চাঁদা (মাস ছাড়া বিশেষ চাঁদা) আর রিমাইন্ডার বার্তা বদলানো — দুটোই বাদ
// চালান: node srv-9.21.js   (অন্য সংস্করণ: SRV=<ফাইল> node srv-9.21.js)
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

let A;
console.log("অতিরিক্ত চাঁদা (মাস ছাড়া) বাদ");
A = base();
thr(() => A.adminAction({ action: "spc_add", member: "রহিম", amount: 500, month: "" }, ADM), /মাস বাছাই করুন/, "অ্যাডমিন মাস ছাড়া বিশেষ/অতিরিক্ত চাঁদা যোগ করতে পারেন না");
{ const c = require("fs").readFileSync(process.env.SRV || require("path").resolve(__dirname, "../../a-bbd8252f.js"), "utf8");
  eq((c.match(/if \(tg\.type === SPC_T\) throw new Error/g) || []).length, 2, "সদস্য ও ক্যাশিয়ারের দিক থেকে বিশেষ/অতিরিক্ত চাঁদা আগের মতোই আটকানো (8.9)"); }
{ let e = null; try { A.adminAction({ action: "spc_add", member: "রহিম", amount: 500, month: 11, date: "01-12-2026" }, ADM); } catch (x) { e = x; } ok(!e, "মাস দিলে বিশেষ চাঁদা (সংশোধন) আগের মতোই যোগ হয়" + (e ? " — " + e.message : "")); }
console.log("রিমাইন্ডার বার্তা বদলানো বাদ");
thr(() => A.adminAction({ action: "rem_tpl", tpl: "x" }, ADM), /./, "rem_tpl কাজটি আর নেই");
eq("remTpl" in A.settings(), false, "সেটিংসে remTpl পাঠানো হয় না");
const code = require("fs").readFileSync(process.env.SRV || require("path").resolve(__dirname, "../../a-bbd8252f.js"), "utf8");
eq(code.includes("rem_tpl"), false, "কোডে rem_tpl নেই");
eq(code.includes('const UIF_VER = "9.21";'), true, "সংস্করণ 9.21");
console.log("\n" + pass + " পরীক্ষা সফল");
