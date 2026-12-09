// v322/v327: অ্যাডমিনের সংশোধন অংশ থেকে "সারাংশের হিসাব" ও "আগের বছরের বকেয়া চাঁদা" কার্ড মুছে ফেলা হয়েছে (সিয়ামের সিদ্ধান্ত, ০৯-১২-২০২৬)
// চালান: node app922.js
const path=require('path');const {chromium,devices}=require('playwright');const mock=require('./mockdata.js');
const APP=process.env.APP||'file://'+path.resolve(__dirname,'../../index.html');
async function open(f){const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});
 await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file://'))return r.continue();
  if(u.includes('script.google.com')){let q={};try{q=JSON.parse(r.request().postData()||'{}')}catch(e){}
   const o=JSON.parse(JSON.stringify(mock('admin')));if(f)f(o.data);
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(['login','data','login2'].includes(q.action)?o:{ok:true})})}
  if(/fonts\.(googleapis|gstatic)\.com/.test(u))return r.continue();return r.abort()});
 const p=await ctx.newPage();await p.clock.setFixedTime(new Date(Date.UTC(2026,11,9,6)));const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
 await p.goto(APP);await p.waitForTimeout(1500);await p.fill('#lu','demo');await p.fill('#lp','demo');await p.click('#lb');await p.waitForTimeout(2500);return {b,p,errs}}
const ok=(c,m)=>{if(!c){console.log("✗ "+m);process.exitCode=1}else console.log("✓ "+m)};
(async()=>{
 const {b,p,errs}=await open();
 await p.evaluate(()=>{go("admin");aTab("acc")});await p.waitForTimeout(800);
 await p.evaluate(()=>{const d=document.querySelector("details.fixw");if(d)d.open=true});await p.waitForTimeout(300);
 const r=await p.evaluate(()=>{const fx0=document.querySelector("details.fixw");const fx=document.querySelector("details.fixw");const h=fx?fx.innerHTML:"";
  return {fx:!!fx,sumCard:/🧮/.test(h),inp:!!document.getElementById("s_prev")||!!document.getElementById("s_jisan"),
   others:["cent","spadd","fadd","fac"].filter(k=>!h.includes(t(k))),sub:fx?fx.querySelector("small").textContent:"",fn:typeof saveSum,arr:/আগের বছরের বকেয়া/.test(h)}});
 ok(r.fx,"সংশোধন অংশ আছে");
 ok(!r.sumCard&&!r.inp,"সারাংশের হিসাব কার্ড ও তার ঘর নেই");
 ok(r.others.length===0,"সংশোধনের বাকি কার্ডগুলো আগের মতো আছে "+JSON.stringify(r.others));
 ok(!/সারাংশ/.test(r.sub),"সংশোধনের বিবরণে 'সারাংশ' শব্দ নেই: "+r.sub);
 ok(r.fn==="undefined","saveSum ফাংশন মুছে ফেলা হয়েছে");
 ok(!r.arr,"v327: আগের বছরের বকেয়া চাঁদা কার্ডও নেই");
 const t=await p.evaluate(()=>Math.round(calc().tot));ok(t>0,"মোট ফান্ডের হিসাব চলছে ("+t+")");
 ok(errs.length===0,"JS ত্রুটি নেই "+JSON.stringify(errs));await b.close();
})();
