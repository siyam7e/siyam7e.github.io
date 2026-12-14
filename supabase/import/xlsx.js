// ছোট .xlsx পাঠক: Google Sheets থেকে নামানো ফাইলের প্রতিটি শিট লেখা হিসেবে পড়ে ({শিটের নাম: [[ঘর, …], …]})।
// বাইরের কোনো লাইব্রেরি নেই, ইন্টারনেটে কিছু যায় না। ব্রাউজার ও Node (১৮+) দুই জায়গাতেই চলে।
// তারিখের ঘর (সংখ্যা + তারিখের ফরম্যাট) 9.21-এর মতো "dd-MM-yyyy HH:mm" বা "dd-MM-yyyy" লেখা হয়ে আসে।
(function (root) {
  "use strict";

  const td = new TextDecoder("utf-8");

  // ---------- zip ----------
  async function inflateRaw(bytes) {
    const ds = new DecompressionStream("deflate-raw");
    const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  }

  async function unzip(buf) {
    const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let eocd = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("এটা .xlsx ফাইল নয় (zip পাওয়া যায়নি)");
    const n = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const files = {};
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("xlsx ফাইলটি ভাঙা");
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = td.decode(b.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + xlen + clen;
      const ln = dv.getUint16(lho + 26, true), lx = dv.getUint16(lho + 28, true);
      const start = lho + 30 + ln + lx;
      const raw = b.subarray(start, start + csize);
      files[name] = { method, raw };
    }
    return {
      has: (name) => name in files,
      async text(name) {
        const f = files[name];
        if (!f) return null;
        if (f.method === 0) return td.decode(f.raw);
        if (f.method === 8) return td.decode(await inflateRaw(f.raw));
        throw new Error("অচেনা zip সংকোচন: " + f.method);
      },
    };
  }

  // ---------- XML ----------
  function unesc(s) {
    return s
      .replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (m, e) =>
        e === "lt" ? "<" : e === "gt" ? ">" : e === "amp" ? "&" : e === "quot" ? '"' : e === "apos" ? "'"
          : String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)))
      .replace(/_x([0-9A-Fa-f]{4})_/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
  }
  function attr(tag, name) {
    const m = tag.match(new RegExp("\\s" + name + "=\"([^\"]*)\""));
    return m ? unesc(m[1]) : null;
  }
  // <si> / <is> এর ভেতরের সব <t> (উচ্চারণ-সংকেত <rPh> বাদে)
  function richText(x) {
    x = x.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "");
    let s = "";
    x.replace(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, (m, t) => { s += unesc(t); return m; });
    return s;
  }

  // ---------- তারিখ ----------
  function fmtKind(code) {
    const c = code.replace(/"[^"]*"/g, "").replace(/\[[^\]]*\]/g, "").replace(/\\./g, "");
    if (/[dy]/i.test(c) || /m{3,}/i.test(c)) return /[hs]/i.test(c) ? "dt" : "d";
    if (/[hs]/i.test(c)) return "t";
    return null;
  }
  const p2 = (n) => String(n).padStart(2, "0");
  function serialToText(v, kind) {
    const ms = Math.round((v - 25569) * 86400000);           // ১৯০০ পদ্ধতি; শিটের ঘড়ির সময় যেমন ছিল তেমনই
    const d = new Date(ms);
    const day = p2(d.getUTCDate()) + "-" + p2(d.getUTCMonth() + 1) + "-" + d.getUTCFullYear();
    const tm = p2(d.getUTCHours()) + ":" + p2(d.getUTCMinutes());
    return kind === "d" ? day : kind === "t" ? tm : day + " " + tm;
  }
  function numText(v) {
    if (!isFinite(v)) return String(v);
    return String(Number(v.toPrecision(15)));
  }

  function colIndex(ref) {
    const m = /^([A-Z]+)/.exec(ref || "");
    if (!m) return -1;
    let n = 0;
    for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }

  async function readXlsx(buf) {
    const z = await unzip(buf);
    const wb = await z.text("xl/workbook.xml");
    if (!wb) throw new Error("এটা .xlsx ফাইল নয় (workbook পাওয়া যায়নি)");
    const rels = (await z.text("xl/_rels/workbook.xml.rels")) || "";
    const relMap = {};
    rels.replace(/<Relationship\b[^>]*>/g, (t) => { relMap[attr(t, "Id")] = attr(t, "Target"); return t; });

    const shared = [];
    const ss = await z.text("xl/sharedStrings.xml");
    if (ss) ss.replace(/<si\b[^>]*>([\s\S]*?)<\/si>|<si\s*\/>/g, (m, x) => { shared.push(x ? richText(x) : ""); return m; });

    // কোন স্টাইল তারিখ/সময়
    const xfKind = [];
    const st = await z.text("xl/styles.xml");
    if (st) {
      const custom = {};
      st.replace(/<numFmt\b[^>]*>/g, (t) => { custom[attr(t, "numFmtId")] = attr(t, "formatCode") || ""; return t; });
      const cx = (st.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/) || [])[1] || "";
      cx.replace(/<xf\b[^>]*>/g, (t) => {
        const id = Number(attr(t, "numFmtId") || 0);
        let k = null;
        if (custom[id] != null) k = fmtKind(custom[id]);
        else if (id >= 14 && id <= 17) k = "d";
        else if ((id >= 18 && id <= 21) || (id >= 45 && id <= 47)) k = "t";
        else if (id === 22) k = "dt";
        xfKind.push(k);
        return t;
      });
    }

    const sheets = {};
    const order = [];
    const tags = wb.match(/<sheet\b[^>]*>/g) || [];
    for (const t of tags) {
      const name = attr(t, "name");
      const rid = attr(t, "r:id");
      let target = relMap[rid] || "";
      target = target.startsWith("/") ? target.slice(1) : "xl/" + target.replace(/^\.\//, "");
      const xml = await z.text(target);
      if (xml == null) continue;
      const rows = [];
      const data = (xml.match(/<sheetData\b[^>]*>([\s\S]*?)<\/sheetData>/) || [])[1] || "";
      let rowNo = 0;
      data.replace(/<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b([^>]*)\/>/g, (m, ra, body, ra2) => {
        const rn = Number(attr("<r" + (ra || ra2 || ""), "r")) || rowNo + 1;
        rowNo = rn;
        const cells = [];
        let ci = 0;
        (body || "").replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (cm, ca, inner) => {
          const tag = "<c" + ca;
          const r = attr(tag, "r");
          const idx = r ? colIndex(r) : ci;
          ci = idx + 1;
          const t = attr(tag, "t") || "n";
          const s = Number(attr(tag, "s") || 0);
          let val = "";
          inner = inner || "";
          const vm = inner.match(/<v>([\s\S]*?)<\/v>/);
          const v = vm ? unesc(vm[1]) : "";
          if (t === "s") val = shared[Number(v)] ?? "";
          else if (t === "inlineStr") val = richText(inner);
          else if (t === "str" || t === "e") val = v;
          else if (t === "b") val = v === "1" ? "TRUE" : "FALSE";
          else if (v !== "") {
            const num = Number(v);
            const k = xfKind[s];
            val = k && isFinite(num) ? serialToText(num, k) : numText(num);
          }
          cells[idx] = val;
          return cm;
        });
        for (let i = 0; i < cells.length; i++) if (cells[i] == null) cells[i] = "";
        rows[rn - 1] = cells;
        return m;
      });
      for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
      sheets[name] = rows;
      order.push(name);
    }
    return { sheets, order };
  }

  const api = { readXlsx, unzip, serialToText };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UIFXlsx = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
