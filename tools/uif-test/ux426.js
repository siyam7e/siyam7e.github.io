// v426: ওপরের বারের পাতার নাম (লোগো স্থির, অ্যানিমেশন, ফন্ট) ও ফিল্টার বোতামের রং
const open=require('./app.js');let bad=0;const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)bad++};
(async()=>{for(const rm of['no-preference','reduce']){const {b,p,errs}=await open('admin',{rm}),E=f=>p.evaluate(f),w=n=>p.waitForTimeout(n);
 await E(()=>{tourEnd();['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());go('home')});await w(500);
 const g=()=>E(()=>({x:document.querySelector('.tlg').getBoundingClientRect().left,t:document.querySelector('.tpt').textContent,h:document.getElementById('ttl').textContent,v:getComputedStyle(document.querySelector('.tpg')).display,cut:document.querySelector('.tpt').scrollWidth>document.querySelector('.tpt').clientWidth,gh:document.querySelectorAll('.tgh').length}));
 const h=await g();ok(h.v=='none','হোমে সংগঠনের নাম ('+rm+')',h);
 for(const t of['pay','mem','me','tfa','fund','inbox','pw','bank','log']){await p.evaluate(t=>go(t),t);if(t=='mem')ok((await g()).gh==(rm=='reduce'?0:1),'পুরোনো নাম মিলিয়ে যাওয়া ('+rm+')',await g());await w(450);const r=await g();ok(Math.abs(r.x-h.x)<.6&&r.t==r.h&&r.v=='flex'&&!r.cut&&!r.gh,t+': লোগো স্থির, নাম পুরো',r)}
 await E(()=>{['pay','mem','me','mem','home','pay'].forEach(t=>go(t))});await w(600);let r=await g();ok(!r.gh&&r.t==r.h,'দ্রুত চাপলেও শেষ নামটাই থাকে',r);
 await E(()=>render(1));ok((await g()).gh==0,'একই পাতা নতুন করে আঁকলে অ্যানিমেশন নেই');
 r=await E(async()=>{const f=await document.fonts.load('700 18px "UIF Serif"','ট');return f.length});ok(r==1,'বাংলা ফন্ট নামে',r);
 const c=()=>{const e=document.querySelector('.ats3,.mtl>.sgf'),s=getComputedStyle(e,'::before');return[s.backgroundImage,s.backgroundColor]};
 for(const t of['mem','home']){await p.evaluate(t=>go(t),t);await w(300);r=await E(c);ok(r[0]=='none'&&r[1]=='rgba(59, 111, 209, 0.22)',t+': ফিল্টারের রং',r)}
 const nb=()=>{const s=q=>{const e=document.querySelector(q),c=getComputedStyle(e);return[c.backgroundImage,c.borderColor,c.boxShadow,c.color,c.stroke].join()};return s('.nxb')+s('.nxb .nxi')+s('.nxb .nxa')+s('.nxb small')};await E(()=>{PT='p';go('pay')});await w(300);r=await E(nb);await E(()=>go('me'));await w(300);ok(r==await E(nb),'"টাকা পাঠিয়েছেন" ও "অংশ ও জরিমানা" বোতাম একই রঙের',r);
 ok(!errs.length,'পেজে কোনো ভুল নেই',errs);await b.close()}process.exit(bad?1:0)})();
