// পরীক্ষা সংস্করণ বানায়: index.html → sbtest/index.html
// - আসল Supabase প্রজেক্ট (SB_ENV="prod"), কিন্তু শুধু দেখা যায় (লগইন, পাসওয়ার্ড বদল, 2FA চালু ছাড়া সব কাজ বন্ধ)
// - ফোনে রাখা তথ্য আলাদা নামে (sbt_…), তাই আসল অ্যাপের লগইন/ক্যাশের সাথে মেশে না
// - service worker বসায় না; আসল অ্যাপের service worker-এর অধীনে খুললে তার ক্যাশ মেরামত করে আসল অ্যাপে ফেরত পাঠায়
// চালান: node supabase/client/build_sbtest.cjs
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", "..");
let s = fs.readFileSync(path.join(root, "index.html"), "utf8");
function rep(a, b, n = 1) {
  const c = s.split(a).length - 1;
  if (c !== n) throw new Error(`"${a.slice(0, 60)}" ${c} বার পাওয়া গেছে (${n} বার হওয়ার কথা)`);
  s = s.split(a).join(b);
}

rep('const SB_ENV="test";', 'const SB_ENV="prod";');
// শুধু দেখা
rep("async function sbCall(o){const a=o.action,",
  'const SB_RO_OK=new Set(["login","login2","logout","data","ping","archive_get","log_get","sess_list","photo_get","rc_get","pay_info","leave_prev","ns_prev","tr_prev","pass_change","tfa_init","tfa_on"]);\n' +
  'async function sbCall(o){if(!SB_RO_OK.has(o.action))return{ok:false,error:"🧪 পরীক্ষা সংস্করণে শুধু দেখা যায় — কিছু বদলানো যাবে না"};const a=o.action,');
// service worker ও ইনস্টল বন্ধ
rep('serviceWorker.register("sw.js")', 'serviceWorker.getRegistration("/sbtest/")', 2);
s = s.replace(/<link rel="manifest"[^>]*>/, "");

const head = `<base href="/">
<script>/* 🧪 পরীক্ষা সংস্করণ: আলাদা localStorage, আর আসল অ্যাপের service worker থেকে সুরক্ষা */
(function(){var P="sbt_",S=null;try{S=window.localStorage}catch(e){}
if(S){var mine=function(){return Object.keys(S).filter(function(k){return k.indexOf(P)===0})};
var W={getItem:function(k){return S.getItem(P+k)},setItem:function(k,v){S.setItem(P+k,String(v))},removeItem:function(k){S.removeItem(P+k)},
clear:function(){mine().forEach(function(k){S.removeItem(k)})},key:function(i){var a=mine();return a[i]?a[i].slice(P.length):null}};
Object.defineProperty(W,"length",{get:function(){return mine().length}});
try{Object.defineProperty(window,"localStorage",{value:W,configurable:true})}catch(e){}}
var C=navigator.serviceWorker&&navigator.serviceWorker.controller;
if(C){window.SBT_BLOCK=1;/* আসল অ্যাপের ক্যাশে ভুল করে এই পাতা ঢুকে থাকলে আসলটা ফেরত বসানো */
fetch("/index.html",{cache:"reload"}).then(function(r){if(!r.ok)throw 0;return caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf("uif-v")===0}).map(function(k){return caches.open(k).then(function(c){return c.put(new Request("/index.html"),r.clone())})}))})})
.catch(function(){}).then(function(){document.body.innerHTML='<div style="padding:24px;font:17px/1.6 sans-serif;color:#fff;background:#7a1f1f;min-height:100vh">🧪 পরীক্ষা সংস্করণটি এই ব্রাউজারে খোলা যাবে না, কারণ এখানে আসল অ্যাপ চালু আছে।<br><br>Chrome-এ ⋮ → <b>New Incognito tab</b> খুলে সেখানে ঠিকানাটি লিখুন।<br><br><a style="color:#fff" href="/index.html">আসল অ্যাপে ফিরুন</a></div>'})}
})();</script>`;
rep("<head>", "<head>\n" + head);
// পরীক্ষার চিহ্ন
rep("</body>", `<div id="sbt_tag" style="position:fixed;left:8px;bottom:8px;z-index:99999;pointer-events:none;background:#b45309;color:#fff;font:600 12px/1.3 sans-serif;padding:5px 9px;border-radius:8px;box-shadow:0 2px 8px #0006">🧪 পরীক্ষা · আসল ডাটা · শুধু দেখা</div>
<script>if(window.SBT_BLOCK){try{document.body.style.visibility="hidden";setTimeout(function(){document.body.style.visibility=""},50)}catch(e){}}</script>
</body>`);
rep("<title>United", "<title>🧪 পরীক্ষা · United");

fs.mkdirSync(path.join(root, "sbtest"), { recursive: true });
fs.writeFileSync(path.join(root, "sbtest", "index.html"), s);
console.log("sbtest/index.html তৈরি:", s.length, "বাইট");
