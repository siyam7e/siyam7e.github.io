// v331/v332: নোটিফিকেশন সম্পাদনা এক জানালায় (বার্তা ৫০০ অক্ষর) — শিরোনাম + বহু-লাইনের বার্তা, অক্ষর গণনা, ফাঁকা হলে আটকায়
// চালান: node app931.js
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
 const {b,p,errs}=await open();const sent=[];
 await p.evaluate(()=>{const o=document.getElementById("tov");if(o)o.remove();document.documentElement.classList.add("dark");
  D.nfs=[["N1abc","09-12-2026 21:45","🔔 জিসান খাঁনের সঞ্চয় ফেরত","জিসান খাঁনকে তাঁর সঞ্চয় ২৬,০০০ ৳ ফেরত দেওয়া হয়েছে।\n\n• এখনকার মোট ফান্ড: ৭,৬০,৭৭৫ ৳",10]];
  window.__sent=[];const a0=act;window.act=(ac,q,m)=>{window.__sent.push(Object.assign({action:ac},q));return Promise.resolve(true)};nfEdit("N1abc")});
 await p.waitForTimeout(500);
 const d=await p.evaluate(()=>{const u=document.getElementById("uq");return {n:u?u.querySelectorAll("#uqf0,#uqf1").length:0,ta:!!u.querySelector("textarea#uqf1"),t:u.querySelector("#uqf0").value,b:u.querySelector("#uqf1").value,c0:u.querySelector("#uqc0").textContent,c1:u.querySelector("#uqc1").textContent,
   sel:document.activeElement.id+":"+document.activeElement.selectionStart+"-"+document.activeElement.selectionEnd,hd:u.querySelector(".vpt").textContent,y:u.querySelector("#uqy").textContent}});
 ok(d.n==2&&d.ta,"এক জানালায় শিরোনাম ও বার্তা (বার্তা বহু-লাইনের ঘর)");
 ok(d.t=="জিসান খাঁনের সঞ্চয় ফেরত"&&/\n\n• এখনকার/.test(d.b),"আগের লেখা ভরা থাকে, 🔔 ছাড়া, লাইন ভাঙা ঠিক থাকে");
 ok(/\/৮০$/.test(d.c0)&&/\/৫০০$/.test(d.c1),"অক্ষর গণনা দেখায় ("+d.c0+", "+d.c1+")");
 ok(/^uqf0:(\d+)-\1$/.test(d.sel),"পুরো লেখা নির্বাচিত হয় না, কার্সর শেষে ("+d.sel+")");
 ok(/নোটিফিকেশন সম্পাদনা/.test(d.hd)&&/সংরক্ষণ/.test(d.y),"শিরোনাম 'নোটিফিকেশন সম্পাদনা', বোতাম 'সংরক্ষণ করুন'");
 await p.screenshot({path:(process.env.SHOTD||".")+"/nf-edit.png"});
 // Enter শিরোনামে → বার্তার ঘরে যায়
 await p.press("#uqf0","Enter");ok(await p.evaluate(()=>document.activeElement.id=="uqf1"&&!!document.getElementById("uq")),"শিরোনামে Enter চাপলে বার্তার ঘরে যায়, জমা হয় না");
 // ফাঁকা শিরোনাম → জমা হয় না
 await p.fill("#uqf0","");await p.click("#uqy");await p.waitForTimeout(200);
 ok(await p.evaluate(()=>!!document.getElementById("uq")&&document.getElementById("uqf0").classList.contains("uqe")&&__sent.length==0),"শিরোনাম ফাঁকা থাকলে জমা হয় না, ঘরটি লাল হয়");
 await p.fill("#uqf0","জিসান খাঁনের সঞ্চয় ফেরত (সংশোধিত)");await p.click("#uqy");await p.waitForTimeout(400);
 const s=await p.evaluate(()=>__sent[0]);
 ok(s&&s.action=="nf_edit"&&s.id=="N1abc"&&s.title=="জিসান খাঁনের সঞ্চয় ফেরত (সংশোধিত)"&&/২৬,০০০/.test(s.body),"সংরক্ষণে একবারেই শিরোনাম ও বার্তা সার্ভারে যায়");
 // কিছু না বদলালে
 await p.evaluate(()=>{__sent=[];nfEdit("N1abc")});await p.waitForTimeout(400);await p.click("#uqy");await p.waitForTimeout(300);
 ok(await p.evaluate(()=>__sent.length==0),"কিছু না বদলালে সার্ভারে পাঠায় না");
 // বাতিল
 await p.evaluate(()=>{nfEdit("N1abc")});await p.waitForTimeout(400);await p.click("#uqn");await p.waitForTimeout(300);
 ok(await p.evaluate(()=>!document.getElementById("uq")&&__sent.length==0),"বাতিল চাপলে কিছু বদলায় না");
 // পুরনো এক-ঘরের জানালা আগের মতো
 const r=await p.evaluate(async()=>{const pr=askTxt("পরীক্ষা","ক");await new Promise(r=>setTimeout(r,150));const i=document.getElementById("uqi");const ok=!!i&&!document.getElementById("uqf0");document.getElementById("uqy").click();return [ok,await pr]});
 ok(r[0]&&r[1]=="ক","অন্য জায়গার এক-ঘরের জানালা আগের মতো কাজ করে");
 await p.evaluate(()=>{nfEdit("N1abc")});await p.waitForTimeout(400);
 const mx=await p.evaluate(()=>{const e=document.getElementById("uqf1");return e.maxLength});await p.click("#uqn");
 ok(mx===500,"সম্পাদনায় বার্তার সীমা ৫০০ অক্ষর (v332)");
 ok(errs.length===0,"JS ত্রুটি নেই "+JSON.stringify(errs));await b.close();
})();
