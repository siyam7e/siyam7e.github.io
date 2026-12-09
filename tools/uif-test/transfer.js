// v316 (সার্ভার 9.12): শেয়ার হস্তান্তরে জরিমানা ও বকেয়া — হস্তান্তরের আগে "কী হবে" (tr_prev) নিশ্চিতকরণে দেখায়,
// গ্রহীতার দায়ের মাসে (Transfers ঘর O) নাম সংখ্যা ও জরিমানার হিসাব সার্ভারের মতো
// চালান: node transfer.js   (তারিখ ৩ ডিসেম্বর ২০২৬; ছবি: tr-*.png)
const path=require('path');const {chromium,devices}=require('playwright');const mock=require('./mockdata.js');
const APP=process.env.APP||'file://'+path.resolve(__dirname,'../../index.html');
const RA="রাশেদ আলী",TA="তানভীর ইসলাম",MR="মাহবুব রহমান";
function data(role){const o=JSON.parse(JSON.stringify(mock(role)));const D=o.data;
 // আগের একটি হস্তান্তর: রাশেদ (২ নাম) → তানভীর ১ নাম, ডিসেম্বর থেকে; অক্টো-নভে রাশেদের বাকি চাঁদা তানভীরের দায়ে (ঘর O = "9,10")
 const ra=D.Contributions.find(r=>r[0]==RA),ta=D.Contributions.find(r=>r[0]==TA);ra[1]=1;ra[2+9]=0;ta[1]=2;
 D.Transfers=[["T-001","01-12-2026","2026","ডিসে",RA,TA,"1","0","বিক্রি","রহিম উদ্দিন","01-12-2026 10:00","","","","9,10","",""]];
 return o}
const PV={ok:true,S:1,k:1,full:false,dep:9000,fOld:400,fNew:0,nF:2,inh:2000,im:[10,11],imAmt:[1000,1000],pre:[11],preAmt:[5000],preT:5000,aMv:3000,nA:1};
async function open(role){const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});const sent=[];
 await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file://'))return r.continue();
  if(u.includes('script.google.com')){let q={};try{q=JSON.parse(r.request().postData()||'{}')}catch(e){}sent.push(q);
   const body=['login','data','login2'].includes(q.action)?data(role):q.action=='tr_prev'?PV:{ok:true};
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)})}
  if(/fonts\.(googleapis|gstatic)\.com/.test(u))return r.continue();return r.abort()});
 const p=await ctx.newPage();await p.clock.setFixedTime(new Date(Date.UTC(2026,11,3,6,0)));const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
 await p.goto(APP);await p.waitForTimeout(1500);await p.fill('#lu','demo');await p.fill('#lp','demo');await p.click('#lb');await p.waitForTimeout(2500);
 await p.evaluate(()=>{const o=document.getElementById("tov");if(o)o.remove()});return {b,p,errs,sent}}
const ok=(c,m)=>{if(!c){console.log("✗ "+m);process.exitCode=1}else console.log("✓ "+m)};
(async()=>{
 const {b,p,errs,sent}=await open('admin');
 // ১. দায়ের মাসে নাম সংখ্যা ও জরিমানা
 const c=await p.evaluate(([ra,ta])=>{const x=D.members.find(q=>q[0]==ta),y=D.members.find(q=>q[0]==ra);
  return {tS:[x[5][8],x[5][9],x[5][10],x[5][11]],rS:[y[5][8],y[5][9],y[5][10],y[5][11]],tF9:fineAmt(x,9),tF10:fineAmt(x,10),rF9:fineAmt(y,9),im:D.tr[0].im}},[RA,TA]);
 ok(JSON.stringify(c.im)=="[9,10]","Transfers ঘর O পড়া হলো: "+JSON.stringify(c.im));
 ok(JSON.stringify(c.tS)=="[1,2,2,2]"&&JSON.stringify(c.rS)=="[2,1,1,1]","দায়ের মাসে (অক্টো-নভে) নাম আগেই তানভীরের: তানভীর "+JSON.stringify(c.tS)+", রাশেদ "+JSON.stringify(c.rS));
 ok(c.tF9===200&&c.tF10===200,"দায়ের মাসে তানভীরের জরিমানার হিসাব শুধু নিজের ১ নামে (২০০, ২ নামের ৪০০ নয়)");
 ok(c.rF9===200,"রাশেদের নিজের বাকি নামে জরিমানা ২০০");
  // 9.13: ঘর Q (দাতার আগে দেওয়া মাস) — "ক" ৩ নাম → "খ" ১ নাম আগস্ট থেকে, আগস্ট-সেপ্টেম্বর "ক" আগেই দিয়েছিলেন
 const q=await p.evaluate(()=>{const y=curY(),sv=D.tr;D.tr=[{id:"T-9",y,mon:"আগ",from:"ক",to:"খ",k:1,st:"",im:[],pre:[7,8]}];
  const r={a:[6,7,8,9].map(i=>shM("ক",2,y,i)),b:[6,7,8,9].map(i=>shM("খ",2,y,i))};D.tr=sv;return r});
 ok(JSON.stringify(q.a)=="[3,3,3,2]"&&JSON.stringify(q.b)=="[1,1,1,2]","9.13: আগে দেওয়া মাসে (আগ-সেপ্টে) নাম দাতার কাছে, অক্টোবর থেকে গ্রহীতার: ক "+JSON.stringify(q.a)+", খ "+JSON.stringify(q.b));
 const q2=await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(RAW));o.Transfers=[["T-9","x","2026","আগ","ক","খ","1","0","x","x","x","","","","","","7,8"]];const sv=D.tr;parseAll(o);const r=D.tr[0].pre;D.tr=sv;return r});
 ok(JSON.stringify(q2)=="[7,8]","9.13: Transfers ঘর Q পড়া হলো: "+JSON.stringify(q2));
 // ২. হস্তান্তরের ফর্ম: আগে দেখুন
 await p.evaluate(()=>{ATAB="mem";go("admin")});await p.waitForTimeout(1000);
 await p.evaluate(mr=>{const d=[...document.querySelectorAll('details')].find(e=>e.querySelector('#tr_f'));if(d)d.open=true;
  const s=document.getElementById('tr_f');s.value=mr;s.dispatchEvent(new Event('change'))},MR);await p.waitForTimeout(400);
 await p.evaluate(ta=>{document.getElementById('tr_t').value=ta;document.getElementById('tr_k').value="1";document.getElementById('tr_w').value="শেয়ার বিক্রি";trGo()},TA);
 await p.waitForSelector('#uq',{timeout:4000});await p.waitForTimeout(400);
 const msg=(await p.evaluate(()=>document.getElementById('uq').innerText)).replace(/\u00a0/g," ").replace(/[০-৯]/g,d=>"০১২৩৪৫৬৭৮৯".indexOf(d));
 const pv=sent.find(x=>x.action=="tr_prev");
 ok(pv&&pv.from==MR&&pv.to==TA&&pv.shares==1&&pv.reason=="শেয়ার বিক্রি","আগে দেখার অনুরোধ সার্ভারে গেল: "+JSON.stringify(pv&&{from:pv.from,to:pv.to,shares:pv.shares,month:pv.month}));
 ok(!sent.some(x=>x.action=="tr_add"),"নিশ্চিত করার আগে হস্তান্তর হয়নি");
 ok(/বাকি জরিমানা 400 ৳ → 0 ৳ \(মাফ 400 ৳\)/.test(msg),"নিশ্চিতকরণে জরিমানার বদল");
 ok(/তানভীর ইসলাম-এর দায়ে আসবে আগের বাকি চাঁদা 2,000 ৳ \(নভে, ডিসে\) — এর জন্য জরিমানা হবে না/.test(msg),"নিশ্চিতকরণে গ্রহীতার দায় ও মাস");
 ok(/আগের বছরের বকেয়া চাঁদা 3,000 ৳ তানভীর ইসলাম-এর নামে যাবে/.test(msg),"নিশ্চিতকরণে আগের বছরের বকেয়া");
 ok(/দাতা ডিসে মাসের চাঁদা আগেই দিয়েছেন — হস্তান্তর করা নামের সেই 5,000 ৳ তানভীর ইসলাম-এর জমায় গণ্য, তানভীর ইসলাম-কে আবার দিতে হবে না/.test(msg),"9.13: নিশ্চিতকরণে দাতার আগে দেওয়া মাসের টাকা গ্রহীতার জমায়");
 ok(!/সেই টাকা দাতার নামেই থাকবে/.test(msg),"9.13: পুরোনো \"দাতার নামেই থাকবে\" সতর্কতা আর নেই");
 await p.screenshot({path:'tr-1-confirm.png'});
 await p.click('#uqy');await p.waitForTimeout(900);
 const ta=sent.filter(x=>x.action=="tr_add");
 ok(ta.length==1&&ta[0].from==MR&&ta[0].to==TA,"একবার \"হ্যাঁ\" দিলেই হস্তান্তর (দ্বিতীয় প্রশ্ন নেই)");
 // ৩. "না" দিলে কিছু যায় না
 await p.evaluate(ta=>{document.getElementById('tr_t').value=ta;document.getElementById('tr_w').value="আবার";trGo()},TA);
 await p.waitForSelector('#uqn',{timeout:4000});await p.click('#uqn');await p.waitForTimeout(500);
 ok(sent.filter(x=>x.action=="tr_add").length==1,"\"না\" দিলে হস্তান্তর যায় না");
 // ৪. ইংরেজি লেখা আছে
 const en=await p.evaluate(()=>["tr_pf","tr_pi","tr_pa","tr_p0","tr_h","tr_pp"].every(k=>(T.en[k]||X.en[k])&&(T.bn[k]||X.bn[k])));ok(en,"বাংলা ও ইংরেজি দুই লেখাই আছে");
 ok(!errs.length,"JS ত্রুটি নেই "+JSON.stringify(errs));await b.close();
})();
