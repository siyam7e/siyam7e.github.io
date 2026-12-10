// v320 (সার্ভার 9.16): "ফাউন্ডেশনে আমার অংশ" ফেরতের নিয়মে — জমার অনুপাতে অংশ, মোট জমা, নিট লাভে অংশ, মোট হিসাব
// চালান: node app916.js
const path=require('path');const {chromium,devices}=require('playwright');const mock=require('./mockdata.js');
const APP=process.env.APP||'file://'+path.resolve(__dirname,'../../index.html');
async function open(when,f){const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});
 await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file://'))return r.continue();
  if(u.includes('script.google.com')){let q={};try{q=JSON.parse(r.request().postData()||'{}')}catch(e){}
   const o=JSON.parse(JSON.stringify(mock('admin')));if(f)f(o.data);
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(['login','data','login2'].includes(q.action)?o:{ok:true})})}
  if(/fonts\.(googleapis|gstatic)\.com/.test(u))return r.continue();return r.abort()});
 const p=await ctx.newPage();await p.clock.setFixedTime(when);const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
 await p.goto(APP);await p.waitForTimeout(1500);await p.fill('#lu','demo');await p.fill('#lp','demo');await p.click('#lb');await p.waitForTimeout(2500);
 await p.evaluate(()=>{const o=document.getElementById("tov");if(o)o.remove()});return {b,p,errs}}
const ok=(c,m)=>{if(!c){console.log("✗ "+m);process.exitCode=1}else console.log("✓ "+m)};
const OWN=D=>{const n=D.Contributions.filter(r=>!r[14]).map(r=>r[0]);const dep={};n.forEach((x,i)=>dep[x]=40000+i*1000);dep[n[0]]=60000;
 D.Own={dep,tot:Object.values(dep).reduce((a,x)=>a+x,0),np:12000,from:Date.UTC(2027,0,31,18)}};
(async()=>{
 {const {b,p,errs}=await open(new Date(Date.UTC(2026,11,9,6)),OWN);
  const o=await p.evaluate(()=>{const n=D.members.find(x=>!x[3])[0];return {o:own(n),O:D.own,n,card:ownCard(n)}});
  ok(o.o&&o.o.dep===60000,"মোট জমা সার্ভারের হিসাব থেকে: "+o.o.dep);
  ok(Math.abs(o.o.pc-60000/o.O.tot*100)<0.01,"অংশ = নিজের জমা ÷ সক্রিয় সবার মোট জমা ("+o.o.pc+"%)");
  ok(o.o.pf===Math.round(12000*60000/o.O.tot),"নিট লাভে অংশ জমার অনুপাতে: "+o.o.pf);
  ok(!o.o.on&&o.o.sum===60000,"২০২৭-এর ফেব্রুয়ারির আগে মোট হিসাবে লাভ যোগ হয় না");
  ok(/লাভের অংশ মোট হিসাবে যোগ হবে ০১-০২-২০২৭ থেকে/.test(o.card)&&/আমার মোট জমা/.test(o.card)&&/মোট হিসাব \(জমা \+ লাভ\)/.test(o.card),"কার্ডে নতুন চারটি ঘর ও নোট");
  ok(!/ফেরত পাবেন|চলে গেলে/.test(o.card),"\"চলে গেলে ফেরত পাবেন\" লেখা নেই");
  ok(errs.length===0,"JS ত্রুটি নেই "+JSON.stringify(errs));await b.close()}
 {const {b,p}=await open(new Date(Date.UTC(2027,1,3,6)),OWN);
  const o=await p.evaluate(()=>{const n=D.members.find(x=>!x[3])[0];return own(n)});
  ok(o.on&&o.sum===o.dep+o.pf,"১ ফেব্রুয়ারি ২০২৭-এর পর মোট হিসাব = জমা + লাভ ("+o.sum+")");await b.close()}
 {const {b,p}=await open(new Date(Date.UTC(2026,11,9,6)),OWN);
  ok(await p.evaluate(()=>["owndp","ownsum","ownpf1"].every(k=>X.en[k]&&X.bn[k])||["owndp","ownsum","ownpf1"].every(k=>T.en[k]&&T.bn[k])),"বাংলা ও ইংরেজি দুই লেখাই আছে");await b.close()}
})();
