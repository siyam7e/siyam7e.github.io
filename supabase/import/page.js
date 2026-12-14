// শিট থেকে আনার পাতা: ফাইল পড়া → সারাংশ ও সতর্কতা দেখানো → import.sql নামানো (সব ব্রাউজারের ভেতরে)
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const bn = (x) => String(x).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
  const tk = (n) => bn(Math.round(n).toLocaleString("en-IN")) + " ৳";
  let model = null;

  const ready = () => { $("go").disabled = !$("book").files.length; };
  $("book").addEventListener("change", ready);
  $("settings").addEventListener("change", ready);

  function fail(e) {
    $("err").textContent = "সমস্যা: " + (e && e.message ? e.message : e);
    $("err").hidden = false;
  }

  $("go").addEventListener("click", async () => {
    $("err").hidden = true; $("result").hidden = true; $("dl").hidden = true; model = null;
    $("go").disabled = true; $("go").textContent = "পড়া হচ্ছে…";
    try {
      const book = await UIFXlsx.readXlsx(await $("book").files[0].arrayBuffer());
      const st = $("settings").files.length ? await $("settings").files[0].text() : null;
      model = await UIFConvert.convert(book, st);
      const c = model.check, T = Object.assign({}, model.tables, model.userTables);
      const rows = [
        ["চলতি বছর", bn(c.year)], ["সদস্য (সক্রিয়)", bn(c.members) + " (" + bn(c.active) + ")"], ["মোট নাম (সক্রিয়)", bn(c.shares)],
        ["লগইন", bn(model.users.length)], ["এ বছরের চাঁদা", tk(c.contrib)], ["এ বছরের বিশেষ চাঁদা", tk(c.special)],
        ["এ বছরের পরিশোধিত জরিমানা", tk(c.finesPaid)], ["বাকি জরিমানা", tk(c.finesDue)], ["আগের বছরের বাকি বকেয়া", tk(c.arrearsDue)],
        ["পেন্ডিং রিকোয়েস্ট", bn(c.pending)],
      ];
      for (const [t, r] of Object.entries(T)) rows.push([t.replace(/^(public|private)\./, ""), bn(r.length) + " সারি"]);
      const tb = $("sum"); tb.textContent = "";
      for (const [a, b] of rows) {
        const tr = tb.insertRow(); tr.insertCell().textContent = a;
        const td = tr.insertCell(); td.textContent = b; td.className = "n";
      }
      const ul = $("warn"); ul.textContent = "";
      for (const w of model.warnings) { const li = document.createElement("li"); li.textContent = w.sheet + ": " + w.msg; ul.appendChild(li); }
      $("wn").textContent = "(" + bn(model.warnings.length) + "টি)";
      if (!model.warnings.length) { const li = document.createElement("li"); li.textContent = "কোনো সতর্কতা নেই"; li.style.color = "var(--ok)"; ul.appendChild(li); }
      $("result").hidden = false; $("dl").hidden = false;
    } catch (e) { fail(e); }
    $("go").textContent = "পড়ুন ও যাচাই করুন"; ready();
  });

  $("save").addEventListener("click", () => {
    if (!model) return;
    if ($("force").checked && !confirm("Supabase-এ শেষবার আনার পর যা যা টাকার কাজ হয়েছে, সব মুছে যাবে। নিশ্চিত?")) return;
    const sql = UIFConvert.toSql(model, { force: $("force").checked });
    const url = URL.createObjectURL(new Blob([sql], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "import.sql";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });
})();
