/* =====================================================================
 * UIF → Supabase: দৈনিক ব্যাকআপ (আপনার Google Drive-এ)। সার্ভার 9.21-এর ব্যাকআপের মতো।
 *
 * এটা পুরোনো অ্যাপের Apps Script নয়: script.google.com-এ "New project" খুলে এই পুরো ফাইলটি বসান।
 * একবার যা করবেন (README-তে ছবিসহ ধাপ):
 *   ১. Project Settings → Script Properties:
 *        SUPABASE_URL = https://<project-ref>.supabase.co
 *        BACKUP_KEY   = Supabase SQL Editor-এ  select private.backup_key_new();  চালিয়ে যা আসে
 *   ২. উপরে ফাংশন "setup" বেছে Run → অনুমতি দিন। প্রথম ব্যাকআপ তখনই হবে।
 * এরপর কিছু করতে হবে না: প্রতিদিন রাত ১১টার পর (বাংলাদেশ) নিজে চলে; না হলে পরের ২ ঘণ্টায় আবার চেষ্টা।
 *
 * Drive-এ "UIF Backup/Supabase" ফোল্ডারে থাকে:
 *   "UIF ডাটা <সময়>.json"   — পুরো ডাটা; ফেরত আনতে supabase/backup/restore.ts (পাসওয়ার্ডের হ্যাশও এতে, তাই ফাইলটি কাউকে শেয়ার করবেন না)
 *   "UIF ব্যাকআপ <সময়>"     — পড়ার মতো Google Sheet (প্রতি টেবিল একটি পাতা; পাসওয়ার্ডের হ্যাশ নেই)
 *   "ছবি" ফোল্ডার           — রশিদ ও সদস্যের ছবি (প্রতিটি একবারই কপি হয়)
 * রাখা হয়: শেষ ৩০ দিনের প্রতিদিনের + শেষ ১২ মাসের মাসিক কপি; মোট সীমা ৪.৪ GB।
 * ব্যর্থ হলে: Supabase অ্যাডমিনকে অ্যাপে খবর দেয়, Google-ও আপনাকে ইমেইল করে।
 * ===================================================================== */

const BK = {
  ROOT: "UIF Backup", SUB: "Supabase", JSON: "UIF ডাটা ", SHEET: "UIF ব্যাকআপ ", PICS: "ছবি", BAD: "যাচাই ব্যর্থ ",
  DAYS: 30, MONTHS: 12, CAP: 4.4 * 1073741824, TRIES: 3, PICS_PER_RUN: 150, PICS_MS: 200000, CELL: 49000,
};

// ---------------- যা আপনি চালাবেন ----------------
/** একবার চালান: প্রতি ঘণ্টার সময়সূচি বসায় ও প্রথম ব্যাকআপ নেয় */
function setup() {
  cfg_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "hourly") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("hourly").timeBased().everyHours(1).create();
  const r = runLocked_(1);
  Logger.log("✅ দৈনিক ব্যাকআপ চালু (প্রতিদিন রাত ১১টার পর, বাংলাদেশ সময়)। এখনকার ব্যাকআপ: " + JSON.stringify(r));
}
/** যেকোনো সময় হাতে একটি ব্যাকআপ */
function backupNow() { Logger.log(JSON.stringify(runLocked_(1))); }

/** সময়সূচি থেকে প্রতি ঘণ্টায়: সবশেষ পার হওয়া রাত ১১টার ব্যাকআপ হয়নি থাকলে নেয় (মোট ৩ বার চেষ্টা) */
function hourly() {
  const p = PropertiesService.getScriptProperties(), due = dueDay_(Date.now());
  if (p.getProperty("bk_day") === due) return;
  const a = String(p.getProperty("bk_try") || "").split("|"), n = a[0] === due ? Number(a[1]) || 0 : 0;
  if (n >= BK.TRIES) return;
  p.setProperty("bk_try", due + "|" + (n + 1));
  runLocked_(n + 1);
  p.setProperty("bk_day", due);
}

// ---------------- মূল কাজ ----------------
function runLocked_(tryNo) {
  const lk = LockService.getScriptLock();
  if (!lk.tryLock(5000)) throw new Error("আরেকটি ব্যাকআপ চলছে");
  try {
    try {
      const r = run_(tryNo);
      PropertiesService.getScriptProperties().setProperty("bk_day", dueDay_(Date.now()));
      return r;
    }
    catch (e) {
      const why = String(e && e.message || e).slice(0, 280);
      try { call_("report", { ok: false, info: { err: why, try: tryNo } }); } catch (x) { /* Supabase-ই না পেলে: সেখানকার নজরদারি ২৬ ঘণ্টা পর জানাবে */ }
      throw e;   // Google-ও ইমেইলে জানায়
    }
  } finally { lk.releaseLock(); }
}

function run_(tryNo) {
  const dir = folder_(), stamp = Utilities.formatDate(new Date(), "Asia/Dhaka", "dd-MM-yyyy HH-mm"), warn = [];
  const dump = call_("dump").dump;
  const bad = checkDump_(dump);
  if (bad) throw new Error("সার্ভারের ডাটা অসম্পূর্ণ: " + bad);

  // ১. JSON + যাচাই (Drive থেকে আবার পড়ে মেলানো)
  const file = dir.createFile(BK.JSON + stamp + ".json", JSON.stringify(dump), "application/json");
  let bad2;
  try { const back = JSON.parse(file.getBlob().getDataAsString("UTF-8")); bad2 = checkDump_(back) || sameCounts_(dump, back); }
  catch (e) { bad2 = "পড়া যায়নি"; }
  if (bad2) { file.setName(BK.BAD + stamp + ".json"); throw new Error("Drive-এর কপি মেলেনি: " + bad2); }

  // ২. পড়ার মতো Sheet (না হলেও JSON আছে, তাই শুধু সতর্কতা)
  try { sheet_(dump, dir, stamp); } catch (e) { warn.push("Sheet: " + String(e && e.message || e).slice(0, 80)); }

  // ৩. ছবি
  let pics = { total: 0, added: 0, left: 0, bad: 0, live: {} };
  try { pics = pics_(dir); if (pics.bad) warn.push(bn_(pics.bad) + "টি ছবি কপি হয়নি"); }
  catch (e) { warn.push("ছবি: " + String(e && e.message || e).slice(0, 80)); }

  // ৪. পুরোনো কপি গোছানো
  let size = 0;
  try { size = prune_(dir, pics.live); if (size > BK.CAP) warn.push("ব্যাকআপের জায়গা ৪.৪ GB ছাড়িয়েছে"); }
  catch (e) { warn.push("পুরোনো কপি গোছানো যায়নি"); }

  const rows = Object.keys(dump.counts).reduce(function (s, k) { return s + dump.counts[k]; }, 0);
  const info = { tables: dump.order.length, rows: rows, files: pics.total, new_files: pics.added, left: pics.left, size: size, try: tryNo, err: warn.join("; ") };
  call_("report", { ok: true, info: info });
  return info;
}

// ---------------- Supabase ----------------
function cfg_() {
  const p = PropertiesService.getScriptProperties();
  const url = String(p.getProperty("SUPABASE_URL") || "").trim().replace(/\/+$/, ""), key = String(p.getProperty("BACKUP_KEY") || "").trim();
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) throw new Error("Script Properties-এ SUPABASE_URL দিন (https://<project-ref>.supabase.co)");
  if (!/^[0-9a-f]{64}$/.test(key)) throw new Error("Script Properties-এ BACKUP_KEY দিন (SQL Editor-এ select private.backup_key_new();)");
  return { url: url, key: key };
}
function call_(action, extra) {
  const c = cfg_(), body = Object.assign({ action: action }, extra || {});
  const r = UrlFetchApp.fetch(c.url + "/functions/v1/backup", {
    method: "post", contentType: "application/json", headers: { "x-uif-backup": c.key },
    payload: JSON.stringify(body), muteHttpExceptions: true,
  });
  let j = {};
  try { j = JSON.parse(r.getContentText("UTF-8")); } catch (e) { /* নিচে */ }
  if (r.getResponseCode() !== 200 || !j.ok) throw new Error("Supabase (" + action + "): " + (j.error || r.getResponseCode()));
  return j;
}

// ---------------- Drive ----------------
function folder_() {
  const p = PropertiesService.getScriptProperties(), id = p.getProperty("bk_folder");
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { /* নতুন বানাই */ } }
  const sub = function (parent, name) { const it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); };
  const f = sub(sub(DriveApp.getRootFolder(), BK.ROOT), BK.SUB);
  p.setProperty("bk_folder", f.getId());
  return f;
}
function files_(dir) {   // নতুন আগে
  const a = [], it = dir.getFiles();
  while (it.hasNext()) { const x = it.next(); a.push({ f: x, name: x.getName(), at: x.getDateCreated().getTime(), size: x.getSize() }); }
  return a.sort(function (x, y) { return y.at - x.at; });
}

function sheet_(dump, dir, stamp) {
  const ss = SpreadsheetApp.create(BK.SHEET + stamp), first = ss.getSheets()[0];
  DriveApp.getFileById(ss.getId()).moveTo(dir);
  first.setName("সারাংশ");
  const head = [["টেবিল", "সারি"]].concat(dump.order.map(function (t) { return [t, dump.counts[t]]; }));
  head.push(["সময়", String(dump.made)]);
  first.getRange(1, 1, head.length, 2).setNumberFormat("@").setValues(head.map(function (r) { return r.map(cell_); }));
  dump.order.forEach(function (t) {
    if (dump.secret.indexOf(t) >= 0) return;   // পাসওয়ার্ডের হ্যাশ Sheet-এ নয়
    const grid = grid_(dump.tables[t] || []), sh = ss.insertSheet(t.replace(/^public\./, "").slice(0, 90));
    sh.getRange(1, 1, grid.length, grid[0].length).setNumberFormat("@").setValues(grid);
    sh.setFrozenRows(1);
  });
  SpreadsheetApp.flush();
}

function pics_(dir) {
  const it = dir.getFoldersByName(BK.PICS), d = it.hasNext() ? it.next() : dir.createFolder(BK.PICS);
  const have = {}, out = { total: 0, added: 0, left: 0, bad: 0, live: {} };
  files_(d).forEach(function (x) { have[x.name] = 1; });
  const list = call_("files").files, t0 = Date.now();
  list.forEach(function (f) {
    const name = picName_(f);
    out.live[name] = 1;
    if (have[name]) return;
    if (out.added >= BK.PICS_PER_RUN || Date.now() - t0 > BK.PICS_MS) { out.left++; return; }   // বাকিটা কাল
    try {
      const r = UrlFetchApp.fetch(f.url, { muteHttpExceptions: true });
      const blob = r.getBlob();
      if (r.getResponseCode() !== 200 || (f.size && blob.getBytes().length !== f.size)) { out.bad++; return; }
      d.createFile(blob.setName(name));
      have[name] = 1; out.added++;
    } catch (e) { out.bad++; }
  });
  out.total = Object.keys(have).length;
  return out;
}

/** পুরোনো কপি মোছা; ফল = মোট আকার (বাইট) */
function prune_(dir, live) {
  let size = 0;
  [BK.JSON, BK.SHEET].forEach(function (pre) {
    const all = files_(dir).filter(function (x) { return x.name.indexOf(pre) === 0; });
    const keep = keepPlan_(all, BK.DAYS, BK.MONTHS), kept = [];
    all.forEach(function (x, i) { if (keep[i]) { kept.push(x); size += x.size; } else x.f.setTrashed(true); });
    while (size > BK.CAP && kept.length > 7) { const x = kept.pop(); size -= x.size; x.f.setTrashed(true); }
  });
  files_(dir).forEach(function (x) { if (x.name.indexOf(BK.BAD) === 0 && Date.now() - x.at > 3 * 864e5) x.f.setTrashed(true); });
  const it = dir.getFoldersByName(BK.PICS);
  if (it.hasNext()) {
    const pics = files_(it.next());
    pics.forEach(function (x) { size += x.size; });
    for (let i = pics.length - 1; i >= 0 && size > BK.CAP; i--) {   // শেষ উপায়: যে ছবির আসলটি আর নেই, পুরোনো আগে
      if (!live[pics[i].name]) { size -= pics[i].size; pics[i].f.setTrashed(true); }
    }
  }
  return size;
}

// ---------------- ছোট হিসাব (Node-এ পরীক্ষা হয়: backup/gs_check.mjs) ----------------
function bn_(n) { return String(n).replace(/[0-9]/g, function (d) { return "০১২৩৪৫৬৭৮৯"[d]; }); }
function dhakaDay_(ms) { return new Date(ms + 6 * 3600e3).toISOString().slice(0, 10); }   // বাংলাদেশে সময় বদলায় না
/** কোন দিনের রাত ১১টার ব্যাকআপ এখন বাকি থাকার কথা */
function dueDay_(ms) { return dhakaDay_(ms - 23 * 3600e3); }

/** items: নতুন আগে, {at}; প্রতিটি দিনের প্রথমটি (শেষ `days` দিন) আর প্রতিটি মাসের প্রথমটি (শেষ `months` মাস) থাকে */
function keepPlan_(items, days, months) {
  const ds = {}, ms = {}; let nd = 0, nm = 0;
  return items.map(function (x) {
    const d = dhakaDay_(x.at), m = d.slice(0, 7); let k = false;
    if (!ds[d]) { ds[d] = 1; if (nd < days) { nd++; k = true; } }
    if (!ms[m]) { ms[m] = 1; if (nm < months) { nm++; k = true; } }
    return k;
  });
}

function checkDump_(d) {
  if (!d || d.app !== "UIF" || d.format !== 1 || !Array.isArray(d.order) || !d.tables || !d.counts) return "অচেনা আকার";
  for (let i = 0; i < d.order.length; i++) {
    const t = d.order[i];
    if (!Array.isArray(d.tables[t]) || d.tables[t].length !== d.counts[t]) return t;
  }
  if (d.order.indexOf("public.members") < 0 || d.order.indexOf("public.contributions") < 0) return "মূল টেবিল নেই";
  return "";
}
function sameCounts_(a, b) { return JSON.stringify(a.counts) === JSON.stringify(b.counts) && a.made === b.made ? "" : "সারির সংখ্যা"; }

/** Sheet-এর ঘর: সব লেখা হিসেবে; =,+,-,@ দিয়ে শুরু হলে সূত্র নয় (ক্ষতিকর সূত্র ঠেকাতে) */
function cell_(v) {
  let s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  if (s.length > BK.CELL) s = s.slice(0, BK.CELL) + "…";
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function grid_(rows) {
  const cols = [], seen = {};
  rows.forEach(function (r) { Object.keys(r).forEach(function (k) { if (!seen[k]) { seen[k] = 1; cols.push(k); } }); });
  if (!cols.length) return [["(খালি)"]];
  return [cols].concat(rows.map(function (r) { return cols.map(function (k) { return cell_(r[k]); }); }));
}
/** ছবির ফাইলের নাম: বাকেট + পথ + সংস্করণের সময় (ছবি বদলালে নতুন কপি) */
function picName_(f) {
  return f.bucket + "__" + String(f.path).replace(/[\/\\]/g, "_") + "__" + String(f.updated || "").replace(/[^0-9]/g, "").slice(0, 14);
}
