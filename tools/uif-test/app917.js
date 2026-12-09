// v321→v323: মোট ফান্ডের ভাঙন। v323-এ আগের বছরের জরিমানা আর আলাদা লাইনে নয় — "পূর্ববর্তী বছর (২০২৫)"-এর ভেতরে (নিয়মিত + বিশেষ + জরিমানা); জিসানের সঞ্চয় ০ হলে লাইন নেই
// চালান: node app917.js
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
 {const {b,p,errs}=await open(D=>{D.Summary[0][1]=320600;D.ArchF={"2025":5600};});
  const r=await p.evaluate(()=>{const k=calc(),h=brk(k),d=document.createElement("div");d.innerHTML=h;
   const rows=[...d.querySelectorAll(".bkr")].map(x=>[x.querySelector("b").textContent,x.querySelector("em").textContent]),subs=[...d.querySelectorAll(".bkr small")].map(x=>x.textContent);
   const sum=[...d.querySelectorAll(".bkr")].reduce((a,x)=>{const v=+x.querySelector("em").textContent.replace(/[^0-9]/g,"");return a+(x.classList.contains("neg")?-v:v)},0);const mSp=(D.spc||[]).filter(x=>fm(x.mon)>=0).reduce((a,x)=>a+x.amt,0),cr=rows.find(x=>/চলতি বছর/.test(x[0]));return {rows,sum,subs,tot:k.tot,cur:cr?+cr[1].replace(/[^0-9]/g,""):-1,exp:k.c+mSp+k.fp}});
  ok(r.rows.some(x=>x[0]=="পূর্ববর্তী বছর (২০২৫)"&&x[1].replace(/[^0-9]/g,"")=="320600"),"পূর্ববর্তী বছর (২০২৫) = ৩,২০,৬০০ (জরিমানাসহ পুরো অঙ্ক)");
  ok(!r.rows.some(x=>/^জরিমানা \(/.test(x[0])),"আগের বছরের জরিমানার আলাদা লাইন নেই");
  ok(r.subs.includes("নিয়মিত চাঁদা + বিশেষ চাঁদা + জরিমানা"),"নিচের ছোট লেখা: নিয়মিত চাঁদা + বিশেষ চাঁদা + জরিমানা");
  ok(r.rows.some(x=>x[0]=="চলতি বছর (২০২৬)")&&r.subs.filter(x=>x=="নিয়মিত চাঁদা + বিশেষ চাঁদা + জরিমানা").length==2,"চলতি বছর (২০২৬) — নিয়মিত চাঁদা + বিশেষ চাঁদা + জরিমানা (v328)");
  ok(!r.rows.some(x=>x[0]=="জরিমানা জমা"),"চলতি বছরের জরিমানার আলাদা লাইন নেই (v328)");
  ok(r.cur===Math.round(r.exp),"চলতি বছরের অঙ্ক = চাঁদা + বিশেষ + জরিমানা ("+r.cur+")");
  ok(!r.rows.some(x=>x[0]=="মাসিক চাঁদা"),"পুরনো শিরোনাম 'মাসিক চাঁদা' নেই");
  ok(!r.rows.some(x=>/জিসান/.test(x[0])),"জিসানের সঞ্চয় ০ — লাইন নেই");
  const ir=r.rows.findIndex(x=>x[0]=="সেচের জন্য প্রদান");ok(ir>=0&&r.subs[ir]=="সেচ ও চাষের খরচ","সেচের লাইনে শিরোনাম ও ছোট লেখা আলাদা — একই কথা দুবার নয় (v333)");
 ok(r.sum===Math.round(r.tot),"সব লাইনের যোগফল = মোট ফান্ড ("+r.sum+")");
  ok(errs.length===0,"JS ত্রুটি নেই "+JSON.stringify(errs));await b.close()}
 {const {b,p}=await open(D=>{D.Summary[1][1]=26000;});
  const r=await p.evaluate(()=>{const h=brk(calc());return {j:/জিসান/.test(h),f:/জরিমানা \(|জরিমানা জমা/.test(h)}});
  ok(r.j&&!r.f,"সঞ্চয় থাকলে জিসানের লাইন দেখায়; আলাদা জরিমানা লাইন নেই");await b.close()}
})();
