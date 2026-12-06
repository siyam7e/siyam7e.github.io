// v307: একসাথে কয়েক মাসের জরিমানা — সদস্যের ফর্ম, পাঠানো অনুরোধ, আর তালিকায় দল একটি কার্ড (নকল ডেটা)
// চালান: node multifine.js   (ছবি: mf-*.png)
const path=require('path');const {chromium,devices}=require('playwright');const mock=require('./mockdata.js');
const APP=process.env.APP||'file://'+path.resolve(__dirname,'../../index.html');
function data(role){const o=JSON.parse(JSON.stringify(mock(role)));const D=o.data;
 D.Fines=D.Fines.concat([["সাকিব আহমেদ",200,"due","সেপ্টে","","",""],["সাকিব আহমেদ",300,"due","অক্টো","","",""],["সাকিব আহমেদ",250,"due","নভে","","",""],["তানভীর ইসলাম",200,"due","অক্টো","","",""],["তানভীর ইসলাম",200,"due","নভে","","",""]]);
 // তানভীরের দুই মাসের জরিমানা একসাথে — যাচাইয়ের অপেক্ষায় (ঘর P = দলের আইডি)
 D.Payments=D.Payments.concat([["PG1","06-12-2026 10:00","তানভীর ইসলাম","5678",200,"06-12-2026","জরিমানা","অক্টো","বিকাশ","পেন্ডিং","","","","","180","PG1"],["PG2","06-12-2026 10:00","তানভীর ইসলাম","5678",200,"06-12-2026","জরিমানা","নভে","বিকাশ","পেন্ডিং","","","","","180","PG1"]]);
 return o}
async function open(role){const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});const sent=[];
 await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file://'))return r.continue();
  if(u.includes('script.google.com')){let q={};try{q=JSON.parse(r.request().postData()||'{}')}catch(e){}sent.push(q);
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(['login','data','login2'].includes(q.action)?data(role):{ok:true})})}
  if(/fonts\.(googleapis|gstatic)\.com/.test(u))return r.continue();return r.abort()});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
 await p.goto(APP);await p.waitForTimeout(1500);await p.fill('#lu','demo');await p.fill('#lp','demo');await p.click('#lb');await p.waitForTimeout(2500);
 return {b,p,errs,sent}}
const en=x=>String(x||"").replace(/[০-৯]/g,d=>"০১২৩৪৫৬৭৮৯".indexOf(d));
const ok=(c,m)=>{if(!c){console.log("✗ "+m);process.exitCode=1}else console.log("✓ "+m)};
const yes=async p=>{await p.waitForSelector('#uqy',{timeout:3000});const m=await p.$eval('.uqm',e=>e.textContent).catch(()=>"");await p.click('#uqy');await p.waitForTimeout(300);return m};
(async()=>{
 // ---- সদস্য ----
 let {b,p,errs,sent}=await open('member');
 await p.evaluate(()=>go("me"));await p.waitForTimeout(500);await p.evaluate(()=>{MET=1;render(1)});await p.waitForTimeout(900);
 const btn=await p.$('.mfpa');ok(!!btn,"জরিমানা পাতায় \"সব জরিমানা একসাথে দিন\" বোতাম");
 if(btn){const bt=await btn.textContent();ok(/৭৫০|750/.test(bt),"বোতামে মোট ৭৫০ ৳: "+bt.trim());await p.evaluate(()=>{const o=document.getElementById("tov");if(o)o.remove()});await btn.scrollIntoViewIfNeeded();await p.screenshot({path:'mf-1-fines.png'});await btn.evaluate(e=>e.click());await p.waitForTimeout(900)}
 const st=async()=>p.evaluate(()=>({on:[...document.querySelectorAll('#p_mg .mgc.mgf.on')].map(e=>e.textContent.trim()),amt:document.getElementById('p_av').textContent,hint:document.getElementById('p_ah').textContent}));
 let s=await st();ok(s.on.length==3&&en(s.amt).includes("750"),"ফর্মে তিনটি জরিমানা বাছাই, টাকা ৭৫০ ("+s.amt+" · "+s.hint+")");await p.screenshot({path:'mf-2-form3.png'});
 // অক্টোবর বাদ
 await p.evaluate(()=>{const g=[...document.querySelectorAll('#p_mg .mgc.mgf')];g[1].click()});await p.waitForTimeout(300);s=await st();ok(s.on.length==2&&en(s.amt).includes("450"),"একটি বাদ দিলে দুটি, টাকা ৪৫০ ("+s.amt+")");
 // শেষটা বাদ দেওয়া যায় না (অন্তত একটি)
 await p.evaluate(()=>{const g=[...document.querySelectorAll('#p_mg .mgc.mgf')];g[0].click();g[2].click()});await p.waitForTimeout(300);s=await st();ok(s.on.length==1,"সব বাদ দিলেও অন্তত একটি থাকে ("+s.on.join(",")+" · "+s.amt+")");
 // মাসে চাপলে জরিমানার বাছাই চলে যায়, আবার জরিমানায় চাপলে একটি
 await p.evaluate(()=>{const g=[...document.querySelectorAll('#p_mg .mgc:not(.mgf):not([disabled])')];if(g[0])g[0].click()});await p.waitForTimeout(300);s=await st();ok(s.on.length==0,"মাস বাছাই করলে জরিমানা আর বাছাই নয়");
 await p.evaluate(()=>{const g=[...document.querySelectorAll('#p_mg .mgc.mgf')];g[0].click()});await p.waitForTimeout(300);s=await st();ok(s.on.length==1&&en(s.amt).includes("200"),"জরিমানায় চাপলে একটি ("+s.amt+" · "+s.hint+")");
 await p.evaluate(()=>{const g=[...document.querySelectorAll('#p_mg .mgc.mgf')];g[1].click();g[2].click()});await p.waitForTimeout(300);s=await st();ok(s.on.length==3,"আবার তিনটি");
 await p.fill('#p_l4','1234');await p.click('#p_send');const q1=await yes(p);ok(/অক্টো|অক্টোবর/.test(q1)&&en(q1).includes("750"),"নিশ্চিতকরণে মাসগুলো ও মোট টাকা");
 await p.waitForTimeout(300);if(await p.$('#uqy'))await yes(p);await p.waitForTimeout(800);
 const pa=sent.find(x=>x.action=="pay_add");ok(pa&&pa.amount==750&&JSON.stringify(pa.fineMonths)==JSON.stringify(["সেপ্টে","অক্টো","নভে"])&&pa.type=="fine","সার্ভারে যায়: "+JSON.stringify(pa&&{type:pa.type,fineMonth:pa.fineMonth,fineMonths:pa.fineMonths,amount:pa.amount}));
 // সাধারণ এক মাসের জরিমানা আগের মতো (fineMonths যায় না)
 await p.evaluate(()=>{PAYF="f:অক্টো";PTN="f";go("pay")});await p.waitForTimeout(900);s=await st();ok(s.on.length==1&&en(s.amt).includes("300"),"এক জরিমানা থেকে খুললে একটিই ("+s.amt+" · "+s.hint+")");await p.screenshot({path:'mf-3-form1.png'});
 await p.fill('#p_l4','1234');await p.click('#p_send');await yes(p);await p.waitForTimeout(300);if(await p.$('#uqy'))await yes(p);await p.waitForTimeout(800);
 const pa2=sent.filter(x=>x.action=="pay_add")[1];ok(pa2&&!pa2.fineMonths&&pa2.amount==300&&pa2.fineMonth=="অক্টো","এক মাসের অনুরোধ আগের মতো: "+JSON.stringify(pa2&&{fineMonth:pa2.fineMonth,fineMonths:pa2.fineMonths,amount:pa2.amount}));
 ok(!errs.length,"পেজে কোনো JS ত্রুটি নেই "+JSON.stringify(errs));await b.close();
 // ---- ক্যাশিয়ার ----
 ({b,p,errs,sent}=await open('cashier'));
 await p.evaluate(()=>go("cash"));await p.waitForTimeout(1000);
 const cards=await p.evaluate(()=>[...document.querySelectorAll('.py.p2')].map(e=>e.innerText.replace(/\s+/g," ")).filter(t=>t.includes("তানভীর")));
 ok(cards.length==1&&/অক্টো.*নভে|অক্টোবর.*নভেম্বর/.test(cards[0])&&en(cards[0]).includes("400"),"ক্যাশিয়ারের তালিকায় তানভীরের দুই জরিমানা একটি কার্ডে, ৪০০ ৳: "+(cards[0]||"").slice(0,160));
 const pn=await p.evaluate(()=>pendN());ok(pn==2,"পেন্ডিং গণনা: দল একটি + অন্যটি = "+pn);
 await p.evaluate(()=>{const c=[...document.querySelectorAll('.py.p2')].find(e=>e.innerText.includes("তানভীর"));c.scrollIntoView({block:"center"})});await p.waitForTimeout(300);await p.screenshot({path:'mf-4-cashier.png'});
 await p.evaluate(()=>{const c=[...document.querySelectorAll('.py.p2')].find(e=>e.innerText.includes("তানভীর"));c.querySelector('.seg button').click()});const q2=await yes(p);ok(en(q2).includes("400"),"যাচাইয়ের প্রশ্নে মোট ৪০০ ৳");await p.waitForTimeout(300);if(await p.$('#uqy'))await yes(p);await p.waitForTimeout(600);
 const ps=sent.find(x=>x.action=="pay_set");ok(ps&&ps.id=="PG1"&&ps.status=="a","একটি pay_set যায় দলের আইডি দিয়ে: "+JSON.stringify(ps&&{id:ps.id,status:ps.status}));
 // ক্যাশ জমা: দুই জরিমানা একসাথে
 await p.evaluate(()=>{CTAB="cin";render(1)});await p.waitForTimeout(700);
 await p.evaluate(()=>{const s=document.getElementById("k_who");s.value="সাকিব আহমেদ";s.dispatchEvent(new Event("change"))});await p.waitForTimeout(300);
 await p.evaluate(()=>{const g=[...document.querySelectorAll('#k_mg .mgc.mgf')];g[0].click();g[1].click()});await p.waitForTimeout(300);
 const ks=await p.evaluate(()=>({on:document.querySelectorAll('#k_mg .mgc.mgf.on').length,amt:document.getElementById('k_av').textContent}));ok(ks.on==2&&en(ks.amt).includes("500"),"ক্যাশ জমায় দুটি জরিমানা, ৫০০ ৳ ("+ks.amt+")");
 await p.evaluate(()=>document.getElementById('k_send').scrollIntoView({block:"center"}));await p.screenshot({path:'mf-5-cash.png'});
 await p.evaluate(()=>document.getElementById('k_send').click());await yes(p);await p.waitForTimeout(300);if(await p.$('#uqy'))await yes(p);await p.waitForTimeout(600);
 const pc=sent.find(x=>x.action=="pay_cash");ok(pc&&pc.amount==500&&JSON.stringify(pc.fineMonths)==JSON.stringify(["সেপ্টে","অক্টো"]),"ক্যাশ জমা সার্ভারে: "+JSON.stringify(pc&&{fineMonths:pc.fineMonths,amount:pc.amount,member:pc.member}));
 ok(!errs.length,"ক্যাশিয়ারের পেজে কোনো JS ত্রুটি নেই "+JSON.stringify(errs));await b.close();
})();
