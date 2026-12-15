// UIF 9.21 (Google Sheets) → Supabase: শিটের ডাটা থেকে একটি SQL ফাইল বানায়।
// সব কাজ আপনার কম্পিউটারে/ব্রাউজারে হয়; কোনো চাবি লাগে না, ইন্টারনেটে কিছু যায় না।
// ফল SQL Supabase SQL Editor-এ চালালে আগের ডাটা মুছে শিটের ডাটা বসে (বারবার চালানো যায়)।
// রশিদ ও সদস্যের ছবির ফাইল এখন আসে না (শুধু রশিদের ছাপ); সেগুলো অ্যাপ বদলের সময় আসবে।
(function (root) {
  "use strict";

  const MONTHS = ["জানু", "ফেব্রু", "মার্চ", "এপ্রি", "মে", "জুন", "জুলা", "আগ", "সেপ্টে", "অক্টো", "নভে", "ডিসে"];
  const MID_ALIAS = { "প্রিন্স জাহিদ": "জাহিদ হাসান" };
  const ST = { "পেন্ডিং": "pending", "জমা হয়েছে": "approved", "হয়নি": "rejected", "বাতিল": "cancelled" };
  const PAY_KIND = { "চাঁদা": "contribution", "বিশেষ চাঁদা": "special", "জরিমানা": "fine", "বকেয়া চাঁদা": "arrears" };
  const FN_WHY = "শেষ সময়ের মধ্যে পুরো চাঁদা আসেনি";
  const FN_REJ = "সময়মতো পাঠানো রিকোয়েস্ট যাচাইয়ে মেলেনি (হয়নি)";
  const FN_CXL = "সময়মতো পাঠানো রিকোয়েস্ট বাতিল করা হয়েছে";
  const FN_UNDO = "সময়মতো পাঠানো রিকোয়েস্ট পরে \"জমা হয়েছে\" — সদস্যের দোষ ছিল না";
  const ACCOUNTS = ["1100", "1200", "2100", "3100", "3200", "4100", "4200", "4300", "4400", "4900", "5100", "5200", "5900"];
  const NF_KINDS = ["pay", "not", "vote", "rule", "due", "msg", "req", "sys", "inv", "gl"];
  const SUM_KEYS = ["prev", "jisan", "tax", "profit", "irr"];
  // শিটের নাম → Supabase টেবিল (সারাংশে দেখানোর জন্য)
  const MONEY_TABLES = ["members", "contributions", "special_contributions", "arrears", "fines", "payments", "ledger",
    "bank_deposits", "transfers", "new_shares", "refunds", "investments", "summary"];

  // ---------- ছোট সাহায্যকারী ----------
  const BN = "০১২৩৪৫৬৭৮৯";
  const ascii = (x) => String(x == null ? "" : x).replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));
  const s = (x) => String(x == null ? "" : x).trim();
  const nnum = (x) => Number(ascii(x).replace(/[^0-9.]/g, "")) || 0;
  const int = (x) => Math.round(nnum(x));
  const cut = (x, n) => s(x).slice(0, n);
  const noFormula = (x) => s(x).replace(/^'+/, "");
  const p2 = (n) => String(n).padStart(2, "0");

  // "dd-MM-yyyy HH:mm" (ঢাকা সময়) → ISO; শুধু তারিখ হলে দিনের শুরু; ms সংখ্যা হলে সেটাই
  function ts(x) {
    const v = ascii(x).trim();
    if (!v) return null;
    let m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) return `${m[3]}-${p2(m[2])}-${p2(m[1])}T${p2(m[4] || 0)}:${m[5] || "00"}:${m[6] || "00"}+06:00`;
    m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) return `${m[1]}-${p2(m[2])}-${p2(m[3])}T${p2(m[4] || 0)}:${m[5] || "00"}:${m[6] || "00"}+06:00`;
    if (/^\d{12,14}$/.test(v)) return new Date(Number(v)).toISOString();
    return null;
  }
  function day(x) {
    const t = ts(x);
    return t ? t.slice(0, 10) : null;
  }
  function validDay(d) {
    if (!d) return false;
    const t = new Date(d + "T00:00:00Z");
    return !isNaN(t) && t.toISOString().slice(0, 10) === d;
  }
  // "নভে ২০২৬" → {m: 10, y: 2026}; "মাস ২০২৬" → {m: -1, y: 2026}; "জানু" → {m: 0, y: null}
  function label(l) {
    const p = s(l).split(/\s+/);
    const y = p[1] ? Number(ascii(p[1]).replace(/\D/g, "")) || null : null;
    return { m: MONTHS.indexOf(p[0]), y };
  }
  const fnIsAuto = (why) => {
    why = s(why);
    return why === FN_WHY || why === FN_REJ || why === FN_CXL || /^(রিকোয়েস্ট পাঠানো হয়েছে|ক্যাশ জমা হয়েছে) /.test(why);
  };
  // "বাতিল: কারণ (নাম, সময়)"
  function voidText(x) {
    const v = s(x);
    if (!v) return null;
    const m = v.match(/^বাতিল:\s*([\s\S]*?)\s*\(([^()]*),\s*([^(),]*)\)\s*$/);
    if (m) return { why: m[1] || "বাতিল", by: s(m[2]), at: ts(m[3]) };
    return { why: v.replace(/^বাতিল:\s*/, "") || "বাতিল", by: "", at: null };
  }
  const acc = (x) => {
    const v = s(x).toLowerCase();
    if (v === "hand" || /হাত|ক্যাশ|নগদ/.test(v)) return "hand";
    if (v === "bank" || /ব্যাংক/.test(v)) return "bank";
    return null;
  };
  const csvInts = (x) => s(x).split(",").map((v) => v.trim()).filter((v) => v !== "" && !isNaN(Number(v))).map(Number);

  async function sha256hex(str) {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  function randHex(n) {
    const b = new Uint8Array(n);
    crypto.getRandomValues(b);
    return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  }

  // ======================================================================
  // শিট → টেবিলের সারি
  // ======================================================================
  async function convert(book, settingsFile, opt) {
    opt = opt || {};
    const sheets = book.sheets || book;
    const warn = [];
    const W = (sheet, msg) => { if (warn.length < 2000) warn.push({ sheet, msg }); };
    const has = (n) => Array.isArray(sheets[n]);
    const body = (n) => (has(n) ? sheets[n].slice(1) : []);
    const nowIso = opt.now || new Date().toISOString();
    const nowMs = Date.parse(nowIso);

    // ---------- সেটিং ----------
    let props = {};
    if (settingsFile) {
      const j = typeof settingsFile === "string" ? JSON.parse(settingsFile) : settingsFile;
      if (!j || typeof j.props !== "object") throw new Error("সেটিং ফাইলটি 9.21-এর \"UIF সেটিং … .json\" নয়");
      props = j.props;
    } else W("সেটিং", "সেটিং ফাইল দেওয়া হয়নি: বছর, টাকা পাঠানোর নাম্বার, নোটিফিকেশন পড়া/সরানো, পুশ পছন্দ, স্থগিত, স্বয়ংক্রিয় জরিমানার চিহ্ন আসবে না");
    const P = (k) => (props[k] == null ? null : String(props[k]));
    const PJ = (k, d) => { try { const v = P(k); return v == null ? d : JSON.parse(v) ?? d; } catch (e) { W("সেটিং", k + " পড়া গেল না"); return d; } };

    const archives = {};   // ধরন → [বছর…]
    for (const n of Object.keys(sheets)) {
      const m = n.match(/^(Contributions|Fines|Special|Payments|Arrears)_(\d{4})$/);
      if (m) (archives[m[1]] = archives[m[1]] || []).push(Number(m[2]));
    }
    for (const k in archives) archives[k].sort((a, b) => a - b);
    let curYear = Number(P("set_year")) || 0;
    if (!curYear) {
      const ys = Object.values(archives).flat();
      curYear = ys.length ? Math.max(...ys) + 1 : 2026;
      W("সেটিং", "চলতি বছর অনুমান করা হলো: " + curYear);
    }
    if (!has("Users")) throw new Error("\"Users\" শিট পাওয়া যায়নি — এটা UIF-এর পুরো শিটের .xlsx তো?");
    if (!has("Contributions")) throw new Error("\"Contributions\" শিট পাওয়া যায়নি");
    // প্রতিটি বছরের শিট: [নাম, বছর, চলতি?]
    const yearly = (base) => (archives[base] || []).map((y) => [base + "_" + y, y, false]).concat(has(base) ? [[base, curYear, true]] : []);

    // ---------- সদস্যের আইডি ----------
    const members = new Map();   // id → সারি
    const byName = new Map();    // নাম → id
    let maxM = 0, maxX = 0;
    for (const r of body("MemberIDs")) {
      const id = s(r[0]).toUpperCase(), nm = s(r[1]);
      if (!id && !nm) continue;
      if (!/^[MX]-\d{2,}$/.test(id) || !nm) { W("MemberIDs", "ভুল সারি বাদ: " + id + " " + nm); continue; }
      if (members.has(id)) { W("MemberIDs", "একই আইডি দুবার: " + id); continue; }
      const former = s(r[2]).split(/\s*;\s*/).map(s).filter((x) => x && x !== nm);
      members.set(id, { id, name: nm, name_en: "", shares: 0, active: false, left_on: null, former_names: former,
        full_name: null, profession: null, join_date: null, monthly_note: null, created_at: ts(r[3]) || nowIso });
      const n = Number(id.slice(2));
      if (id[0] === "M") maxM = Math.max(maxM, n); else maxX = Math.max(maxX, n);
    }
    for (const m of members.values()) byName.set(m.name, m.id);
    for (const m of members.values()) for (const f of m.former_names) if (!byName.has(f)) byName.set(f, m.id);
    const curRows = new Map();
    for (const r of body("Contributions")) { const nm = s(r[0]); if (nm && nm[0] !== "※") curRows.set(nm, r); }
    const unknown = new Set();
    function mid(name, where, create) {
      const n = s(name);
      if (!n) return null;
      let id = byName.get(n) || (MID_ALIAS[n] && byName.get(MID_ALIAS[n]));
      if (id) return id;
      if (create === false) { if (where) W(where, "সদস্য পাওয়া যায়নি: " + n); return null; }
      const cur = curRows.has(n);
      id = cur ? "M-" + p2(++maxM) : "X-" + p2(++maxX);
      members.set(id, { id, name: n.slice(0, 80), name_en: "", shares: 0, active: false, left_on: null, former_names: [],
        full_name: null, profession: null, join_date: null, monthly_note: null, created_at: nowIso });
      byName.set(n, id);
      if (!unknown.has(n)) { unknown.add(n); W(where || "MemberIDs", "\"" + n + "\" MemberIDs-এ নেই — নতুন আইডি " + id + " দেওয়া হলো"); }
      return id;
    }
    // চলতি সদস্য: নাম সংখ্যা ও সক্রিয়তা
    for (const [nm, r] of curRows) {
      const m = members.get(mid(nm, "Contributions"));
      let sh = nnum(r[1]);
      if (sh * 2 !== Math.round(sh * 2)) { W("Contributions", nm + ": নাম সংখ্যা " + r[1] + " → " + Math.round(sh * 2) / 2); sh = Math.round(sh * 2) / 2; }
      m.shares = sh;
      m.active = s(r[14]) !== "নিষ্ক্রিয়";
    }
    // ব্যক্তিগত তথ্য
    const mpriv = [], mnid = [];
    for (const r of body("Members")) {
      const nm = s(r[0]);
      if (!nm) continue;
      const id = mid(nm, "Members");
      const m = members.get(id);
      m.full_name = s(r[1]) || null; m.profession = s(r[7]) || null; m.join_date = s(r[11]) || null;
      m.monthly_note = s(r[12]) || null; m.name_en = cut(r[13], 80);
      const nid = ascii(r[8]).replace(/\D/g, "");
      mpriv.push({ member_id: id, father_name: s(r[2]) || null, mother_name: s(r[3]) || null, present_address: s(r[4]) || null,
        permanent_address: s(r[5]) || null, birth_date: s(r[6]) || null, nid_last4: nid ? nid.slice(-4) : null,
        mobile: s(r[9]) || null, email: s(r[10]) || null });
      if (nid.length > 4 && nid.length <= 20) mnid.push({ member_id: id, nid });
    }

    // ---------- ব্যবহারকারী ----------
    const users = [], profiles = [], legacy = [];
    const userOf = new Map();   // username → profile
    const takenMember = new Set();
    let cashiers = 0, admins = 0;
    for (const r of body("Users")) {
      const un = s(r[1]).toLowerCase();
      if (!un) continue;
      if (!/^[a-z0-9._]{3,20}$/.test(un)) { W("Users", "ইউজারনেম চলবে না (a-z, 0-9, . _ — ৩-২০ অক্ষর): " + un); continue; }
      if (userOf.has(un)) { W("Users", "একই ইউজারনেম দুবার: " + un); continue; }
      const role = s(r[3]) === "admin" ? "admin" : s(r[3]) === "cashier" ? "cashier" : "member";
      if (role === "cashier" && ++cashiers > 1) throw new Error("Users শিটে একাধিক ক্যাশিয়ার — একজন রাখুন: " + un);
      if (role === "admin") admins++;
      let member = mid(r[0], null, false);
      if (member && takenMember.has(member)) { W("Users", un + ": এই সদস্যের আরেকটি লগইন আছে — সদস্যের সাথে যুক্ত করা হলো না"); member = null; }
      if (!member && role !== "admin") W("Users", un + " (" + s(r[0]) + "): সদস্যের তালিকায় নাম মেলেনি");
      if (member) takenMember.add(member);
      const sus = PJ("sus_" + un, null);
      const until = sus && Number(sus.until) > nowMs ? new Date(Number(sus.until)).toISOString() : null;
      const p = { username: un, user_id: un, member_id: member, display_name: s(r[0]) || un, role,
        active: s(r[4]) !== "বন্ধ", must_change_pw: !!s(r[6]), suspended_until: until,
        suspend_reason: until ? cut(sus.r, 200) : "", last_seen: ts(r[5]), created_at: nowIso };
      profiles.push(p); userOf.set(un, p); users.push(un);
      const pw = String(r[2] == null ? "" : r[2]);
      let m;
      if ((m = pw.match(/^s2\$(\d+)\$([^$]*)\$([0-9a-f]{64})$/i))) legacy.push({ user_id: un, kind: "s2", iters: Number(m[1]), salt: m[2], hash: m[3].toLowerCase() });
      else if ((m = pw.match(/^sha256\$([^$]*)\$([0-9a-f]{64})$/i))) legacy.push({ user_id: un, kind: "sha256", iters: 1, salt: m[1], hash: m[2].toLowerCase() });
      else if (pw) { const salt = randHex(16); legacy.push({ user_id: un, kind: "sha256", iters: 1, salt, hash: await sha256hex(salt + pw) }); }
      else W("Users", un + ": পাসওয়ার্ড নেই — অ্যাডমিনকে নতুন পাসওয়ার্ড দিতে হবে");
    }
    if (admins !== 1) W("Users", "অ্যাডমিন " + admins + " জন (১ জন থাকার কথা)");
    const uOk = (un) => userOf.has(s(un).toLowerCase());

    // ---------- বাতিল সারি (Voided) ----------
    const voided = {};   // শিট → [{row, at, by, why, id}]
    for (const r of body("Voided")) {
      const sheet = s(r[1]);
      if (!sheet) continue;
      let row;
      try { row = JSON.parse(String(r[5] || "")); } catch (e) { row = null; }
      if (!Array.isArray(row)) { W("Voided", sheet + " " + s(r[2]) + ": মূল সারি পড়া গেল না"); continue; }
      (voided[sheet] = voided[sheet] || []).push({ row, at: ts(r[0]) || nowIso, by: s(r[3]), why: s(r[4]) || "বাতিল", id: s(r[2]) });
    }
    const vUsed = new Set(["Fines", "Special", "Ledger", "Arrears", "Investments"]);
    for (const k in voided) if (!vUsed.has(k)) W("Voided", k + " শিটের " + voided[k].length + "টি বাতিল সারি আনা হয়নি (Supabase-এ জায়গা নেই)");

    let gen = 0;
    const newId = (p) => p + "IMP" + String(++gen).padStart(5, "0");

    // ---------- চাঁদা ----------
    const contrib = new Map();
    for (const [sh, y] of yearly("Contributions")) {
      for (const r of body(sh)) {
        const nm = s(r[0]);
        if (!nm || nm[0] === "※") continue;
        const id = mid(nm, sh);
        for (let mo = 0; mo < 12; mo++) {
          const a = int(r[mo + 2]);
          if (a <= 0) continue;
          const k = id + "|" + y + "|" + mo;
          if (contrib.has(k)) { W(sh, nm + " " + MONTHS[mo] + " " + y + ": একই মাস দুই সারিতে — যোগ করা হলো"); contrib.get(k).amount += a; }
          else contrib.set(k, { member_id: id, year: y, month: mo, amount: a });
        }
      }
    }

    // ---------- জরিমানা ----------
    const fw = PJ("fw", []);
    const fines = new Map();
    for (const [sh, y, cur] of yearly("Fines")) {
      body(sh).forEach((r, i) => {
        const nm = s(r[0]);
        if (!nm) return;
        const amt = int(r[1]);
        if (amt <= 0) { W(sh, nm + ": ০ টাকার জরিমানা বাদ"); return; }
        const id = s(r[4]) || "F" + y + "R" + (i + 2) + (cur ? "C" : "");
        const L = label(r[3]);
        const old = fines.get(id);
        const f = old || { id, member_id: mid(nm, sh), year: L.y || y, month: L.m >= 0 ? L.m : null, labels: [] };
        if (old && old.month == null && L.m >= 0) { f.month = L.m; f.year = y; }
        f.labels.push(s(r[3]));
        f.amount = amt; f.status = s(r[2]) === "paid" ? "paid" : "due"; f.reason = cut(r[6], 200);
        f.auto = fnIsAuto(r[6]); f.created_at = ts(r[5]) || f.created_at || nowIso;
        f.closed_year = cur ? null : y; f.inCur = cur;
        fines.set(id, f);
      });
    }
    for (const v of voided.Fines || []) {
      const r = v.row, nm = s(r[0]), id = s(r[4]) || v.id || newId("F");
      if (fines.has(id) || !nm || int(r[1]) <= 0) continue;
      const L = label(r[3]);
      const vy = Number(String(v.at).slice(0, 4)) || curYear;
      const w = fw.find((o) => o && o.m === nm && o.mo === L.m && (L.y == null || o.y === vy));
      fines.set(id, { id, member_id: mid(nm, "Voided"), year: L.y || (w ? Number(w.y) : Math.min(vy, curYear)), month: L.m >= 0 ? L.m : null,
        labels: [s(r[3])], amount: int(r[1]), status: s(r[2]) === "paid" ? "paid" : "due", reason: cut(r[6], 200), auto: fnIsAuto(r[6]),
        created_at: ts(r[5]) || v.at, closed_year: null, voided_at: v.at, voided_by: v.by, void_reason: cut(v.why, 200),
        no_fault: (w && Number(w.nf) === 1) || v.why === FN_UNDO });
    }
    // এক মাসে একটির বেশি (বাতিল নয়) জরিমানা থাকলে পরেরটির মাস খালি
    const fk = new Set();
    for (const f of fines.values()) {
      if (f.voided_at || f.month == null) continue;
      const k = f.member_id + "|" + f.year + "|" + f.month;
      if (fk.has(k)) { W("Fines", f.id + ": একই সদস্যের একই মাসে দ্বিতীয় জরিমানা — মাস \"পুরোনো\" করা হলো"); f.month = null; }
      else fk.add(k);
    }

    // ---------- আগের বছরের বকেয়া ----------
    const arrears = new Map();
    const arrEdits = (x) => s(x).split("\n").map(s).filter(Boolean).map((ln) => {
      const m = ln.match(/^(\d{1,2}-\d{1,2}-\d{4} \d{1,2}:\d{2})\s+(.+?):\s*([\d,]+)\s*→\s*([\d,]+)\s*৳\s*(?:\(কারণ:\s*([\s\S]*)\))?$/);
      return m ? { at: ts(m[1]), by: m[2], old: int(m[3]), new: int(m[4]), why: m[5] || "" } : { note: ln };
    });
    for (const [sh, y] of yearly("Arrears")) {
      body(sh).forEach((r, i) => {
        const nm = s(r[0]);
        if (!nm) return;
        const L = label(r[3]);
        const ay = int(r[5]) || L.y, am = s(r[6]) !== "" ? int(r[6]) : L.m;
        if (!ay || am < 0 || am > 11) { W(sh, nm + " " + s(r[3]) + ": বকেয়ার মাস/বছর বোঝা গেল না — বাদ"); return; }
        const id = s(r[4]) || "A" + y + "R" + (i + 2);
        arrears.set(id, { id, member_id: mid(nm, sh), year: ay, month: am, amount: int(r[1]), status: s(r[2]) === "paid" ? "paid" : "due",
          source: "", origin: "", edits: arrEdits(r[8]), created_at: ts(r[7]) || nowIso, label: s(r[3]) });
      });
    }
    for (const v of voided.Arrears || []) {
      const r = v.row, nm = s(r[0]), id = s(r[4]) || v.id;
      if (!nm || !id || arrears.has(id)) continue;
      const L = label(r[3]);
      const ay = int(r[5]) || L.y, am = s(r[6]) !== "" ? int(r[6]) : L.m;
      if (!ay || am < 0 || am > 11) continue;
      arrears.set(id, { id, member_id: mid(nm, "Voided"), year: ay, month: am, amount: 0, status: "due", source: "", origin: "",
        edits: arrEdits(r[8]).concat([{ at: v.at, by: v.by, old: int(r[1]), new: 0, why: v.why }]), created_at: ts(r[7]) || v.at, label: s(r[3]) });
    }

    // ---------- বিশেষ চাঁদা ----------
    const special = new Map();
    const spRow = (r, y, sh) => {
      const nm = s(r[2]), amt = int(r[3]);
      if (!nm || amt <= 0) return null;
      const L = label(r[4]);
      return { id: s(r[0]), entry_date: day(r[1]) || day(r[7]) || nowIso.slice(0, 10), member_id: mid(nm, sh), year: y,
        month: L.m >= 0 ? L.m : null, amount: amt, note: cut(r[5], 200), source: cut(r[8], 60), created_by: s(r[6]),
        created_at: ts(r[7]) || nowIso };
    };
    for (const [sh, y] of yearly("Special")) {
      body(sh).forEach((r, i) => { const x = spRow(r, y, sh); if (!x) return; x.id = x.id || "S" + y + "R" + (i + 2); special.set(x.id, x); });
    }
    for (const v of voided.Special || []) {
      const id = s(v.row[0]) || v.id;
      if (!id || special.has(id)) continue;
      const y = Math.min(Number((day(v.row[1]) || v.at).slice(0, 4)) || curYear, curYear);
      const x = spRow(v.row, y, "Voided");
      if (!x) continue;
      x.id = id; x.voided_at = v.at; x.voided_by = v.by; x.void_reason = cut(v.why, 200);
      special.set(id, x);
    }

    // ---------- টাকা জমার রিকোয়েস্ট ----------
    const findFine = (member, lab, y) => {
      const c = [...fines.values()].filter((f) => f.member_id === member && f.labels.includes(lab));
      return c.find((f) => !f.voided_at && f.year === y) || c.find((f) => !f.voided_at) || c[0] || null;
    };
    const findArr = (member, lab) => {
      const L = label(lab);
      return [...arrears.values()].find((a) => a.member_id === member && a.label === lab) ||
        [...arrears.values()].find((a) => a.member_id === member && a.month === L.m && a.year === L.y) || null;
    };
    const hist = (x, created, member) => {
      const out = [{ at: created, by: member, status: "pending" }];
      for (const ln of s(x).split("\n").map(s).filter(Boolean)) {
        const m = ln.match(/^(\d{1,2}-\d{1,2}-\d{4} \d{1,2}:\d{2})\s+(.+?):\s*(পেন্ডিং|জমা হয়েছে|হয়নি|বাতিল)(?:\s*\(কারণ:\s*([\s\S]*)\))?\s*$/);
        if (m) out.push({ at: ts(m[1]), by: m[2], status: ST[m[3]] + (m[4] ? ": " + m[4] : "") });
        else out.push({ at: created, by: "", status: ln });
      }
      return out;
    };
    const payments = new Map();
    for (const [sh, y] of yearly("Payments")) {
      body(sh).forEach((r, i) => {
        const nm = s(r[2]);
        if (!nm) return;
        const id = s(r[0]) || "P" + y + "R" + (i + 2);
        const kind = PAY_KIND[s(r[6])];
        const status = ST[s(r[9])];
        const amt = int(r[4]);
        if (!kind || !status || amt <= 0) { W(sh, id + ": ধরন/অবস্থা/টাকা বোঝা গেল না — বাদ"); return; }
        const member = mid(nm, sh);
        let month = null, fine_id = null, arrears_id = null;
        if (kind === "contribution" || kind === "special") {
          month = label(r[7]).m;
          if (month < 0) { W(sh, id + ": মাস বোঝা গেল না (" + s(r[7]) + ") — বাদ"); return; }
        } else if (kind === "fine") {
          const f = findFine(member, s(r[7]), y);
          if (!f) { W(sh, id + ": " + nm + "-এর " + s(r[7]) + " জরিমানা পাওয়া যায়নি — বাদ"); return; }
          fine_id = f.id; month = f.month;
        } else {
          const a = findArr(member, s(r[7]));
          if (!a) { W(sh, id + ": " + nm + "-এর " + s(r[7]) + " বকেয়া পাওয়া যায়নি — বাদ"); return; }
          arrears_id = a.id;
        }
        const created = ts(r[1]) || nowIso;
        const h = hist(r[12], created, nm);
        const method = cut(noFormula(r[8]) || "MFS", 30);
        const last = h[h.length - 1];
        const why = status === "cancelled" && /^cancelled: /.test(last.status) ? last.status.slice(11) : null;
        const tz = s(r[14]) !== "" ? Math.max(-720, Math.min(840, Math.round(Number(ascii(r[14])) || 0))) : null;
        const l4 = ascii(r[3]).replace(/\D/g, "");
        payments.set(id, { id, created_at: created, member_id: member, last4: l4.length === 4 ? l4 : "", amount: amt,
          sent_date: s(r[5]), kind, year: y, month, fine_id, arrears_id, method, status,
          verified_by: s(r[10]) || null, verified_at: ts(r[11]), cash: status === "approved" && method === "ক্যাশ" && !!s(r[10]),
          tz_offset: tz, group_id: s(r[15]) || null, receipt: ["1", "x"].includes(s(r[13])) ? s(r[13]) : "", history: h, void_reason: why });
      });
    }

    // ---------- রশিদের ছাপ ----------
    const receipts = new Map();
    for (const r of body("Receipts")) {
      const pid = s(r[0]);
      if (!pid) continue;
      const sha = s(r[3]).toLowerCase(), dh = s(r[4]).toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(sha)) { W("Receipts", pid + ": SHA-256 ছাপ নেই — বাদ"); continue; }
      receipts.set(pid, { payment_id: pid, member_id: mid(r[1], null, false), path: null, sha256: sha,
        dhash: /^[0-9a-f]*$/.test(dh) ? dh : "", size_bytes: int(r[5]), created_at: ts(r[6]) || nowIso,
        deleted_note: s(r[7]), similar_to: s(r[8]) });
    }

    // ---------- ব্যাংক জমা ----------
    const bank = [];
    for (const r of body("BankDeposits")) {
      const id = s(r[0]);
      if (!id || int(r[2]) <= 0) continue;
      const vf = s(r[6]), vi = vf.lastIndexOf(", ");
      const vd = voidText(r[7]);
      bank.push({ id, entry_date: day(r[1]) || day(r[5]) || nowIso.slice(0, 10), amount: int(r[2]), note: cut(r[3], 200),
        created_by: s(r[4]), created_at: ts(r[5]) || nowIso,
        verified_by: vf ? (vi > 0 ? vf.slice(0, vi) : vf) : null, verified_at: vf && vi > 0 ? ts(vf.slice(vi + 2)) : null,
        voided_at: vd ? vd.at || nowIso : null, voided_by: vd ? vd.by : null, void_reason: vd ? cut(vd.why, 200) : null,
        receipt: ["1", "x"].includes(s(r[8])) ? s(r[8]) : "" });
    }

    // ---------- সারাংশ, বিনিয়োগ ----------
    const summary = [];
    for (const r of body("Summary").concat(has("Summary") ? [sheets.Summary[0] || []] : [])) {
      const k = s(r[0]);
      if (SUM_KEYS.includes(k) && !summary.some((x) => x.key === k)) summary.push({ key: k, value: nnum(r[1]) });
    }
    const invs = new Map();
    const invRow = (r, sh) => {
      const amt = int(r[1]);
      if (!s(r[0]) || amt <= 0) return null;
      const until = day(r[8]), ret = (ascii(r[9]).match(/(\d{1,2}-\d{1,2}-\d{4})/) || [])[1];
      return { id: s(r[5]), sector: cut(r[0], 120), amount: amt, invest_date: s(r[2]), current_value: int(r[3]),
        value_date: s(r[10]), note: s(r[4]), owner: cut(r[6], 60), land: cut(r[7], 40),
        until_date: validDay(until) ? until : null, returned_on: ret ? day(ret) : null, created_at: day(r[2]) ? ts(r[2]) : nowIso };
    };
    body("Investments").forEach((r, i) => { const x = invRow(r); if (!x) return; x.id = x.id || "IIMPR" + (i + 2); invs.set(x.id, x); });
    for (const v of voided.Investments || []) {
      const x = invRow(v.row);
      if (!x) continue;
      x.id = x.id || v.id || newId("I");
      if (invs.has(x.id)) continue;
      x.voided_at = v.at; x.voided_by = v.by; x.void_reason = cut(v.why, 200);
      invs.set(x.id, x);
    }
    const invValues = [];
    for (const r of body("InvValues")) {
      const id = s(r[0]);
      if (!id) continue;
      if (!invs.has(id)) { W("InvValues", id + ": বিনিয়োগটি পাওয়া যায়নি — বাদ"); continue; }
      invValues.push({ investment_id: id, value_date: s(r[1]), value: int(r[2]), created_by: s(r[3]), created_at: ts(r[4]) || nowIso });
    }

    // ---------- নোটিশ, নিয়ম, ছবির লিংক ----------
    const notices = body("Notices").filter((r) => s(r[0]) || s(r[1]) || s(r[2])).reverse()
      .map((r) => ({ notice_date: s(r[0]), title: cut(r[1], 200), body: cut(r[2], 5000), created_at: ts(r[0]) || nowIso }));
    const rules = body("Rules").filter((r) => s(r[0])).map((r, i) => ({ title: cut(r[0], 200), body: cut(r[1], 5000), position: i }));
    const images = [];
    for (const r of body("Images")) {
      const u = s(r[0]);
      if (!u) continue;
      if (!/^https?:\/\//i.test(u) || u.length > 1000) { W("Images", "লিংক চলবে না: " + u.slice(0, 60)); continue; }
      images.push({ url: u, note: s(r[1]) });
    }

    // ---------- আয়-ব্যয় ----------
    const ledger = new Map();
    const ledRow = (r, sh) => {
      const type = s(r[2]), amt = int(r[4]);
      if (!["in", "out", "tr"].includes(type) || amt <= 0) { W(sh, s(r[0]) + ": ধরন/টাকা ঠিক নেই — বাদ"); return null; }
      let from = acc(r[5]), to = acc(r[6]);
      if (type === "in") from = null;
      if (type === "out") to = null;
      if ((type === "in" && !to) || (type === "out" && !from) || (type === "tr" && (!from || !to || from === to))) {
        W(sh, s(r[0]) + ": কোথা থেকে/কোথায় ঠিক নেই — বাদ"); return null;
      }
      return { id: s(r[0]), entry_date: s(r[1]), type, category: cut(r[3], 60), amount: amt, from_acc: from, to_acc: to,
        note: cut(r[7], 200), investment_id: cut(r[10], 30), created_by: s(r[8]), created_at: ts(r[9]) || ts(r[1]) || nowIso };
    };
    body("Ledger").forEach((r, i) => { if (!s(r[0]) && !s(r[2])) return; const x = ledRow(r, "Ledger"); if (!x) return; x.id = x.id || "LIMPR" + (i + 2); ledger.set(x.id, x); });
    for (const v of voided.Ledger || []) {
      const x = ledRow(v.row, "Voided");
      if (!x) continue;
      x.id = x.id || v.id || newId("L");
      if (ledger.has(x.id)) continue;
      x.voided_at = v.at; x.voided_by = v.by; x.void_reason = cut(v.why, 200);
      ledger.set(x.id, x);
    }

    // ---------- হিসাব খাতা ----------
    const journal = [];
    for (const r of body("Journal")) {
      const v = s(r[0]), code = s(r[2]);
      if (!v) continue;
      const d = Math.round(nnum(r[4]) * 100) / 100, c = Math.round(nnum(r[5]) * 100) / 100;
      if (!ACCOUNTS.includes(code)) { W("Journal", v + ": অচেনা হিসাব কোড " + code + " — বাদ (শেষে খাতা মেলানো হবে)"); continue; }
      if ((d > 0) === (c > 0)) continue;
      journal.push({ voucher: v, at: ts(r[1]) || nowIso, account: code, debit: d, credit: c, description: s(r[6]), action: s(r[7]), who: s(r[8]) });
    }

    // ---------- হস্তান্তর, নতুন নাম, ফেরত ----------
    const transfers = [];
    for (const r of body("Transfers")) {
      const id = s(r[0]);
      if (!id) continue;
      const from = mid(r[4], "Transfers"), to = mid(r[5], "Transfers");
      const mo = label(r[3]).m >= 0 ? label(r[3]).m : int(r[3]);
      if (!from || !to || from === to || nnum(r[6]) <= 0 || mo < 0 || mo > 11) { W("Transfers", id + ": সারি ঠিক নেই — বাদ"); continue; }
      let fc = {};
      try { fc = s(r[15]) ? JSON.parse(s(r[15])) : {}; } catch (e) { W("Transfers", id + ": জরিমানা/বকেয়ার বদল পড়া গেল না"); }
      const vd = voidText(r[11]);
      transfers.push({ id, entry_date: day(r[1]) || day(r[10]) || nowIso.slice(0, 10), year: int(r[2]) || curYear, month: mo,
        from_member: from, to_member: to, shares: nnum(r[6]), moved_amount: int(r[7]), reason: cut(r[8], 200),
        new_member: !!s(r[12]) && s(r[12]) !== "0", donor_prev_id: s(r[13]), recv_due_months: csvInts(r[14]),
        fine_changes: fc && typeof fc === "object" ? fc : {}, donor_paid_months: csvInts(r[16]),
        created_by: s(r[9]), created_at: ts(r[10]) || nowIso,
        voided_at: vd ? vd.at || nowIso : null, voided_by: vd ? vd.by : null, void_reason: vd ? cut(vd.why, 200) : null });
    }
    const newShares = [];
    for (const r of body("NewShares")) {
      const id = s(r[0]);
      if (!id) continue;
      const m = mid(r[2], "NewShares"), rin = acc(r[7]);
      if (!m || nnum(r[3]) <= 0 || !rin) { W("NewShares", id + ": সারি ঠিক নেই — বাদ"); continue; }
      newShares.push({ id, entry_date: day(r[1]) || day(r[9]) || nowIso.slice(0, 10), member_id: m, shares: nnum(r[3]),
        prev_years: int(r[4]), this_year: int(r[5]), total: int(r[6]), received_in: rin, created_by: s(r[8]), created_at: ts(r[9]) || nowIso });
    }
    const refunds = [];
    for (const r of body("Refunds")) {
      const id = s(r[0]);
      if (!id) continue;
      const m = mid(r[2], "Refunds"), pf = acc(r[6]);
      if (!m || !pf) { W("Refunds", id + ": সারি ঠিক নেই — বাদ"); continue; }
      let lid = s(r[7]) || null;
      if (lid && !ledger.has(lid)) { W("Refunds", id + ": আয়-ব্যয়ের সারি " + lid + " পাওয়া যায়নি"); lid = null; }
      refunds.push({ id, entry_date: day(r[1]) || day(r[9]) || nowIso.slice(0, 10), member_id: m, deposit: int(r[3]), profit: int(r[4]),
        total: int(r[5]), paid_from: pf, ledger_id: lid, created_by: s(r[8]), created_at: ts(r[9]) || nowIso });
      const mm = members.get(m);
      if (mm && !mm.active && !mm.left_on) mm.left_on = day(r[1]);
    }

    // ---------- ভোট ----------
    const polls = new Map(), votes = [];
    for (const r of body("Polls")) {
      const id = s(r[0]);
      if (!id) continue;
      const opts = s(r[2]).split("|").map(s).filter(Boolean);
      if (!s(r[1]) || opts.length < 2 || opts.length > 8) { W("Polls", id + ": প্রশ্ন/অপশন ঠিক নেই — বাদ"); continue; }
      const ends = day(r[4]);
      polls.set(id, { id, question: cut(r[1], 500), options: opts, rule: int(r[3]) === 75 ? 75 : 50, ends_on: validDay(ends) ? ends : null,
        is_open: s(r[5]) === "চালু", description: cut(r[7], 300), created_at: ts(r[6]) || nowIso, edited_at: ts(r[8]) });
    }
    const voted = new Set();
    for (const r of body("Votes")) {
      const pid = s(r[0]), un = s(r[1]).toLowerCase(), ch = Number(ascii(r[3]));
      if (!pid) continue;
      if (!polls.has(pid) || !uOk(un) || !Number.isInteger(ch) || ch < 0 || ch >= polls.get(pid).options.length) { W("Votes", pid + " " + un + ": ভোট ঠিক নেই — বাদ"); continue; }
      if (voted.has(pid + "|" + un)) continue;
      voted.add(pid + "|" + un);
      votes.push({ poll_id: pid, user_id: un, member_id: userOf.get(un).member_id || mid(r[2], null, false), choice: ch, created_at: ts(r[4]) || nowIso });
    }

    // ---------- নোটিফিকেশন ----------
    const notifications = [], nstate = [];
    const nfTs = (id) => parseInt(String(id).slice(1), 36) || 0;
    const rd = {};
    for (const un of users) rd[un] = PJ("nrd_" + un, {}) || {};
    let nid = 0;
    for (const r of body("Notifs")) {
      const key = s(r[0]);
      if (!key) continue;
      const to = s(r[2]).split(",").map((x) => x.trim().toLowerCase()).filter((x) => uOk(x));
      if (!to.length) continue;
      const id = ++nid;
      const kind = NF_KINDS.includes(s(r[6])) ? s(r[6]) : "msg";
      notifications.push({ id, at: ts(r[1]) || nowIso, recipients: [...new Set(to)], title: cut(r[3], 120), body: cut(r[4], 500),
        page: s(r[5]), kind, grp: "" });
      for (const un of new Set(to)) {
        const o = rd[un];
        const read = nfTs(key) <= (Number(o.t) || 0) || (o.r || []).includes(key);
        const hid = (o.h || []).includes(key);
        if (read || hid) nstate.push({ user_id: un, notification_id: id, read_at: read ? ts(r[1]) || nowIso : null, hidden: hid });
      }
    }
    const pushPrefs = [];
    for (const un of users) {
      const o = PJ("npf_" + un, null);
      if (o && typeof o === "object" && Object.keys(o).length) pushPrefs.push({ user_id: un, prefs: o });
    }

    // ---------- লগইন, স্থগিত, কার্যক্রম ----------
    const logins = [];
    for (const r of body("Logins")) {
      const at = ts(r[0]);
      if (!at) continue;
      const un = s(r[1]).toLowerCase();
      logins.push({ at, user_id: uOk(un) ? un : null, kind: s(r[3]) === "use" ? "use" : "login", device: cut(r[4], 120) });
    }
    const suspensions = [];
    for (const r of body("Suspensions")) {
      const un = s(r[1]).toLowerCase();
      if (!s(r[0]) || !uOk(un)) { if (s(r[0])) W("Suspensions", un + ": ব্যবহারকারী নেই — বাদ"); continue; }
      const end = day(r[4]);
      const until = end ? new Date(Date.parse(end + "T00:00:00+06:00") + 864e5).toISOString() : ts(r[0]) || nowIso;
      const lift = s(r[7]), lm = lift.match(/^(.*?)\s*\((.*)\)\s*$/);
      suspensions.push({ at: ts(r[0]) || nowIso, user_id: un, reason: cut(r[3], 200) || "—", until, by_name: s(r[5]),
        lifted_at: lift ? ts(lm ? lm[1] : lift) || nowIso : null, lifted_how: s(r[6]) === "চলছে" ? "" : s(r[6]) });
    }
    const activity = [];
    for (const r of body("Log")) {
      const at = ts(r[0]);
      if (!at || !s(r[3])) continue;
      activity.push({ at, who: s(r[1]), role: s(r[2]), action: s(r[3]), details: s(r[4]).slice(0, 2000) });
    }

    // ---------- সেটিং থেকে বাকি টেবিল ----------
    const settings = [];
    if (settingsFile) {
      const put = (k, v) => { if (v != null) settings.push({ key: k, value: String(v) }); };
      put("year", curYear);
      put("est", P("set_est")); put("slogan", P("set_slogan")); put("msgr", P("set_msgr")); put("spr", P("spr"));
      put("cash_on", P("cash_off") === "1" ? "false" : "true");
      put("pay_num", P("pay_num")); put("pay_type", P("pay_type")); put("pay_wa", P("pay_wa"));
      put("mnt_on", P("mnt_on") === "1" ? "true" : "false");
      put("mnt_bn", P("mnt_bn")); put("mnt_en", P("mnt_en")); put("mnt_at", P("mnt_at") || "");
      put("nf_lock", P("nf_lock")); put("pi_req", P("pi_req"));
      const yc = Number(P("yc_" + curYear));
      put("year_closed_at", yc ? new Date(yc).toISOString() : "");
    }
    const fineRuns = [];
    for (const k of Object.keys(props)) {
      const m = k.match(/^fa_(\d{4})_(\d{1,2})$/);
      if (!m || Number(m[2]) > 11) continue;
      const v = String(props[k]);
      fineRuns.push({ year: Number(m[1]), month: Number(m[2]), ran_at: nowIso, count: v === "skip" ? 0 : int(v), skipped: v === "skip" });
    }
    const fs0 = (P("fa_start") || "").match(/^fa_(\d{4})_(\d{1,2})$/);
    if (fs0 && !fineRuns.length) {   // শুরুর মাসে এখনো চলেনি: আগের মাসটিকে "বাদ" চিহ্ন, যাতে প্রথমবারের নিয়ম আবার না খাটে
      let y = Number(fs0[1]), mo = Number(fs0[2]) - 1;
      if (mo < 0) { mo = 11; y--; }
      fineRuns.push({ year: y, month: mo, ran_at: nowIso, count: 0, skipped: true });
    }
    const fineWait = [];
    const fwo = PJ("fa_wait", {}) || {};
    for (const k of Object.keys(fwo)) {
      const m = k.match(/^(\d{4})_(\d{1,2})$/);
      if (!m) continue;
      for (const nm of fwo[k] || []) { const id = mid(nm, "fa_wait", false); if (id) fineWait.push({ member_id: id, year: Number(m[1]), month: Number(m[2]) }); }
    }
    const reminders = [];
    const rl = PJ("rem_log", {}) || {};
    for (const nm of Object.keys(rl)) {
      const id = mid(nm, "rem_log", false);
      if (id && Number(rl[nm])) reminders.push({ member_id: id, sent_at: new Date(Number(rl[nm])).toISOString() });
    }
    const jobState = [];
    for (const k of Object.keys(props)) if (/^gl_\d{4}$/.test(k)) jobState.push({ k, v: String(props[k]), at: nowIso });

    const clean = (rows, keys) => rows.map((o) => { const x = {}; for (const k of keys) x[k] = o[k] === undefined ? null : o[k]; return x; });
    const memberRows = [...members.values()];
    for (const m of memberRows) if (m.id[0] === "X") m.active = false;

    const T = {
      "public.members": memberRows,
      "public.member_private": mpriv,
      "public.member_nid": mnid,
      "public.contributions": [...contrib.values()],
      "public.arrears": clean([...arrears.values()], ["id", "member_id", "year", "month", "amount", "status", "source", "origin", "edits", "created_at"]),
      "public.fines": clean([...fines.values()], ["id", "member_id", "year", "month", "amount", "status", "reason", "auto", "closed_year",
        "created_at", "voided_at", "voided_by", "void_reason", "no_fault"]).map((f) => ({ ...f, no_fault: !!f.no_fault })),
      "public.special_contributions": clean([...special.values()], ["id", "entry_date", "member_id", "year", "month", "amount", "note", "source",
        "created_by", "created_at", "voided_at", "voided_by", "void_reason"]),
      "public.fine_runs": fineRuns,
      "public.fine_wait": fineWait,
      "public.payments": [...payments.values()],
      "public.receipts": [...receipts.values()],
      "public.bank_deposits": bank,
      "public.reminders": reminders,
      "public.summary": summary,
      "public.investments": clean([...invs.values()], ["id", "sector", "amount", "invest_date", "current_value", "value_date", "note", "owner",
        "land", "until_date", "returned_on", "created_at", "voided_at", "voided_by", "void_reason"]),
      "public.inv_values": invValues,
      "public.notices": notices,
      "public.rules": rules,
      "public.images": images,
      "public.ledger": clean([...ledger.values()], ["id", "entry_date", "type", "category", "amount", "from_acc", "to_acc", "note", "investment_id",
        "created_by", "created_at", "voided_at", "voided_by", "void_reason"]),
      "public.journal": journal,
      "public.transfers": transfers,
      "public.new_shares": newShares,
      "public.refunds": refunds,
      "public.polls": [...polls.values()],
      "public.activity_log": activity,
    };
    // ব্যবহারকারীর আইডি SQL-এ বসে (আগের লগইন থাকলে একই আইডি): এই টেবিলগুলোর user_id/recipients-এ ইউজারনেম থাকে
    const U = {
      "public.profiles": profiles,
      "private.legacy_passwords": legacy,
      "public.votes": votes,
      "public.push_prefs": pushPrefs,
      "public.notifications": notifications,
      "public.notification_state": nstate,
      "public.login_history": logins,
      "public.suspensions": suspensions,
    };

    // ---------- শেষ যাচাই (টাকার মিল) ----------
    const sum = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0);
    const check = {
      year: curYear,
      members: memberRows.length,
      active: memberRows.filter((m) => m.active).length,
      shares: sum(memberRows.filter((m) => m.active), (m) => m.shares),
      contrib: sum(T["public.contributions"].filter((c) => c.year === curYear), (c) => c.amount),
      special: sum(T["public.special_contributions"].filter((c) => c.year === curYear && !c.voided_at), (c) => c.amount),
      finesPaid: sum(T["public.fines"].filter((f) => f.status === "paid" && !f.voided_at && f.closed_year == null), (f) => f.amount),
      finesDue: sum(T["public.fines"].filter((f) => f.status === "due" && !f.voided_at), (f) => f.amount),
      arrearsDue: sum(T["public.arrears"].filter((a) => a.status === "due"), (a) => a.amount),
      pending: T["public.payments"].filter((p) => p.status === "pending").length,
    };

    return { tables: T, userTables: U, users, settings, jobState, warnings: warn, check, curYear, made: nowIso };
  }

  // ======================================================================
  // SQL
  // ======================================================================
  const TRUNCATE = ["public.members", "public.profiles", "public.contributions", "public.special_contributions", "public.arrears",
    "public.fines", "public.fine_runs", "public.fine_wait", "public.payments", "public.receipts", "public.bank_deposits",
    "public.reminders", "public.summary", "public.investments", "public.inv_values", "public.notices", "public.rules", "public.images",
    "public.ledger", "public.journal", "public.transfers", "public.new_shares", "public.refunds", "public.polls", "public.notifications",
    "public.login_history", "public.suspensions", "public.activity_log", "private.legacy_passwords"];
  const ORDER = ["public.members", "public.member_private", "public.member_nid", "public.profiles", "private.legacy_passwords",
    "public.contributions", "public.arrears", "public.fines", "public.special_contributions", "public.fine_runs", "public.fine_wait",
    "public.payments", "public.receipts", "public.bank_deposits", "public.reminders", "public.summary", "public.investments",
    "public.inv_values", "public.notices", "public.rules", "public.images", "public.ledger", "public.journal", "public.transfers",
    "public.new_shares", "public.refunds", "public.polls", "public.votes", "public.push_prefs", "public.notifications",
    "public.notification_state", "public.login_history", "public.suspensions", "public.activity_log"];
  const USER_FIELDS = { "public.notifications": ["recipients"] };

  function toSql(model, opt) {
    opt = opt || {};
    const all = Object.assign({}, model.tables, model.userTables);
    const big = JSON.stringify(all) + JSON.stringify(model.settings) + JSON.stringify(model.users);
    let tag = "uifimp";
    while (big.includes("$" + tag + "$")) tag = "uifimp" + Math.random().toString(36).slice(2, 7);
    const q = (x) => "$" + tag + "$" + JSON.stringify(x) + "$" + tag + "$::jsonb";
    const L = [];
    const money = MONEY_TABLES.map((t) => "'" + t + "'").join(",");
    L.push(`-- UIF: শিট থেকে Supabase-এ ডাটা আনা (তৈরি ${model.made}, চলতি বছর ${model.curYear})`,
      `-- Supabase Dashboard → SQL Editor-এ পুরোটা একসাথে চালান। 01–20 SQL ফাইল আগে চালানো থাকতে হবে।`,
      `-- আগের সব ডাটা মুছে শিটের ডাটা বসে। ভুল হলে কিছুই বদলায় না (পুরোটা এক লেনদেনে)।`,
      `-- এই ফাইলে সদস্যদের ব্যক্তিগত তথ্য ও পাসওয়ার্ডের হ্যাশ আছে: কাউকে পাঠাবেন না, GitHub-এ রাখবেন না, কাজ শেষে মুছে ফেলুন।`,
      `begin;`,
      `set local uif.skip_log = 'on';`);
    // নিরাপত্তা: Supabase-এ নিজের টাকার কাজ হয়ে থাকলে থামা
    L.push(`do $g$
declare last timestamptz; n int;
begin
  if to_regclass('public.members') is null or to_regprocedure('private.j_sync(text,text)') is null then
    raise exception 'আগে 01–20 SQL ফাইলগুলো চালান';
  end if;
  ${opt.force ? "return; -- জোর করে আনা বেছে নেওয়া হয়েছে" : ""}
  select nullif(v, '')::timestamptz into last from private.job_state where k = 'import_at';
  if last is null then
    if exists (select 1 from public.payments) or exists (select 1 from public.contributions) or exists (select 1 from public.ledger)
       or exists (select 1 from public.fines) or exists (select 1 from public.special_contributions) then
      raise exception 'থামানো হলো: Supabase-এ আগে থেকেই টাকার হিসাব আছে, কিন্তু আগে কখনো শিট থেকে আনা হয়নি। এগুলো মুছে যাবে — নিশ্চিত হলে পাতায় "জোর করে আনুন" বেছে নতুন SQL বানান।';
    end if;
  else
    select count(*) into n from public.activity_log
     where at > last and role in ('admin', 'cashier', 'member') and split_part(action, '.', 1) in (${money});
    if n > 0 then
      raise exception 'থামানো হলো: শেষবার আনার (%) পর Supabase-এ %টি টাকার কাজ হয়েছে। আবার আনলে সেগুলো মুছে যাবে — নিশ্চিত হলে পাতায় "জোর করে আনুন" বেছে নতুন SQL বানান।', last, n;
    end if;
  end if;
end $g$;`);
    L.push(`create or replace function pg_temp.uif_load(t text, rows jsonb) returns void language plpgsql as $f$
declare cols text; ov text := ''; n int;
begin
  if jsonb_array_length(rows) = 0 then return; end if;
  select string_agg(quote_ident(a.attname), ', ' order by a.attnum) into cols from pg_attribute a
   where a.attrelid = t::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and (rows->0) ? a.attname;
  if exists (select 1 from pg_attribute a where a.attrelid = t::regclass and a.attidentity = 'a' and (rows->0) ? a.attname) then
    ov := 'overriding system value';
  end if;
  execute format('insert into %s (%s) %s select %s from jsonb_populate_recordset(null::%s, $1)', t, cols, ov, cols, t) using rows;
end $f$;`);
    L.push(`drop table if exists pg_temp.uif_u; create temp table uif_u (username text primary key, uid uuid not null);`);
    L.push(`create or replace function pg_temp.uif_user(un text) returns uuid language plpgsql as $f$
declare id uuid; em text := un || '@uif.invalid'; cols text := 'id, email'; vals text := '$1, $2'; c record;
begin
  select u.id into id from auth.users u where lower(u.email) = em;
  if id is not null then return id; end if;
  id := gen_random_uuid();
  for c in select * from (values ('aud', '''authenticated'''), ('role', '''authenticated'''), ('encrypted_password', ''''''),
      ('email_confirmed_at', 'now()'), ('instance_id', '''00000000-0000-0000-0000-000000000000'''),
      ('raw_app_meta_data', '''{"provider":"email","providers":["email"]}'''), ('raw_user_meta_data', '''{}'''),
      ('created_at', 'now()'), ('updated_at', 'now()'), ('confirmation_token', ''''''), ('recovery_token', ''''''),
      ('email_change_token_new', ''''''), ('email_change', ''''''), ('email_change_token_current', ''''''),
      ('phone_change', ''''''), ('phone_change_token', ''''''), ('reauthentication_token', '''''')) x(col, val)
    where exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = x.col
                    and is_generated = 'NEVER') loop
    cols := cols || ', ' || c.col; vals := vals || ', ' || c.val;
  end loop;
  execute format('insert into auth.users (%s) values (%s)', cols, vals) using id, em;
  if to_regclass('auth.identities') is not null then
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
    values (gen_random_uuid(), id, id::text, 'email', jsonb_build_object('sub', id::text, 'email', em, 'email_verified', true), now(), now());
  end if;
  return id;
end $f$;`);
    L.push(`create or replace function pg_temp.uif_uid(un text) returns uuid language plpgsql as $f$
declare r uuid;
begin
  if un is null then return null; end if;
  select uid into r from uif_u where username = un;
  if r is null then raise exception 'ব্যবহারকারী পাওয়া যায়নি: %', un; end if;
  return r;
end $f$;`);
    L.push(`create or replace function pg_temp.uif_map(rows jsonb, f text) returns jsonb language plpgsql as $f$
declare o jsonb := '[]'; r jsonb;
begin
  for r in select * from jsonb_array_elements(rows) loop
    if jsonb_typeof(r->f) = 'array' then
      r := jsonb_set(r, array[f], (select coalesce(jsonb_agg(to_jsonb(pg_temp.uif_uid(e))), '[]') from jsonb_array_elements_text(r->f) e));
    elsif jsonb_typeof(r->f) = 'string' then
      r := jsonb_set(r, array[f], to_jsonb(pg_temp.uif_uid(r->>f)));
    end if;
    o := o || jsonb_build_array(r);
  end loop;
  return o;
end $f$;`);
    // পুশের ফোন নিবন্ধন রেখে দেওয়া
    L.push(`drop table if exists pg_temp.uif_keep_pd; create temp table uif_keep_pd as select * from public.push_devices;`);
    const trigTables = ORDER.filter((t) => t.startsWith("public."));
    L.push(`do $f$ declare t text; begin
  foreach t in array array[${trigTables.map((t) => "'" + t + "'").join(", ")}] loop
    execute format('alter table %s disable trigger user', t);
  end loop;
end $f$;`);
    L.push(`truncate ${TRUNCATE.join(", ")} cascade;`);
    // লগইনের ব্যবহারকারী: আগে থাকলে একই আইডি, না থাকলে নতুন; শিটে নেই এমন পুরোনো লগইন মোছা
    L.push(`insert into uif_u select un, pg_temp.uif_user(un) from jsonb_array_elements_text(${q(model.users)}) un;`);
    L.push(`delete from auth.users where lower(email) like '%@uif.invalid' and id not in (select uid from uif_u);`);
    for (const t of ORDER) {
      let rows = all[t] || [];
      if (!rows.length) continue;
      if (model.userTables[t]) {
        const f = (USER_FIELDS[t] || ["user_id"])[0];
        L.push(`select pg_temp.uif_load('${t}', pg_temp.uif_map(${q(rows)}, '${f}'));`);
      } else L.push(`select pg_temp.uif_load('${t}', ${q(rows)});`);
    }
    if (model.settings.length) {
      L.push(`insert into public.settings (key, value) select r->>'key', r->>'value' from jsonb_array_elements(${q(model.settings)}) r
  on conflict (key) do update set value = excluded.value;`);
    }
    if (model.jobState.length) {
      L.push(`insert into private.job_state (k, v, at) select r->>'k', r->>'v', now() from jsonb_array_elements(${q(model.jobState)}) r
  on conflict (k) do update set v = excluded.v, at = excluded.at;`);
    }
    L.push(`insert into public.push_devices select * from uif_keep_pd where user_id in (select user_id from public.profiles) on conflict do nothing;`);
    L.push(`do $f$ declare r record; begin
  for r in select a.attrelid::regclass::text t, a.attname c from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
            where a.attidentity <> '' and n.nspname in ('public', 'private') and c.relkind = 'r' loop
    execute format('select setval(pg_get_serial_sequence(%L, %L), coalesce((select max(%I) from %s), 0) + 1, false)', r.t, r.c, r.c, r.t);
  end loop;
end $f$;`);
    L.push(`do $f$ declare t text; begin
  foreach t in array array[${trigTables.map((t) => "'" + t + "'").join(", ")}] loop
    execute format('alter table %s enable trigger user', t);
  end loop;
end $f$;`);
    // সংখ্যা যাচাই
    const counts = ORDER.map((t) => `('${t}', ${(all[t] || []).length})`).join(", ");
    L.push(`drop table if exists pg_temp.uif_check; create temp table uif_check as select t, want, 0::bigint got from (values ${counts}) v(t, want);
do $f$ declare r record; n bigint; begin
  for r in select t from uif_check loop execute format('select count(*) from %s', r.t) into n; update uif_check set got = n where t = r.t; end loop;
  if exists (select 1 from uif_check where got <> want and t <> 'public.activity_log') then
    raise exception 'আনা মেলেনি: %', (select string_agg(t || ' ' || got || '/' || want, ', ') from uif_check where got <> want);
  end if;
end $f$;`);
    // খাতা মেলানো: শিটের Journal আর টেবিলের অবস্থায় পার্থক্য থাকলে একটি "প্রারম্ভিক ব্যালান্স" ভাউচার
    L.push(`drop table if exists pg_temp.uif_res; create temp table uif_res as select private.j_sync('migrate', 'শিট থেকে আনা') voucher;`);
    L.push(`insert into private.job_state (k, v, at) values ('import_at', now()::text, now()) on conflict (k) do update set v = excluded.v, at = excluded.at;`);
    L.push(`insert into public.activity_log (who, role, action, details) values ('সিস্টেম', 'system', 'import',
  ${"'"}শিট থেকে আনা · বছর ${model.curYear} · ${model.users.length} জন ব্যবহারকারী${"'"});`);
    L.push(`commit;`);
    L.push(`select (select coalesce(voucher, 'দরকার হয়নি') from uif_res) as "খাতা মেলানোর ভাউচার",
       (select count(*) from public.members) as "সদস্য", (select count(*) from public.profiles) as "লগইন",
       (select coalesce(sum(amount), 0) from public.contributions where year = ${model.curYear}) as "এ বছরের চাঁদা",
       (select count(*) from public.payments where status = 'pending') as "পেন্ডিং রিকোয়েস্ট";`);
    return L.join("\n") + "\n";
  }

  const api = { convert, toSql, ts, label, voidText, MONTHS };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UIFConvert = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
