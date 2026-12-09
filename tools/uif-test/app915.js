// v319 (সার্ভার 9.15): অডিটের দ্বিতীয় দফার অ্যাপের অংশ — ফেরত দিয়ে নিষ্ক্রিয়, নতুন নাম যোগ, ফেরত মোট হিসাবে, বছর বন্ধ আংশিক
// চালান: node app915.js
const path=require('path');const {chromium,devices}=require('playwright');const mock=require('./mockdata.js');
const APP=process.env.APP||'file://'+path.resolve(__dirname,'../../index.html');
function data(role,f){const o=JSON.parse(JSON.stringify(mock(role)));if(f)f(o.data,o);return o}
const PREV={leave_prev:{ok:true,member:"x",dep:25000,pf:0,total:25000,np:3000,tot:90000,pfOn:false,waived:2000,inact:false,avail:{hand:40000,bank:12000}},
 ns_prev:{ok:true,member:"জামাল",isNew:true,shares:1,past:15000,curT:22000,total:37000,year:2026,upto:11},year_close:{ok:true,partial:true,step:2,of:5,year:2026}};
async function open(role,when,f){const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});const sent=[];
 await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file://'))return r.continue();
  if(u.includes('script.google.com')){let q={};try{q=JSON.parse(r.request().postData()||'{}')}catch(e){}sent.push(q);
   const body=['login','data','login2'].includes(q.action)?data(role,f):PREV[q.action]||{ok:true};
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)})}
  if(/fonts\.(googleapis|gstatic)\.com/.test(u))return r.continue();return r.abort()});
 const p=await ctx.newPage();await p.clock.setFixedTime(when);const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
 await p.goto(APP);await p.waitForTimeout(1500);await p.fill('#lu','demo');await p.fill('#lp','demo');await p.click('#lb');await p.waitForTimeout(2500);
 await p.evaluate(()=>{const o=document.getElementById("tov");if(o)o.remove()});return {b,p,errs,sent}}
const ok=(c,m)=>{if(!c){console.log("✗ "+m);process.exitCode=1}else console.log("✓ "+m)};
const yesAll=async p=>{for(let i=0;i<3;i++){await p.waitForTimeout(400);if(await p.$('#uq #uqy'))await p.click('#uq #uqy');else break}};
const W=new Date(Date.UTC(2026,11,9,6,0));
(async()=>{
 {const {b,p,errs,sent}=await open('admin',W,D=>{D.Contributions[3][14]="নিষ্ক্রিয়";
   D.Refunds=[["আইডি","তারিখ","সদস্য","জমা","লাভ","মোট","কোথা থেকে","আয়-ব্যয় আইডি","কে","সময়"],["R-001","01-12-2026",D.Contributions[3][0],"9000","0","9000","hand","L9","x","x"]].slice(1);
   D.Ledger.push(["L9","01-12-2026","out","সদস্যকে ফেরত",9000,"hand","",D.Contributions[3][0],"x","x",""]);
   D.NewShares=[["N-001","05-12-2026",D.Contributions[1][0],"1","15000","22000","37000","hand","x","x"]];});
  // মোট হিসাব: ফেরত খরচে নয়, আলাদা লাইনে; মোট ফান্ড কমে
  const k=await p.evaluate(()=>{const c=calc();return {ref:c.ref,lo:c.lo,lo2:c.lo2,tx:c.tx,ir:c.ir,s:c.s,h:brk(c).includes(t("refo"))}});
  ok(k.ref===9000,"ফেরত আলাদা হিসাব: "+k.ref);
  ok(k.lo2===k.lo-(k.tx-k.s.tax)-(k.ir-k.s.irr)-9000,"অন্যান্য ব্যয়ে ফেরত নেই");
  ok(k.h,"মোট ফান্ডের ভাঙনে \"সদস্যকে ফেরত\" লাইন");
  await p.evaluate(()=>{ATAB="mem";go("admin")});await p.waitForTimeout(800);
  const m=await p.evaluate(()=>{const t2=document.body.innerText;return {ns:!!document.getElementById("ed_ns"),lv:document.querySelectorAll(".lvb").length,done:document.querySelectorAll(".lvd").length,tg:document.querySelectorAll('[onclick^="memActive"]').length,act:D.members.filter(x=>!x[3]).length,old:!!document.getElementById("m_n")}});
  ok(m.ns,"সদস্য পাতায় \"নতুন নাম যোগ\" ফর্ম");
  ok(m.lv===m.act&&m.done===1,"সক্রিয় সবার \"ফেরত দিয়ে নিষ্ক্রিয়\" বোতাম ("+m.lv+"), ফেরত পাওয়া জনের পাশে \"ফেরত দেওয়া হয়েছে\"");
  ok(m.tg===0,"আগের চালু/বন্ধ সুইচ নেই");
  ok(!m.old,"সম্পাদনা ছাড়া পুরোনো \"সদস্য যোগ\" ফর্ম নেই");
  // ফেরত দিয়ে নিষ্ক্রিয়
  const row=await p.evaluate(()=>D.members.find(x=>!x[3])[4]);
  await p.evaluate(r=>{lvGo(r)},row);await p.waitForTimeout(700);
  const q=await p.evaluate(()=>{const e=document.querySelector("#uq .uqm");return {t:e?e.textContent:"",b:[...document.querySelectorAll("#uq [data-k]")].map(x=>x.textContent)}});
  ok(/25,000/.test(q.t)&&/মাফ/.test(q.t)&&/১ ফেব্রুয়ারি ২০২৭/.test(q.t),"ফেরতের হিসাব দেখায় (মোট, মাফ, লাভ কবে থেকে)");
  ok(q.b.length===2&&/40,000/.test(q.b[0])&&/12,000/.test(q.b[1]),"হাত/ব্যাংক বাছাই, কত আছে সহ");
  await p.click('#uq [data-k="1"]');await yesAll(p);await p.waitForTimeout(800);
  const s1=sent.find(x=>x.action=="mem_leave");ok(s1&&s1.src=="bank"&&s1.total==25000&&s1.row==row,"mem_leave পাঠানো হলো (ব্যাংক, ২৫০০০)");
  // নতুন নাম যোগ
  await p.evaluate(()=>{ATAB="mem";go("admin")});await p.waitForTimeout(700);
  await p.fill('#ns_n','জামাল');await p.selectOption('#ns_s','bank');await p.evaluate(()=>{nsGo()});await p.waitForTimeout(700);
  const t3=await p.evaluate(()=>{const e=document.querySelector("#uq .uqm");return e?e.textContent:""});
  ok(/15,000/.test(t3)&&/22,000/.test(t3)&&/37,000/.test(t3)&&/ব্যাংকে/.test(t3),"নতুন নামের হিসাব দেখায় (আগের বছর, চলতি বছর, মোট, কোথায়)");
  await yesAll(p);await p.waitForTimeout(800);
  const s2=sent.find(x=>x.action=="ns_add");ok(s2&&s2.member=="জামাল"&&s2.isNew&&s2.total==37000&&s2.src=="bank","ns_add পাঠানো হলো");
  // সদস্যের পাতায় নতুন নামের আগের বছরের অংশ
  ok(await p.evaluate(()=>(D.ns||[]).length===1),"NewShares পড়া হয়");
  // বছর বন্ধ আংশিক
  await p.evaluate(()=>{act("year_close",{confirmYear:2026},t("ydone"))});await yesAll(p);await p.waitForTimeout(900);
  const ts=await p.evaluate(()=>document.getElementById("toast").textContent);ok(/ধাপ ২\/৫/.test(ts),"আংশিক বন্ধে বার্তা: "+ts.slice(0,50));
  ok(errs.length===0,"JS ত্রুটি নেই "+JSON.stringify(errs));await b.close()}
 {const {b,p}=await open('admin',W);const r=await p.evaluate(()=>["ns_t","lv_btn","lv_q","ns_cf","refo","yc_part","yc_go","medw"].every(k=>X.en[k]&&X.bn[k]));ok(r,"বাংলা ও ইংরেজি দুই লেখাই আছে");await b.close()}
})();
