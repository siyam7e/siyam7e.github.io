// v318 (সার্ভার 9.14): অডিটের প্রথম দফার অ্যাপের অংশ — জানুয়ারির বাড়ানো শেষ সময়, বছর বন্ধের সতর্কতা,
// "※" নোট সারি, লক্ষ্যে নিষ্ক্রিয়, মালিকানা কার্ডের লাভ, হাতে চাঁদা এন্ট্রির হিসাব, পাসওয়ার্ডের নিয়ম
// চালান: node app914.js
const path=require('path');const {chromium,devices}=require('playwright');const mock=require('./mockdata.js');
const APP=process.env.APP||'file://'+path.resolve(__dirname,'../../index.html');
function data(role,f){const o=JSON.parse(JSON.stringify(mock(role)));if(f)f(o.data,o);return o}
async function open(role,when,f,lang){const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});const sent=[];
 await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file://'))return r.continue();
  if(u.includes('script.google.com')){let q={};try{q=JSON.parse(r.request().postData()||'{}')}catch(e){}sent.push(q);
   const body=['login','data','login2'].includes(q.action)?data(role,f):{ok:true};
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)})}
  if(/fonts\.(googleapis|gstatic)\.com/.test(u))return r.continue();return r.abort()});
 const p=await ctx.newPage();await p.clock.setFixedTime(when);const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
 if(lang)await p.addInitScript(l=>localStorage.setItem("uif_lang",l),lang);
 await p.goto(APP);await p.waitForTimeout(1500);await p.fill('#lu','demo');await p.fill('#lp','demo');await p.click('#lb');await p.waitForTimeout(2500);
 await p.evaluate(()=>{const o=document.getElementById("tov");if(o)o.remove()});return {b,p,errs,sent}}
const ok=(c,m)=>{if(!c){console.log("✗ "+m);process.exitCode=1}else console.log("✓ "+m)};
(async()=>{
 // ১. সাধারণ দিন (৩ ডিসেম্বর ২০২৬, অ্যাডমিন)
 {const {b,p,errs}=await open('admin',new Date(Date.UTC(2026,11,3,6,0)),D=>{
   D.Contributions.push(["※ পরীক্ষার নোট",5,99000,99000,"","","","","","","","","","",""]);});
  const r=await p.evaluate(()=>({n:D.members.filter(m=>String(m[0]).startsWith("※")).length,bar:!!document.querySelector(".mntbar"),
   d0:fnDl(2026,0)==Date.UTC(2026,0,5,21),my:myDl(2026,1)<=Date.UTC(2026,1,5,21)}));
  ok(r.n===0,"※ নোট সারি সদস্য তালিকায় নেই (মোট হিসাবে আসে না)");
  ok(!r.bar,"বছর চলাকালে বছর-বন্ধের সতর্কতা নেই");
  ok(r.d0&&r.my,"জানুয়ারির শেষ সময় স্বাভাবিক (SET.jdl নেই)");
  const k=await p.evaluate(()=>{const c=calc(),m=D.members.find(x=>!x[3]),o=own(m[0]);return {pf:c.pf,TS:o.TS,share:o.sh,opf:o.pf}});
  ok(Math.abs(k.opf-k.pf*k.share/k.TS)<0.01,"মালিকানা কার্ডের লাভ = মোট লাভ × অংশ ("+Math.round(k.opf)+")");
  const g=await p.evaluate(()=>{const a=gqData();const x=D.members.find(m=>!m[3]);x[3]=true;const b2=gqData();x[3]=false;return [a&&a.goal,b2&&b2.goal]});
  ok(g[0]&&g[1]&&g[1]<g[0],"লক্ষ্য: কেউ নিষ্ক্রিয় হলে লক্ষ্য কমে ("+g[0]+" → "+g[1]+")");
  // হাতে চাঁদা এন্ট্রি: ডিসেম্বর (বিশেষ মাস) — মোট নির্ধারিত দেখায়
  await p.evaluate(()=>{ATAB="acc";go("admin")});await p.waitForTimeout(800);
  const cp=await p.evaluate(()=>{const s=document.getElementById("c_m");if(!s)return null;const m=D.members.find(x=>!x[3]);s.value=m[0];document.getElementById("c_mo").value="11";cprefill();
   return {txt:document.getElementById("c_cur").textContent,v:document.getElementById("c_a").value,ex:tex(m,11)}});
  ok(cp&&/নির্ধারিত \(মোট\)/.test(cp.txt)&&/বিশেষ খাতে/.test(cp.txt),"হাতে চাঁদা এন্ট্রি: মাসের মোট নির্ধারিত ও বিশেষ খাতের কথা দেখায়");
  await p.evaluate(()=>go("pw"));await p.waitForTimeout(600);
  ok(await p.evaluate(()=>/সহজ পাসওয়ার্ড নেওয়া হয় না/.test(document.body.innerText)),"পাসওয়ার্ড পেজে সহজ পাসওয়ার্ডের নিয়ম লেখা");
  ok(errs.length===0,"JS ত্রুটি নেই "+JSON.stringify(errs));await b.close()}
 // ২. নতুন বছর শুরু, ২০২৬ বন্ধ হয়নি (৩ জানুয়ারি ২০২৭)
 {const {b,p,errs}=await open('admin',new Date(Date.UTC(2027,0,3,6,0)));
  const t=await p.evaluate(()=>{const e=document.querySelector(".mntbar");return e?e.innerText:""});
  ok(/বছর শেষ করুন/.test(t),"১ জানুয়ারির পর অ্যাডমিনের পর্দায় বছর-বন্ধের সতর্কতা: "+t.slice(0,60));
  ok(errs.length===0,"JS ত্রুটি নেই "+JSON.stringify(errs));await b.close()}
 {const {b,p}=await open('member',new Date(Date.UTC(2027,0,3,6,0)));
  ok(!(await p.evaluate(()=>!!document.querySelector(".mntbar"))),"সাধারণ সদস্য সতর্কতা দেখেন না");await b.close()}
 // ৩. ৯ জানুয়ারি ২০২৭ বন্ধ → শেষ সময় ১৪ জানুয়ারি (সবার জন্য এক)
 {const J=Date.UTC(2027,0,14,21);const {b,p,errs}=await open('member',new Date(Date.UTC(2027,0,10,6,0)),(D,o)=>{o.data.Settings=o.data.Settings;});
  const r=await p.evaluate(J=>{SET.year=2027;SET.jdl=J;return {f:fnDl(2027,0),m:myDl(2027,0),q:pDl({tz:"-360"},2027,0),feb:fnDl(2027,1)}},J);
  ok(r.f===J&&r.m===J&&r.q===J,"বাড়ানো শেষ সময়: fnDl, নিজের দেশের সময় ও রিকোয়েস্টের সময় তিনটিতেই ১৪ জানুয়ারি");
  ok(r.feb===Date.UTC(2027,1,5,21),"ফেব্রুয়ারি অপরিবর্তিত");
  ok(errs.length===0,"JS ত্রুটি নেই "+JSON.stringify(errs));await b.close()}
 // ৪. ইংরেজি লেখা আছে
 {const {b,p}=await open('admin',new Date(Date.UTC(2027,0,3,6,0)));
  const r=await p.evaluate(()=>({a:!!T.en.yc_bar&&!!T.en.pwrule,b:!!T.bn.yc_bar&&!!T.bn.pwrule}));ok(r.a&&r.b,"বাংলা ও ইংরেজি দুই লেখাই আছে");await b.close()}
})();
