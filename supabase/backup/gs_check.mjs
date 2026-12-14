// UIFBackup.gs-এর পরীক্ষা: নকল Google Drive/Sheets/ইন্টারনেটে পুরো ব্যাকআপ চালিয়ে দেখা।
// চালানো: node supabase/backup/gs_check.mjs
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const src = readFileSync(new URL("./UIFBackup.gs", import.meta.url), "utf8");
let ok = 0; const test = (name, fn) => { fn(); ok++; console.log("  ✓ " + name); };

function world(opts = {}) {
  let now = opts.now ?? Date.parse("2026-12-14T17:30:00Z");   // ঢাকা রাত ১১:৩০
  let nid = 1; const trash = [];
  const mkFile = (name, data, at = now) => {
    const f = { id: "f" + nid++, name, data, at, trashed: false,
      getName: () => f.name, setName: (n) => { f.name = n; return f; }, getDateCreated: () => new Date(f.at),
      getSize: () => (typeof f.data === "string" ? Buffer.byteLength(f.data) : f.data?.length ?? 0),
      getBlob: () => ({ getDataAsString: () => f.data }), setTrashed: (v) => { f.trashed = v; trash.push(f.name); },
      isTrashed: () => f.trashed, moveTo: (d) => { d.files.push(f); } };
    return f;
  };
  const mkFolder = (name) => {
    const d = { id: "d" + nid++, name, files: [], folders: [],
      isTrashed: () => false, getId: () => d.id,
      getFoldersByName: (n) => { const a = d.folders.filter((x) => x.name === n); return { hasNext: () => a.length > 0, next: () => a.shift() }; },
      createFolder: (n) => { const x = mkFolder(n); d.folders.push(x); return x; },
      getFiles: () => { const a = d.files.filter((x) => !x.trashed); return { hasNext: () => a.length > 0, next: () => a.shift() }; },
      createFile: (a, b) => { const f = typeof a === "string" ? mkFile(a, opts.corrupt ? b.slice(0, 50) : b) : mkFile(a.name, a.bytes); d.files.push(f); return f; } };
    return d;
  };
  const root = mkFolder("root"), props = { ...(opts.props ?? { SUPABASE_URL: "https://abcd.supabase.co", BACKUP_KEY: "a".repeat(64) }) };
  const sheets = [], calls = [], triggers = [];
  const dump = opts.dump ?? {
    app: "UIF", format: 1, made: "2026-12-14T17:30:00Z",
    order: ["auth.users", "public.members", "public.contributions", "public.notices"],
    secret: ["auth.users"], counts: { "auth.users": 1, "public.members": 2, "public.contributions": 1, "public.notices": 1 },
    tables: { "auth.users": [{ id: "u1", encrypted_password: "$2a$hash" }],
      "public.members": [{ id: "M-01", name: "=HYPERLINK(\"x\")" }, { id: "M-02", name: "বীণা", extra: { a: 1 } }],
      "public.contributions": [{ member_id: "M-01", amount: 1000 }], "public.notices": [{ title: "-ছুটি", body: null }] },
  };
  const files = opts.files ?? [
    { bucket: "receipts", path: "2026/P1.jpg", size: 3, updated: "2026-12-01T10:00:00Z", url: "https://s/1" },
    { bucket: "photos", path: "M-01.jpg", size: 2, updated: "2026-11-01T10:00:00Z", url: "https://s/2" },
  ];
  const ctx = {
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } },
    Logger: { log: () => {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    Utilities: { formatDate: (d, tz, f) => { const x = new Date(d.getTime() + 6 * 3600e3).toISOString(); return `${x.slice(8, 10)}-${x.slice(5, 7)}-${x.slice(0, 4)} ${x.slice(11, 13)}-${x.slice(14, 16)}`; } },
    ScriptApp: { getProjectTriggers: () => triggers, deleteTrigger: (t) => triggers.splice(triggers.indexOf(t), 1),
      newTrigger: (h) => ({ timeBased: () => ({ everyHours: () => ({ create: () => triggers.push({ getHandlerFunction: () => h }) }) }) }) },
    DriveApp: { getRootFolder: () => root, getFolderById: () => { throw new Error("none"); },
      getFileById: (id) => { const s = sheets.find((x) => x.getId() === id); return { moveTo: (d) => d.files.push(s.file) }; } },
    SpreadsheetApp: { flush: () => {}, create: (name) => {
      const tabs = []; const mkTab = (n) => { const t = { name: n, values: null, fmt: null, setName: (x) => { t.name = x; },
        getRange: () => ({ setNumberFormat: (f) => { t.fmt = f; return { setValues: (v) => { t.values = v; } }; } }), setFrozenRows: () => {} }; tabs.push(t); return t; };
      mkTab("Sheet1");
      const s = { tabs, file: mkFile(name, ""), getId: () => s.file.id, getSheets: () => tabs, insertSheet: mkTab };
      sheets.push(s); return s; } },
    UrlFetchApp: { fetch: (url, o) => {
      calls.push({ url, o });
      if (url.startsWith("https://s/")) { const f = files.find((x) => x.url === url); const bytes = Buffer.alloc(opts.shortPic && f.size === 3 ? 1 : f.size);
        return { getResponseCode: () => 200, getBlob: () => ({ getBytes: () => bytes, setName: (n) => ({ name: n, bytes }) }) }; }
      const b = JSON.parse(o.payload); let body;
      if (opts.down) return { getResponseCode: () => 503, getContentText: () => "down" };
      if (b.action === "dump") body = { ok: true, dump };
      else if (b.action === "files") body = { ok: true, files };
      else body = { ok: true };
      return { getResponseCode: () => 200, getContentText: () => JSON.stringify(body) };
    } },
    JSON, Object, String, Number, Math, Error, Buffer,
  };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return { ctx, root, props, sheets, calls, triggers, trash, setNow: (t) => { now = t; },
    reports: () => calls.filter((c) => c.o?.payload && JSON.parse(c.o.payload).action === "report").map((c) => JSON.parse(c.o.payload)),
    dir: () => root.folders[0].folders[0] };
}

test("রাত ১১টার হিসাব (বাংলাদেশ)", () => {
  const { ctx } = world();
  assert.equal(ctx.dueDay_(Date.parse("2026-12-14T17:00:00Z")), "2026-12-14");   // ঢাকা ১১:০০ রাত → আজকের
  assert.equal(ctx.dueDay_(Date.parse("2026-12-14T16:59:00Z")), "2026-12-13");   // ১০:৫৯ → গতকালের
  assert.equal(ctx.dueDay_(Date.parse("2026-12-15T05:00:00Z")), "2026-12-14");
});

test("কোন কপি থাকবে: ৩০ দিন + ১২ মাস", () => {
  const { ctx } = world(); const day = 864e5, t0 = Date.parse("2026-12-14T18:00:00Z");
  const items = []; const tt = Date.parse("2026-12-14T12:00:00Z"); for (let i = 0; i < 400; i++) items.push({ at: tt - i * day }, { at: tt - i * day - 3600e3 });
  const k = ctx.keepPlan_(items, 30, 12), kept = items.filter((_, i) => k[i]);
  assert.equal(k[1], false, "একই দিনের দ্বিতীয়টি নয়");
  const days = new Set(kept.map((x) => ctx.dhakaDay_(x.at)));
  assert.equal(days.size, kept.length);
  assert.ok(kept.length >= 40 && kept.length <= 42, "৩০ দিনের + বাকি মাসের মাসিক: " + kept.length);
  assert.equal(new Set(kept.map((x) => ctx.dhakaDay_(x.at).slice(0, 7))).size, 12, "১২ মাস");
});

test("Sheet-এর ঘর: সূত্র নয়, লম্বা লেখা কাটা", () => {
  const { ctx } = world();
  assert.equal(ctx.cell_("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(ctx.cell_("+8801"), "'+8801");
  assert.equal(ctx.cell_("@x"), "'@x");
  assert.equal(ctx.cell_(null), "");
  assert.equal(ctx.cell_({ a: 1 }), '{"a":1}');
  assert.equal(ctx.cell_(1000), "1000");
  assert.equal(ctx.cell_("x".repeat(60000)).length, 49001);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.grid_([{ a: 1 }, { b: "=x" }]))), [["a", "b"], ["1", ""], ["", "'=x"]]);
  assert.equal(ctx.picName_({ bucket: "receipts", path: "2026/P1.jpg", updated: "2026-12-01T10:00:00.123Z" }), "receipts__2026_P1.jpg__20261201100000");
});

test("পুরো ব্যাকআপ: JSON, Sheet, ছবি, ফল জানানো", () => {
  const w = world(); w.ctx.setup();
  assert.equal(w.triggers.length, 1, "প্রতি ঘণ্টার সময়সূচি");
  const dir = w.dir(); assert.equal(w.root.folders[0].name, "UIF Backup"); assert.equal(dir.name, "Supabase");
  const json = dir.files.find((f) => f.name.startsWith("UIF ডাটা "));
  assert.equal(json.name, "UIF ডাটা 14-12-2026 23-30.json");
  assert.equal(JSON.parse(json.data).tables["auth.users"][0].encrypted_password, "$2a$hash", "JSON-এ সব");
  const s = w.sheets[0], names = s.tabs.map((t) => t.name);
  assert.deepEqual(names, ["সারাংশ", "members", "contributions", "notices"], "হ্যাশের টেবিল Sheet-এ নেই");
  const mem = s.tabs[1];
  assert.equal(mem.fmt, "@"); assert.equal(mem.values[1][1], "'=HYPERLINK(\"x\")"); assert.equal(mem.values[2][2], '{"a":1}');
  assert.ok(dir.files.includes(s.file), "Sheet ফোল্ডারে");
  const pics = dir.folders.find((x) => x.name === "ছবি").files.map((f) => f.name).sort();
  assert.deepEqual(pics, ["photos__M-01.jpg__20261101100000", "receipts__2026_P1.jpg__20261201100000"]);
  const rep = w.reports().at(-1);
  assert.equal(rep.ok, true); assert.equal(rep.info.rows, 5); assert.equal(rep.info.files, 2); assert.equal(rep.info.err, "");
  assert.equal(w.calls.find((c) => c.url.includes("/functions/v1/backup")).o.headers["x-uif-backup"], "a".repeat(64));
  assert.equal(w.props.bk_day, "2026-12-14");
});

test("সময়সূচি: দিনে একবার, ব্যর্থ হলে ৩ বার পর্যন্ত", () => {
  const w = world(); w.ctx.hourly(); const n1 = w.reports().length;
  w.ctx.hourly(); assert.equal(w.reports().length, n1, "একই দিনে আবার নয়");
  w.setNow(Date.parse("2026-12-15T10:00:00Z")); w.ctx.hourly(); assert.equal(w.reports().length, n1, "পরের রাত ১১টার আগে নয়");
  w.setNow(Date.parse("2026-12-15T17:05:00Z")); w.ctx.hourly(); assert.equal(w.reports().length, n1 + 1, "পরের রাতে");
  const picsNow = w.dir().folders.find((x) => x.name === "ছবি").files.length;
  assert.equal(picsNow, 2, "ছবি আবার কপি হয় না");
});

test("Drive-এর কপি না মিললে: ব্যর্থ, কারণসহ জানানো", () => {
  const w = world({ corrupt: true });
  assert.throws(() => w.ctx.hourly());
  const r = w.reports().at(-1); assert.equal(r.ok, false); assert.equal(r.info.try, 1);
  assert.ok(w.dir().files.some((f) => f.name.startsWith("যাচাই ব্যর্থ ")));
  assert.equal(w.props.bk_day, undefined);
  assert.throws(() => w.ctx.hourly()); assert.throws(() => w.ctx.hourly());
  const before = w.calls.length; w.ctx.hourly(); assert.equal(w.calls.length, before, "৩ বারের পর থামে");
});

test("অসম্পূর্ণ ডাটা ও ভুল সেটিং", () => {
  const w = world({ dump: { app: "UIF", format: 1, made: "x", order: ["public.members"], secret: [], counts: { "public.members": 5 }, tables: { "public.members": [] } } });
  assert.throws(() => w.ctx.backupNow(), /অসম্পূর্ণ/);
  const w2 = world({ props: { SUPABASE_URL: "http://evil.com", BACKUP_KEY: "x" } });
  assert.throws(() => w2.ctx.setup(), /SUPABASE_URL/);
  const w3 = world({ down: true });
  assert.throws(() => w3.ctx.backupNow(), /Supabase \(dump\): 503/);
});

test("ছবির আকার না মিললে কপি নয়, সতর্কতা", () => {
  const w = world({ shortPic: true }); w.ctx.backupNow();
  const r = w.reports().at(-1); assert.equal(r.ok, true); assert.match(r.info.err, /১টি ছবি/);
  assert.equal(w.dir().folders.find((x) => x.name === "ছবি").files.length, 1);
});

test("পুরোনো কপি মোছা: ৪০০ দিনের পর ৩০ + ১২", () => {
  const w = world(); const day = 864e5, t0 = Date.parse("2026-12-14T17:30:00Z");
  w.ctx.backupNow(); const dir = w.dir();
  for (let i = 1; i < 400; i++) { w.setNow(t0 - i * day); dir.createFile("UIF ডাটা old" + i + ".json", "{}"); }
  w.setNow(t0 + day); w.ctx.backupNow();
  const live = dir.files.filter((f) => !f.trashed && f.name.startsWith("UIF ডাটা "));
  assert.ok(live.length >= 40 && live.length <= 42, "থাকল " + live.length);
});

console.log(`Apps Script ব্যাকআপের ${ok}টি পরীক্ষা পাস ✅`);
