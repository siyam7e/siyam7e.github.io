const C="uif-v430",A=["./","index.html","pn-en.js","manifest.json","logo.png","logo-120.png","logo-160.png","icon-192.png","badge-72.png","uif-serif-bn.woff2"];
try{importScripts("pn-en.js")}catch(x){}
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(A.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting()))});/* v420: সব ফাইল না নামলে নতুন সংস্করণ চালু হয় না, পুরোনোটাই চলে */
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!=C&&x!="uif-flag").map(x=>caches.delete(x)))));self.clients.claim()});
// v217: নতুন সংস্করণ নামানোর সময় ব্রাউজারের পুরোনো কপি নয়, সবসময় সার্ভারের টাটকা ফাইল (cache:"reload"/"no-cache") — পুরোনো-নতুন ফাইল মিশে যাওয়া রোধ
// v194: ফোনে রাখা কপি দিয়ে সাথে সাথে খোলে, পেছনে নতুনটা নামিয়ে রাখে (নতুন সংস্করণ এলে "আপডেট করুন" বার্তা আগের মতোই)
self.addEventListener("fetch",e=>{const q=e.request;/* v395: APK ফাইল ক্যাশে রাখা হয় না — সবসময় সার্ভারের টাটকা ফাইল */if(q.method!="GET"||new URL(q.url).origin!=location.origin||/\.apk$/i.test(new URL(q.url).pathname))return;const nav=q.mode=="navigate",k=nav?"index.html":q;
e.respondWith(caches.open(C).then(c=>c.match(k).then(h=>{const n=fetch(nav?new Request(q.url,{cache:"no-cache",credentials:"same-origin"}):new Request(q,{cache:"no-cache"})).then(r=>{if(r&&r.ok&&r.type=="basic")c.put(k,r.clone()).catch(()=>{});return r});if(h){try{e.waitUntil(n.catch(()=>{}))}catch(x){}return h}return n.catch(()=>caches.match(q))})))});
// ফোনে নোটিফিকেশন (Firebase থেকে আসে)
self.addEventListener("push",e=>{let j={};try{j=e.data?e.data.json():{}}catch(x){try{j={data:{body:e.data.text()}}}catch(y){}}
const d=j.data||j,n=j.notification||{},url=d.url||"home";let title=d.title||n.title||"UIF",body=d.body||n.body||"",lg="bn";
// v210: English mode — অ্যাপ "uif-flag"/i18n-এ ভাষা ও ইংরেজি নাম রাখে; সেই অনুযায়ী এই ফোনে ইংরেজিতে দেখায়
const tg=d.tag||"";e.waitUntil(caches.open("uif-flag").then(c=>c.match("i18n")).then(r=>r?r.json():{}).catch(()=>({})).then(o=>{if(o&&o.l=="en"&&self.pnEn){lg="en";title=pnEn(title,o.n);body=pnEn(body,o.n)}return self.clients.matchAll({type:"window",includeUncontrolled:true})}).then(cs=>{cs.forEach(c=>{try{c.postMessage({pushAck:tg})}catch(x){}});const f=tg!="test"&&cs.find(c=>c.visibilityState=="visible"&&c.focused);if(f){f.postMessage({push:{title,body,url}});return}
return self.registration.showNotification(title,{body,icon:"icon-192.png",badge:"badge-72.png",tag:d.tag||("uif-"+Date.now()),renotify:true,data:{url},vibrate:[80,40,80],lang:lg})}))});
self.addEventListener("notificationclick",e=>{e.notification.close();const u=(e.notification.data||{}).url||"home";
e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(cs=>{const c=cs[0];if(c){c.postMessage({go:u});return c.focus()}return self.clients.openWindow("./index.html?go="+encodeURIComponent(u))}))});
