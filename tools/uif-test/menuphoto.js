// অ্যাপ v402: মেনুর উপরের প্রোফাইল কার্ডে নিজের ছবি।
// আগে মেনু একবার আঁকা হয়ে গেলে, পরে সার্ভার থেকে ছবি এলেও খালি আইকন থেকে যেত (সিয়ামের অভিযোগ)।
// সার্ভার লাগে না: mockdata.js-এর নকল লগইন সরাসরি loginOK()-এ দেওয়া হয়। চালান: node menuphoto.js
const path=require('path');const {chromium,devices}=require('playwright');
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log((c?'✓ ':'✗ ')+m)};
const IMG='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="red"/></svg>');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['Pixel 7']});
 await c.route('**/*',r=>/^file:/.test(r.request().url())?r.continue():r.abort());
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,160)));
 await p.goto('file://'+path.resolve(__dirname,'../../index.html'));await p.waitForTimeout(1200);
 const side=()=>p.evaluate(()=>{try{SK="";}catch(e){}const sk=()=>{const e=document.querySelector('#side .spa img');return e&&e.getAttribute('src')};return sk()});
 const draw=()=>p.evaluate(()=>{const s=document.getElementById('side');if(typeof sideSync=='function')sideSync();else render(1);return!!s});
 await p.evaluate(async m=>{await loginOK(m)},require('./mockdata.js')('admin'));await p.waitForTimeout(800);
 const N=await p.evaluate(()=>{const n=String(USER.name).trim();delete PH[n];return n});
 const r=async()=>{await p.evaluate(()=>{try{render(1)}catch(e){}});await p.waitForTimeout(250);return p.evaluate(()=>{const e=document.querySelector('#side .spa img');return e&&e.getAttribute('src')})};
 let s=await r();ok(s&&/^data:image\/svg\+xml,%3Csvg/.test(s),'ছবি না থাকলে খালি প্রোফাইল-আইকন');
 await p.evaluate(a=>{PH[a.n]={img:a.img,v:'a1'}},{img:IMG,n:N});s=await r();ok(s==IMG,'ছবি পরে এলে মেনুতে ছবি দেখায়');
 const IMG2=IMG.replace('red','blue');await p.evaluate(a=>{PH[a.n]={img:a.img,v:'a2'}},{img:IMG2,n:N});s=await r();ok(s==IMG2,'ছবি বদলালে মেনুতেও বদলায়');
 await p.evaluate(n=>{delete PH[n]},N);s=await r();ok(s&&s!=IMG2&&/^data:image\/svg\+xml,%3Csvg/.test(s),'ছবি মুছলে আবার খালি আইকন');
 ok(!errs.length,'কোনো ত্রুটি নেই '+errs.join('|'));
 await b.close();console.log(`\n${pass} পাস, ${fail} ব্যর্থ`);process.exit(fail?1:0)})();
