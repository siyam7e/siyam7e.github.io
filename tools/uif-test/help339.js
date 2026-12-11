// অ্যাপ v339: সাহায্য অংশ অ্যাপের বর্তমান অবস্থার সঙ্গে মিলিয়ে হালনাগাদ
// চালান: node help339.js
// যাচাই: প্রতিটি "দেখিয়ে দিন" ধাপের জায়গা পাওয়া যায় (অ্যাডমিন ও সদস্য), সব ছবি ত্রুটি ছাড়া আঁকা হয় (বাংলা ও English),
// নতুন বিষয় আছে, পুরোনো বিষয় নেই, বাংলা ও English ধাপের সংখ্যা সমান, সাহায্য পাতা দুই ভাষায় খোলে
const open=require('./app.js');
const ok=(c,m)=>{if(!c){console.log("✗ "+m);process.exitCode=1}else console.log("✓ "+m)};
async function steps(role){const {b,p,errs}=await open(role);
 await p.evaluate(()=>{SET.pay=Object.assign({num:"01711000000",type:"both"},SET.pay||{});D.roles=D.roles||{};D.roles[D.members[1][0]]="cashier";try{tourEnd()}catch(e){}});
 const T=await p.evaluate(()=>HLP.filter(x=>x[4]&&hVis(x)).map(x=>[x[0],x[4]]));const bad=[];let n=0;
 for(const [id,st] of T)for(let i=0;i<st.length;i++){n++;
  await p.evaluate(s=>{tourEnd();go("home");tourStart([{tab:s[0],sel:s[1],text:s[2]}])},st[i]);await p.waitForTimeout(800);
  if(!await p.evaluate(()=>!!TOUR&&!!document.getElementById("tov")))bad.push(id+"#"+i+" "+st[i][1])}
 await p.evaluate(()=>tourEnd());return {b,p,errs,n,bad}}
(async()=>{
 {const {b,p,errs,n,bad}=await steps('admin');ok(n>=45&&!bad.length,"অ্যাডমিন: "+n+"টি দেখিয়ে-দিন ধাপের সব জায়গা পাওয়া যায় "+bad.join(", "));
  const r=await p.evaluate(()=>{const ids=HLP.map(x=>x[0]),out={ids};
   out.pics=[...new Set(HLP.filter(x=>x[5]).map(x=>x[5]))].map(k=>{const o={k};["bn","en"].forEach(l=>{L=l;try{o[l]=mock(k).length}catch(e){o[l]="ERR "+e.message}});L="bn";return o});
   out.len=HLP.filter(x=>x[3].bn[1].length!=x[3].en[1].length).map(x=>x[0]);
   out.ctx=Object.values(HCTX).flat().filter(k=>!ids.includes(k));
   const g=id=>HLP.find(x=>x[0]==id);out.fine=g("fine")[3].bn[1].join(" ");out.stmt=g("stmt")[2];
   out.spm=g("spm")[3].bn[1].join(" ");
   go("help");out.hb=document.querySelectorAll("#m details.hi").length;out.nv=HLP.filter(hVis).length;L="en";render(1);out.he=document.querySelectorAll("#m details.hi").length;out.ent=document.querySelector("#m details.hi summary b").textContent;L="bn";render(1);return out});
  ok(r.pics.every(x=>x.bn>50&&x.en>50),"সব ছবি দুই ভাষায় আঁকা হয়: "+r.pics.map(x=>x.k).join(" "));
  ok(["mown"].every(k=>r.pics.some(x=>x.k==k)),"নতুন ছবি: ফাউন্ডেশনে আমার অংশ (mown)");
  ok(["arr","own","a_lv","a_ns"].every(k=>r.ids.includes(k)),"নতুন বিষয়: আগের বছরের বকেয়া, আমার অংশ, ফেরত দিয়ে নিষ্ক্রিয়, নতুন নাম যোগ");
  ok(!r.ids.includes("a_ref")&&!r.ids.includes("a_rtpl"),"পুরোনো বিষয় নেই: সারাংশের হিসাব দিয়ে ফেরত, রিমাইন্ডারের বার্তা বদলানো");
  ok(!r.len.length,"প্রতিটি বিষয়ে বাংলা ও English ধাপ সমান "+r.len.join(","));
  ok(!r.ctx.length,"পাতার সাহায্যে (HCTX) সব বিষয় আছে "+r.ctx.join(","));
  ok(/নাম প্রতি ২০০ ৳/.test(r.fine)&&!/১০%/.test(r.fine),"জরিমানা: নাম প্রতি ২০০ ৳, শতাংশ নেই");
  ok(!/"➕ অতিরিক্ত চাঁদা" বাছাই/.test(r.spm),"সদস্যের ফর্মে অতিরিক্ত চাঁদা বাছাইয়ের পুরোনো কথা নেই");
  ok(r.stmt=="g","বার্ষিক বিবরণীর সাহায্য সবার জন্য");
  ok(r.hb==r.nv&&r.he==r.nv&&/[a-z]/i.test(r.ent),"সাহায্য পাতা বাংলা ও English-এ সব "+r.nv+"টি বিষয়সহ খোলে");
  ok(!errs.length,"অ্যাডমিন: JS ত্রুটি নেই "+JSON.stringify(errs));await b.close()}
 {const {b,errs,n,bad}=await steps('member');ok(n>=30&&!bad.length,"সদস্য: "+n+"টি ধাপের সব জায়গা পাওয়া যায় "+bad.join(", "));ok(!errs.length,"সদস্য: JS ত্রুটি নেই");await b.close()}
})();
