// v308: বকেয়া একসাথে — সদস্যের ফর্মে ভাগের তালিকা ও লক করা মোট টাকা, সার্ভারে যাওয়া অনুরোধ, ক্যাশিয়ারের ক্যাশ জমা, তালিকায় দল একটি কার্ড (নকল ডেটা; নকল ডেটায় আগের মাসের বিশেষ চাঁদা নেই বলে সেগুলোও বকেয়া আসে — প্রত্যাশিত মোট অ্যাপের নিজের হিসাব pkC থেকে মেলানো হয়)
// চালান: node dues.js   (তারিখ ধরা হয় ৩ ডিসেম্বর ২০২৬; ছবি: dues-*.png)
const path=require('path');const {chromium,devices}=require('playwright');const mock=require('./mockdata.js');
const APP=process.env.APP||'file://'+path.resolve(__dirname,'../../index.html');
function data(role){const o=JSON.parse(JSON.stringify(mock(role)));const D=o.data;
 D.Contributions.find(r=>r[0]=="জামাল মিয়া")[12]=1000;   // জামাল: নভেম্বর পর্যন্ত সব দেওয়া (বিশেষ চাঁদাসহ) — বকেয়া নেই
 D.Special=[["SJ1","05-03-2026","জামাল মিয়া",1000,"মার্চ","","","",""],["SJ2","05-06-2026","জামাল মিয়া",4000,"জুন","","","",""],["SJ3","05-09-2026","জামাল মিয়া",1000,"সেপ্টে","","","",""]];
 D.Fines=D.Fines.concat([["সাকিব আহমেদ",200,"due","অক্টো","","",""],["সাকিব আহমেদ",300,"due","নভে","","",""],["তানভীর ইসলাম",200,"due","নভে","","",""]]);
 // তানভীরের বকেয়া একসাথে — যাচাইয়ের অপেক্ষায় (ঘর P = দলের আইডি)
 D.Payments=D.Payments.concat([["PG1","06-12-2026 10:00","তানভীর ইসলাম","5678",1000,"06-12-2026","চাঁদা","নভে","বিকাশ","পেন্ডিং","","","","","180","PG1"],["PG2","06-12-2026 10:00","তানভীর ইসলাম","5678",5000,"06-12-2026","চাঁদা","ডিসে","বিকাশ","পেন্ডিং","","","","","180","PG1"],["PG3","06-12-2026 10:00","তানভীর ইসলাম","5678",200,"06-12-2026","জরিমানা","নভে","বিকাশ","পেন্ডিং","","","","","180","PG1"]]);
 return o}
async function open(role){const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});const sent=[];
 await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file://'))return r.continue();
  if(u.includes('script.google.com')){let q={};try{q=JSON.parse(r.request().postData()||'{}')}catch(e){}sent.push(q);
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(['login','data','login2'].includes(q.action)?data(role):{ok:true})})}
  if(/fonts\.(googleapis|gstatic)\.com/.test(u))return r.continue();return r.abort()});
 const p=await ctx.newPage();await p.clock.setFixedTime(new Date(Date.UTC(2026,11,3,6,0)));const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
 await p.goto(APP);await p.waitForTimeout(1500);await p.fill('#lu','demo');await p.fill('#lp','demo');await p.click('#lb');await p.waitForTimeout(2500);
 await p.evaluate(()=>{const o=document.getElementById("tov");if(o)o.remove()});
 return {b,p,errs,sent}}
const en=x=>String(x||"").replace(/[০-৯]/g,d=>"০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/,/g,"");
const ok=(c,m)=>{if(!c){console.log("✗ "+m);process.exitCode=1}else console.log("✓ "+m)};
const yes=async p=>{await p.waitForSelector('#uqy',{timeout:3000});const m=await p.$eval('.uqm',e=>e.textContent).catch(()=>"");await p.click('#uqy');await p.waitForTimeout(300);return m};
const send=async(p,id)=>{await p.evaluate(i=>document.getElementById(i).click(),id);const m=await yes(p);if(await p.$('#uqy'))await yes(p);await p.waitForTimeout(700);return m};
(async()=>{
 let {b,p,errs,sent}=await open('member');let box,tot;
 await p.evaluate(()=>{PTN="f";go("pay")});await p.waitForTimeout(900);
 box=await p.evaluate(()=>({pk:pkC(USER.name),rows:[...document.querySelectorAll('#p_mw .pkr')].map(e=>e.innerText.replace(/\s+/g," ")),grid:!!document.getElementById('p_mg'),amt:document.getElementById('p_av').textContent,hint:document.getElementById('p_ah').textContent}));
 tot=box.pk.reduce((a,x)=>a+x.amt,0);ok(!box.grid&&box.rows.length==new Set(box.pk.map(x=>x.mon)).size+1&&box.pk.filter(x=>x.type=="জরিমানা").length==2&&box.pk.some(x=>x.mon=="নভে"&&x.type=="চাঁদা")&&box.pk.some(x=>x.mon=="ডিসে"&&x.type=="চাঁদা"),"বকেয়া থাকায় মাসের ছক নেই, ভাগের তালিকা: "+box.rows.join(" | "));
 ok(en(box.amt).includes(String(tot)),"মোট টাকা লক = সব ভাগের যোগফল "+tot+": "+box.amt+" ("+box.hint+")");
 await p.evaluate(()=>document.getElementById('p_mw').scrollIntoView({block:"start"}));await p.screenshot({path:'dues-1-member.png'});
 await p.fill('#p_l4','1234');const q1=await send(p,'p_send');ok(/সব বকেয়া/.test(q1)&&en(q1).includes(en(tot.toLocaleString("en-IN")))||en(q1).includes(String(tot)),"নিশ্চিতকরণে ভাগগুলো: "+q1.replace(/\n/g," / ").slice(0,200));
 const pa=sent.find(x=>x.action=="pay_add");ok(pa&&pa.type=="all"&&pa.amount==tot,"সার্ভারে যায়: "+JSON.stringify(pa&&{type:pa.type,amount:pa.amount,last4:pa.last4}));
 ok(!errs.length,"সদস্যের পেজে JS ত্রুটি নেই "+JSON.stringify(errs));await b.close();
 // ---- ক্যাশিয়ার ----
 ({b,p,errs,sent}=await open('cashier'));
 await p.evaluate(()=>go("cash"));await p.waitForTimeout(1000);
 const cards=await p.evaluate(()=>[...document.querySelectorAll('.py.p2')].map(e=>e.innerText.replace(/\s+/g," ")).filter(t=>t.includes("তানভীর")));
 ok(cards.length==1&&en(cards[0]).includes("6200"),"তানভীরের বকেয়া একসাথে একটি কার্ডে, ৬২০০ ৳: "+(cards[0]||"").slice(0,170));
 await p.evaluate(()=>{const c=[...document.querySelectorAll('.py.p2')].find(e=>e.innerText.includes("তানভীর"));c.scrollIntoView({block:"center"})});await p.waitForTimeout(300);await p.screenshot({path:'dues-2-card.png'});
 await p.evaluate(()=>{const c=[...document.querySelectorAll('.py.p2')].find(e=>e.innerText.includes("তানভীর"));c.querySelector('.seg button').click()});const q2=await yes(p);if(await p.$('#uqy'))await yes(p);await p.waitForTimeout(500);
 const ps=sent.find(x=>x.action=="pay_set");ok(ps&&ps.id=="PG1"&&en(q2).includes("6200"),"একটি pay_set দলের আইডি দিয়ে, প্রশ্নে মোট ৬২০০ ৳");
 await p.evaluate(()=>{CTAB="cin";render(1)});await p.waitForTimeout(700);
 const pick=async n=>{await p.evaluate(n=>{const s=document.getElementById("k_who");s.value=n;s.dispatchEvent(new Event("change"))},n);await p.waitForTimeout(300);
  return p.evaluate(()=>({grid:!!document.getElementById('k_mn'),rows:document.querySelectorAll('#k_mw .pkr').length,amt:document.getElementById('k_av').textContent}))};
 let k=await pick("জামাল মিয়া");ok(k.grid&&!k.rows,"বকেয়া নেই এমন সদস্য (জামাল): অ্যাপ নিজে মাস বসায় ("+k.amt+")");
 k=await pick("সাকিব আহমেদ");ok(!k.grid&&k.rows==box.rows.length&&en(k.amt).includes(String(tot)),"বকেয়া থাকা সদস্য (সাকিব): ভাগের তালিকা, মোট "+k.amt);
 await p.evaluate(()=>document.getElementById('k_mw').scrollIntoView({block:"start"}));await p.screenshot({path:'dues-3-cash.png'});
 await send(p,'k_send');const pc=sent.find(x=>x.action=="pay_cash");ok(pc&&pc.type=="all"&&pc.amount==tot&&pc.member=="সাকিব আহমেদ","ক্যাশ জমা সার্ভারে: "+JSON.stringify(pc&&{type:pc.type,amount:pc.amount,member:pc.member}));
 k=await pick("জামাল মিয়া");ok(k.grid,"আবার জামাল: মাসের ঘর ফিরে আসে");
 ok(!errs.length,"ক্যাশিয়ারের পেজে JS ত্রুটি নেই "+JSON.stringify(errs));await b.close();
})();
