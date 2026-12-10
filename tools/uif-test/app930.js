// v330: "ফাউন্ডেশনে আমার অংশ" কার্ডে "🧮 হিসাব কীভাবে এল — দেখুন": সদস্যের নিজের সংখ্যা দিয়ে ৬ ধাপ
// চালান: node app930.js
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
 const {b,p,errs}=await open(new Date(Date.UTC(2026,11,9,6)),D=>{OWN(D);D.ArchF={"2025":5600}});
 const r=await p.evaluate(()=>{const n=D.members.find(x=>!x[3])[0],m=D.members.find(x=>x[0]==n),k=calc();
  const cur=m[2].reduce((a,b)=>a+b,0)*1000+spcOf(n);D.own.dep[n]=cur+30000;D.own.tot=Object.values(D.own.dep).reduce((a,x)=>a+x,0);
  D.own.np=k.pf+k.li2+k.fp+5600-(k.tx+k.ir+k.lo2);
  const o=own(n),d=document.createElement("div");d.innerHTML=ownCard(n);const w=d.querySelector("details.ohw");
  const num=x=>+String(x).replace(/[^0-9]/g,"");const rows=[...w.querySelectorAll(".ohr")].map(x=>[x.querySelector("span").textContent,num(x.querySelector("b").textContent),x.classList.contains("t")]);
  const fs=[...w.querySelectorAll(".ohf")].map(x=>x.textContent);
  // সমন্বয় পরীক্ষা: np ৫০০ বেশি
  D.own.np+=500;const d2=document.createElement("div");d2.innerHTML=ownCard(n);const adj=[...d2.querySelectorAll(".ohr")].find(x=>/সমন্বয়/.test(x.textContent));
  D.own.np-=500;
  return {n,o,cur,rows,fs,sum:w.querySelector("summary").textContent,info:!!d.querySelector(".hint2"),adj:adj?num(adj.querySelector("b").textContent):null,openDef:w.open}});
 const R=l=>r.rows.find(x=>x[0].includes(l));
 ok(/হিসাব কীভাবে এল/.test(r.sum)&&!r.openDef,"কার্ডে \"🧮 হিসাব কীভাবে এল — দেখুন\" বোতাম, শুরুতে বন্ধ");
 ok(!r.info,"পুরনো লম্বা ℹ️ অনুচ্ছেদ নেই");
 ok(R("আগের বছরগুলো")[1]==30000&&R("চলতি বছর (২০২৬)")[1]==r.cur&&R("আমার মোট জমা")[1]==r.o.dep&&30000+r.cur==r.o.dep,"ধাপ ১: আগের বছর + চলতি বছর = আমার মোট জমা ("+r.o.dep+")");
 ok(R("সবার মোট জমা")[1]==r.o.tot,"ধাপ ২: সবার মোট জমা "+r.o.tot);
 ok(r.fs[0].includes(r.o.pc.replace(/\d/g,d=>"০১২৩৪৫৬৭৮৯"[d])+"%"),"ধাপ ৩: অংশের সূত্র: "+r.fs[0]);
 const plus=r.rows.filter(x=>x[0].startsWith("+")).reduce((a,x)=>a+x[1],0),minus=r.rows.filter(x=>x[0].startsWith("−")).reduce((a,x)=>a+x[1],0);
 ok(R("পরিশোধিত জরিমানা (২০২৫)")[1]==5600&&plus-minus==R("নিট লাভ")[1]&&R("নিট লাভ")[1]==r.o.np,"ধাপ ৪: আয় + জরিমানা − খরচ = নিট লাভ ("+r.o.np+")");
 ok(!r.rows.some(x=>/সমন্বয়/.test(x[0]))&&r.adj===500,"হিসাব মিললে সমন্বয় লাইন নেই; না মিললে অমিলটা আলাদা লাইনে ("+r.adj+")");
 ok(r.fs[1].replace(/[^0-9০-৯]/g,"").length>0&&r.fs[1].includes("≈"),"ধাপ ৫: লাভে অংশের সূত্র: "+r.fs[1]);
 ok(/১ ফেব্রুয়ারি ২০২৭/.test(r.fs[2]),"ধাপ ৬: এখন শুধু জমা — ১ ফেব্রুয়ারি ২০২৭-এর নিয়ম");
 await p.evaluate(n=>{const mn=document.querySelector("main")||document.getElementById("app")||document.body;mn.innerHTML=ownCard(n);const h=document.querySelector("details.ohw");h.open=true;scrollTo(0,0)},r.n);await p.waitForTimeout(500);
 await p.screenshot({path:process.env.SHOT||"own-how.png",fullPage:true});
 await p.evaluate(n=>{const tv=document.getElementById("tov");if(tv)tv.remove();lockSync();const mn=document.querySelector("main")||document.body;mn.innerHTML=ownCard(n);const h=document.querySelector("details.ohw");if(h)h.open=false;scrollTo(0,0)},r.n);await p.waitForTimeout(300);
 const L=async big=>p.evaluate(big=>{let st=document.getElementById("zzf");if(!st){st=document.createElement("style");st.id="zzf";document.head.appendChild(st)}st.textContent=big?".ownw{font-size:13px!important}.m4>div{max-width:120px}":"";
   const w=document.querySelector(".ownw"),sp=[...w.querySelectorAll("span")],box=w.parentElement.getBoundingClientRect();
   return {txt:w.textContent,lines:new Set(sp.map(x=>Math.round(x.getBoundingClientRect().top))).size,over:sp.some(x=>x.getBoundingClientRect().right>box.right+1)}},big);
 const a=await L(false);ok(a.txt=="০১-০২-২০২৭ থেকে যোগ হবে"&&a.lines==1&&!a.over,"লাভের নোট ছোট করে এক লাইনে: "+JSON.stringify(a));
 await p.screenshot({path:(process.env.SHOTD||".")+"/own-note1.png",clip:{x:0,y:0,width:412,height:420}});
 const c=await L(true);ok(c.lines==2&&!c.over,"সরু ঘরে (বড় ফন্টের মতো) 'থেকে'-র পরে গুছিয়ে ২ লাইনে, ঘরের বাইরে যায় না: "+JSON.stringify(c));
 await p.screenshot({path:(process.env.SHOTD||".")+"/own-note2.png",clip:{x:0,y:0,width:412,height:420}});
 ok(errs.length===0,"JS ত্রুটি নেই "+JSON.stringify(errs));await b.close();
 {const {b,p}=await open(new Date(Date.UTC(2027,1,3,6)),OWN);
  const t=await p.evaluate(()=>{const n=D.members.find(x=>!x[3])[0],d=document.createElement("div");d.innerHTML=ownCard(n);return [...d.querySelectorAll(".ohf")].pop().textContent});
  ok(/জমা .* \+ লাভ .* = /.test(t),"১ ফেব্রুয়ারি ২০২৭-এর পর ধাপ ৬: জমা + লাভ = মোট ("+t+")");await b.close()}
 {const {b,p}=await open(new Date(Date.UTC(2026,11,9,6)),OWN);
  ok(await p.evaluate(()=>["oh_t","oh1","oh4","oh6off","oh_note"].every(k=>X.en[k]&&X.bn[k])),"বাংলা ও ইংরেজি দুই লেখাই আছে");await b.close()}
})();
