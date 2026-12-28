// v328: মোট ফান্ডের ছোট লেখা এক লাইনে (জায়গা না থাকলে কমার পরে ২ লাইনে); জরিমানা তালিকার নিচে মোটের সঙ্গে পরিশোধিত ও বাকি জরিমানা; মোট ফান্ডে চলতি বছরের জরিমানা "চলতি বছর"-এর ভেতরে (app917-এ)
// চালান: node app928.js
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
 await p.evaluate(()=>{document.documentElement.classList.add("dark");go("fin")});await p.waitForTimeout(1200);
 const r=await p.evaluate(()=>{const n=s=>+String(s).replace(/[^0-9]/g,"");const pd=D.fines.filter(x=>x[2]=="paid").reduce((a,x)=>a+x[1],0),du=D.fines.filter(x=>x[2]!="paid").reduce((a,x)=>a+x[1],0);
  const P=document.getElementById("f_pd"),U=document.getElementById("f_du"),T=document.getElementById("f_tot");
  return {pd,du,P:P&&[P.textContent,n(P.querySelector("b").textContent)],U:U&&[U.textContent,n(U.querySelector("b").textContent)],T:T&&[T.textContent,n(T.querySelector("b").textContent)]}});
 ok(r.T&&/মোট জরিমানা/.test(r.T[0])&&r.T[1]==r.pd+r.du,"মোট জরিমানা = পরিশোধিত + বাকি ("+(r.T&&r.T[1])+")");
 ok(r.P&&/পরিশোধিত জরিমানা/.test(r.P[0])&&r.P[1]==r.pd&&r.pd>0,"পরিশোধিত জরিমানা "+r.pd);
 ok(r.U&&/বাকি জরিমানা/.test(r.U[0])&&r.U[1]==r.du&&r.du>0,"বাকি জরিমানা "+r.du);
 await p.evaluate(()=>document.getElementById("f_du").scrollIntoView({block:"center"}));await p.waitForTimeout(400);
 await p.screenshot({path:process.env.SHOT||"fine-total.png"});
 await p.evaluate(()=>go("led"));await p.waitForTimeout(1500);
 const L=async big=>p.evaluate(big=>{let st=document.getElementById("zzf");if(!st){st=document.createElement("style");st.id="zzf";document.head.appendChild(st)}
   st.textContent=big?".bkt2 small{font-size:17px!important}.bkt2 strong{font-size:26px!important}.bkt2 b{font-size:20px!important}":"";
   const t=document.querySelector(".bkt2"),sm=t.querySelector("small"),sp=[...sm.querySelectorAll("span")],st2=t.querySelector("strong").getBoundingClientRect(),m=t.querySelector(".bkm").getBoundingClientRect();
   return {txt:sm.textContent,n:sp.length,lines:new Set(sp.map(x=>Math.round(x.getBoundingClientRect().top))).size,over:Math.max(...sp.map(x=>x.getBoundingClientRect().right))>st2.left-2||m.right>st2.left}},big);
 const a=await L(false);ok(a.txt=="সব আয় যোগ করে, খরচ বাদ দিয়ে"&&a.n==2&&a.lines==1&&!a.over,"মোট ফান্ডের লেখা জায়গা থাকলে এক লাইনে "+JSON.stringify(a));
 await p.locator(".bkt2").screenshot({path:(process.env.SHOTD||".")+"/tot-1.png"});
 const c=await L(true);ok(c.n==2&&c.lines==2&&!c.over,"বড় ফন্টে কমার পরে সুন্দরভাবে ২ লাইনে, টাকার অঙ্কে লাগে না "+JSON.stringify(c));
 await p.locator(".bkt2").screenshot({path:(process.env.SHOTD||".")+"/tot-2.png"});
 ok(errs.length===0,"JS ত্রুটি নেই "+JSON.stringify(errs));await b.close();
})();
