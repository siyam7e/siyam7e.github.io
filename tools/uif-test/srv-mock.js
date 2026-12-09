// সার্ভারের (Apps Script) নকল পরিবেশ — শিট, props ইত্যাদি মেমরিতে; আসল সার্ভার বা Google-এ কিছু যায় না। SRV=<ফাইল> দিলে অন্য সংস্করণ
const fs = require("fs");
function mkSheetObj(name, data) {
  const sh = { name, d: data || [] };
  const disp = (v) => (v == null ? "" : String(v).replace(/^'/, ""));
  const ensure = (r, c) => { while (sh.d.length < r) sh.d.push([]); const row = sh.d[r - 1]; while (row.length < c) row.push(""); };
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
      setNumberFormat: () => R, clearContent: () => R,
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
function load(sheets, propsInit) {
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
      formatDate: (d, tz, f) => f === "yyyy" ? "2026" : f === "M" ? "12" : "08-12-2026 10:00",
      getUuid: () => Math.random().toString(16).slice(2) + "abcdabcdabcd",
      computeDigest: () => [], Charset: {}, DigestAlgorithm: {},
    },
    ScriptApp: { getProjectTriggers: () => [] }, UrlFetchApp: {}, Session: {}, DriveApp: {}, Logger: { log: () => {} },
    ContentService: { createTextOutput: (x) => ({ setMimeType: () => x }), MimeType: {} },
  };
  const code = fs.readFileSync(process.env.SRV || require("path").resolve(__dirname, "../../a-731ee2fc.js"), "utf8");
  const names = Object.keys(env);
  const fn = new Function(...names, code + "\n;return {payAction,trAdd,trVoid,trPrev,fineCalc,pkCalc,monDue,shAt,arrPay,props,propsFresh,fvList,PQ:typeof PQ!=='undefined'?PQ:null};");
  const api = fn(...names.map((k) => env[k]));
  api.SH = SH; api.P = P;
  return api;
}
module.exports = { load };
