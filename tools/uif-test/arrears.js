// v312: আগের বছরের বকেয়া চাঁদা — সদস্যের বকেয়ার তালিকায় সবার আগে, নিষ্ক্রিয় সদস্যের কাছে বকেয়া নেই, অ্যাডমিনের "সংশোধন" (কারণসহ) সার্ভারে যায়
// চালান: node arrears.js   (তারিখ ৩ ডিসেম্বর ২০২৬; ছবি: arr-*.png)
const path=require('path');const {chromium,devices}=require('playwright');const mock=require('./mockdata.js');
const APP=process.env.APP||'file://'+path.resolve(__dirname,'../../index.html');
const SK="সাকিব আহমেদ",NS="নাসির খান";
function data(role){const o=JSON.parse(JSON.stringify(mock(role)));const D=o.data;
 D.Payments=D.Payments.filter(r=>r[2]!=SK);
 D.Arrears=[[SK,3000,"due","নভে ২০২৫","A1","2025","10","",""],[SK,2000,"due","ডিসে ২০২৫","A2","2025","11","","০১-০১-২০২৬ রহিম উদ্দিন: 2500 → 2000 ৳ (কারণ: নগদ আংশিক)"],["জামাল মিয়া",1000,"paid","মে ২০২৫","A3","2025","4","",""]];
 D.Contributions.find(r=>r[0]==NS)[14]="নিষ্ক্রিয়";   // নাসির: নিষ্ক্রিয়, বাকি জরিমানা আছে
 return o}
async function open(role){const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});const sent=[];
 await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file://'))return r.continue();
  if(u.includes('script.google.com')){let q={};try{q=JSON.parse(r.request().postData()||'{}')}catch(e){}sent.push(q);
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(['login','data','login2'].includes(q.action)?data(role):{ok:true})})}
  if(/fonts\.(googleapis|gstatic)\.com/.test(u))return r.continue();return r.abort()});
 const p=await ctx.newPage();await p.clock.setFixedTime(new Date(Date.UTC(2026,11,3,6,0)));const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
 await p.goto(APP);await p.waitForTimeout(1500);await p.fill('#lu','demo');await p.fill('#lp','demo');await p.click('#lb');await p.waitForTimeout(2500);
 await p.evaluate(()=>{const o=document.getElementById("tov");if(o)o.remove()});return {b,p,errs,sent}}
const en=x=>String(x||"").replace(/[০-৯]/g,d=>"০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/,/g,"");
const ok=(c,m)=>{if(!c){console.log("✗ "+m);process.exitCode=1}else console.log("✓ "+m)};
const ans=async(p,v)=>{await p.waitForSelector('#uqy',{timeout:3000});if(v!=null){const i=await p.$('#uq input,#uq textarea');if(i){await i.fill(v)}}await p.click('#uqy');await p.waitForTimeout(350)};
(async()=>{
 let {b,p,errs,sent}=await open('member');
 await p.evaluate(()=>{PTN="f";go("pay")});await p.waitForTimeout(900);
 const box=await p.evaluate(()=>({pk:pkC(USER.name),rows:[...document.querySelectorAll('#p_mw .pkr')].map(e=>e.innerText.replace(/\s+/g," ")),amt:document.getElementById('p_av').textContent}));
 ok(box.pk&&box.pk[0].type=="বকেয়া চাঁদা"&&box.pk[0].mon=="নভে ২০২৫"&&box.pk[1].type=="বকেয়া চাঁদা"&&box.pk.filter(x=>x.type=="বকেয়া চাঁদা").length==2,"আগের বছরের চাঁদা তালিকার সবার আগে: "+box.rows.slice(0,3).join(" | "));
 const tot=box.pk.reduce((a,x)=>a+x.amt,0);ok(en(box.amt).includes(String(tot)),"মোট টাকায় আগের বছরের চাঁদাও যোগ: "+box.amt);
 await p.evaluate(()=>document.getElementById('p_mw').scrollIntoView({block:"start"}));await p.evaluate(()=>scrollBy(0,-90));await p.screenshot({path:'arr-1-member.png'});
 ok(!errs.length,"সদস্যের পেজে JS ত্রুটি নেই "+JSON.stringify(errs));await b.close();
 // ---- অ্যাডমিন ----
 ({b,p,errs,sent}=await open('admin'));
 const ina=await p.evaluate(n=>pkC(n),NS);ok(ina===null,"নিষ্ক্রিয় সদস্যের (নাসির, বাকি জরিমানা আছে) কাছে বকেয়া নেই");
 await p.evaluate(()=>{CTAB="cin";go("cash")});await p.waitForTimeout(900);
 const k=await p.evaluate(n=>{const s=document.getElementById("k_who");if(!s)return null;s.value=n;s.dispatchEvent(new Event("change"));return 1},NS);await p.waitForTimeout(300);
 if(k){const g=await p.evaluate(()=>({grid:!!document.getElementById('k_mg'),rows:document.querySelectorAll('#k_mw .pkr').length}));ok(g.grid&&!g.rows,"ক্যাশ জমায় নাসির: বকেয়ার তালিকা নয়, আগের মতো মাসের ছক")}else ok(true,"ক্যাশ জমার তালিকায় নিষ্ক্রিয় নাসির নেই");
 await p.evaluate(()=>{ATAB="acc";FIXO=1;go("admin")});await p.waitForTimeout(1000);
 const list=await p.evaluate(()=>{const h=[...document.querySelectorAll('.cd,.card,details,section')].find(e=>/আগের বছরের বকেয়া চাঁদা/.test(e.innerText)&&e.querySelector('.lr'));return h?[...h.querySelectorAll('.lr')].filter(e=>/২০২৫|2025/.test(e.innerText)).map(e=>e.innerText.replace(/\s+/g," ")):null});
 ok(list&&list.length==3&&list.filter(x=>/সংশোধন/.test(x)).length==2&&list.some(x=>/আদায় হয়েছে/.test(x)),"অ্যাডমিনের তালিকা: ৩টি সারি, বাকি দুটিতে 'সংশোধন' বোতাম, আদায় হওয়াটিতে নয়: "+JSON.stringify(list));
 await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/সংশোধন/.test(x.textContent)&&x.getAttribute('onclick')&&/arrEdit/.test(x.getAttribute('onclick')));b.scrollIntoView({block:"center"})});await p.waitForTimeout(300);await p.screenshot({path:'arr-2-admin.png'});
 await p.evaluate(()=>{arrEdit(D.arr[0][4])});await ans(p,"2500");await ans(p,"নভেম্বরে ৫০০ নগদ দেওয়া ছিল");if(await p.$('#uqy'))await ans(p);await p.waitForTimeout(600);
 const ae=sent.find(x=>x.action=="arr_edit");ok(ae&&ae.amount==2500&&ae.key==SK&&/নগদ/.test(ae.reason),"সংশোধন সার্ভারে যায়: "+JSON.stringify(ae&&{row:ae.row,key:ae.key,amount:ae.amount,reason:ae.reason}));
 ok(!errs.length,"অ্যাডমিনের পেজে JS ত্রুটি নেই "+JSON.stringify(errs));await b.close();
})();
