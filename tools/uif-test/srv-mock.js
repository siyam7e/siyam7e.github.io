// সার্ভারের (Apps Script) নকল পরিবেশ — শিট, props ইত্যাদি মেমরিতে; আসল সার্ভার বা Google-এ কিছু যায় না। SRV=<ফাইল> দিলে অন্য সংস্করণ
const fs = require("fs");
function mkSheetObj(name, data) {
  const sh = { name, d: data || [] };
  const disp = (v) => (v == null ? "" : String(v).replace(/^'/, ""));
  const ensure = (r, c) => { while (sh.d.length < r) sh.d.push([]); const row = sh.d[r - 1]; while (row.length < c) row.push(""); };
  // আসল শিটের মতো: শেষের পুরো খালি সারি getLastRow/getDataRange-এ ধরা হয় না
  const trim = () => { while (sh.d.length && sh.d[sh.d.length - 1].every((x) => x === "" || x == null)) sh.d.pop(); };
  sh.clearContents = () => { sh.d = []; return sh; };
  sh.getLastRow = () => sh.d.length;
  sh.getLastColumn = () => sh.d.reduce((a, r) => Math.max(a, r.length), 0);
  sh.getRange = (r, c, nr, nc) => {
    nr = nr || 1; nc = nc || 1;
    const R = {
      getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const x = (sh.d[r - 1 + i] || [])[c - 1 + j]; row.push(x == null ? "" : x); } o.push(row); } return o; },
      getDisplayValues: () => R.getValues().map((row) => row.map(disp)),
      getValue: () => R.getValues()[0][0], getDisplayValue: () => R.getDisplayValues()[0][0],
      setValue: (v) => { ensure(r, c); sh.d[r - 1][c - 1] = v; return R; },
      setValues: (vs) => { vs.forEach((row, i) => row.forEach((v, j) => { ensure(r + i, c + j); sh.d[r - 1 + i][c - 1 + j] = v; })); return R; },
      setNumberFormat: () => R,
      clearContent: () => { for (let i = 0; i < nr; i++) { const row = sh.d[r - 1 + i]; if (row) for (let j = 0; j < nc; j++) if (c - 1 + j < row.length) row[c - 1 + j] = ""; } trim(); return R; },
    };
    return R;
  };
  sh.getDataRange = () => sh.getRange(1, 1, Math.max(sh.d.length, 1), Math.max(sh.getLastColumn(), 1));
  sh.appendRow = (row) => { sh.d.push(row.slice()); };
  sh.deleteRow = (r) => { sh.d.splice(r - 1, 1); };
  sh.deleteRows = (r, n) => { sh.d.splice(r - 1, n); };
  sh.setFrozenRows = () => {}; sh.protect = () => ({ setDescription: () => ({ setWarningOnly: () => {} }) });
  sh.getName = () => name;
  return sh;
}
const sb = (buf) => Array.from(buf).map((b) => (b > 127 ? b - 256 : b));
const ub = (a) => (typeof a === "string" ? Buffer.from(a, "utf8") : Buffer.from(a.map((b) => (b < 0 ? b + 256 : b))));
function load(sheets, propsInit, clock) {   // clock = {t: মিলিসেকেন্ড} দিলে সার্ভারের Date.now()/new Date() সেই সময় (পরে বদলানো যায়)
  const SH = {};
  Object.keys(sheets).forEach((k) => (SH[k] = mkSheetObj(k, sheets[k])));
  const P = Object.assign({}, propsInit || {});
  const SS = { getSheetByName: (n) => SH[n] || null, insertSheet: (n) => (SH[n] = mkSheetObj(n, [])), getSheets: () => Object.values(SH) };
  const env = {
    SpreadsheetApp: { getActive: () => SS, flush: () => {} },
    PropertiesService: { getScriptProperties: () => ({ getProperties: () => Object.assign({}, P), setProperty: (k, v) => (P[k] = String(v)), deleteProperty: (k) => delete P[k], setProperties: (o) => Object.assign(P, o) }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put: () => {}, remove: () => {}, removeAll: () => {} }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    Utilities: {
      // "এখন" = ৮ ডিসেম্বর ২০২৬ সকাল ১০টা (আগের পরীক্ষার মতো); অন্য তারিখ দিলে আসল হিসাব (সৌদি +৩, বাকি +৬)
      formatDate: (d, tz, f) => {
        const t = d instanceof Date ? d.getTime() : Number(d);
        if (Math.abs(t - Date.now()) < 60000) return f === "yyyy" ? "2026" : f === "M" ? "12" : f === "d" ? "8" : f === "H" ? "10" : "08-12-2026 10:00";
        const x = new Date(t + (tz === "Asia/Riyadh" ? 3 : 6) * 3600e3), p2 = (n) => String(n).padStart(2, "0");
        return f === "yyyy" ? String(x.getUTCFullYear()) : f === "M" ? String(x.getUTCMonth() + 1) : f === "d" ? String(x.getUTCDate()) : f === "H" ? String(x.getUTCHours())
          : p2(x.getUTCDate()) + "-" + p2(x.getUTCMonth() + 1) + "-" + x.getUTCFullYear() + " " + p2(x.getUTCHours()) + ":" + p2(x.getUTCMinutes());
      },
      getUuid: () => Math.random().toString(16).slice(2) + "abcdabcdabcd",
      // আসল SHA-256 / HMAC (পাসওয়ার্ডের পরীক্ষার জন্য) — Apps Script-এর মতো signed byte তালিকা
      computeDigest: (a, v) => sb(require("crypto").createHash("sha256").update(Buffer.from(String(v), "utf8")).digest()),
      computeHmacSha256Signature: (v, k) => sb(require("crypto").createHmac("sha256", ub(k)).update(ub(v)).digest()),
      newBlob: (x) => ({ getBytes: () => sb(Buffer.from(String(x), "utf8")) }),
      Charset: {}, DigestAlgorithm: {},
    },
    Date: (() => { const RD = Date; if (!clock) return RD; class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(clock.t != null ? clock.t : RD.now()); } static now() { return clock.t != null ? clock.t : RD.now(); } } return FD; })(),
    ScriptApp: { getProjectTriggers: () => [] }, UrlFetchApp: {}, Session: {}, DriveApp: {}, Logger: { log: () => {} },
    ContentService: { createTextOutput: (x) => ({ setMimeType: () => x }), MimeType: {} },
  };
  const code = fs.readFileSync(process.env.SRV || require("path").resolve(__dirname, "../../a-32b4c4ab.js"), "utf8");
  const names = Object.keys(env);
  const fn = new Function(...names, code + `\n;return {payAction,trAdd,trVoid,trPrev,fineCalc,pkCalc,monDue,shAt,arrPay,props,propsFresh,fvList,PQ:typeof PQ!=='undefined'?PQ:null,
    renameEverywhere:typeof renameEverywhere!=='undefined'?renameEverywhere:null,glCalc:typeof glCalc!=='undefined'?glCalc:null,fnDl:typeof fnDl!=='undefined'?fnDl:null,ownDl:typeof ownDl!=='undefined'?ownDl:null,
    pwWeak:typeof pwWeak!=='undefined'?pwWeak:null,pwCheck:typeof pwCheck!=='undefined'?pwCheck:null,pwMake:typeof pwMake!=='undefined'?pwMake:null,hash,login,passChange,
    getPQ:()=>PQ,fineAutoRun,lvCalc:typeof lvCalc!=='undefined'?lvCalc:null,nsPlan:typeof nsPlan!=='undefined'?nsPlan:null,netProfit:typeof netProfit!=='undefined'?netProfit:null,
    ycRun:typeof ycRun!=="undefined"?ycRun:null,nfEdit:typeof nfEdit!=="undefined"?nfEdit:null,ownAll:typeof ownAll!=='undefined'?ownAll:null,readAll,ycBusy:typeof ycBusy!=='undefined'?ycBusy:null,trDeposit,jState,bkAvail:typeof bkAvail!=='undefined'?bkAvail:null,dailyRun,settings,adminAction:typeof adminAction!=='undefined'?adminAction:null};`);
  const api = fn(...names.map((k) => env[k]));
  api.SH = SH; api.P = P;
  return api;
}
module.exports = { load };
