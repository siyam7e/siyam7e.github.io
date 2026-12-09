// সার্ভার 9.17: আগের বছরের পরিশোধিত জরিমানা (ArchF) — মোট ফান্ডের ভাঙনে আলাদা লাইনের জন্য
// চালান: node srv-9.17.js   (অন্য সংস্করণ: SRV=<ফাইল> node srv-9.17.js)
const { load } = require("./srv-mock");
const assert = require("assert");
let pass = 0; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + " — got " + JSON.stringify(a)); pass++; console.log("  ✓ " + m); };
const ADM = { name: "অ্যাডমিন", username: "admin", role: "admin" };
const H = ["সদস্য", "টাকা", "অবস্থা", "মাস"];
const A = load({ Contributions: [["নাম"]], Contributions_2025: [["নাম"]], Users: [["নাম", "ইউজার"]], Summary: [["key", "val"], ["prev", 320600]],
  Fines: [H, ["ক", "400", "paid", "মে"]], Fines_2025: [H, ["ক", "1800", "paid", "পুরোনো"], ["খ", "1600", "paid", "পুরোনো"], ["গ", "500", "due", "পুরোনো"]] },
  { set_year: "2026", fa_start: "x", mig3a: "1" });
console.log("ArchF");
eq(A.readAll(true, ADM, false, "").ArchF, { 2025: 3400 }, "২০২৫-এর শুধু পরিশোধিত জরিমানা (বাকি ৫০০ নয়, চলতি বছরের ৪০০ নয়)");
eq(A.readAll(true, ADM, true, "led_add").ArchF, undefined, "আংশিক উত্তরে পাঠানো হয় না (অ্যাপের আগের তথ্য থাকে)");
console.log("\n" + pass + " পরীক্ষা সফল");
