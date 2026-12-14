// পরীক্ষা: নকল ওয়ার্কবুক → SQL (ব্রাউজারের পাতার মতোই একই কোড)
//   node build.cjs <ফোল্ডার> [force]   → <ফোল্ডার>/import.sql
const fs = require("fs");
const path = require("path");
const X = require("../xlsx.js");
const C = require("../convert.js");
(async () => {
  const dir = process.argv[2];
  const book = await X.readXlsx(fs.readFileSync(path.join(dir, "book.xlsx")));
  const model = await C.convert(book, fs.readFileSync(path.join(dir, "settings.json"), "utf8"), { now: "2026-12-14T10:00:00Z" });
  fs.writeFileSync(path.join(dir, "import.sql"), C.toSql(model, { force: process.argv[3] === "force" }));
  fs.writeFileSync(path.join(dir, "warnings.json"), JSON.stringify(model.warnings));
  console.log("সতর্কতা " + model.warnings.length + "টি · " + JSON.stringify(model.check));
})().catch((e) => { console.error(e); process.exit(1); });
