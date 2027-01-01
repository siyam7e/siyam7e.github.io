// অ্যাপ v422: পাতার নাম, চার্টের লেখার মাপ, মাসওয়ারি দিয়েছেন/বাকি, পরের কাজের বোতাম, তারিখ ও অঙ্কের নিয়ম (টাকা ইংরেজি, বাকি বাংলা)
// চালান: node ux422.js
const open=require('./app.js');
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{const {b,p,errs}=await open('member');const w=ms=>p.waitForTimeout(ms),G=async t=>{await p.evaluate(t=>go(t),t);await w(300)};
 await p.evaluate(()=>{tourEnd();['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove())});
 const H=()=>p.evaluate(()=>[document.querySelector('.tbrand .tw').checkVisibility({visibilityProperty:true}),document.querySelector('.tpt').offsetWidth?document.querySelector('.tpt').textContent:'']);
 let r=await H();ok(r[0]&&!r[1],'হোমে ফাউন্ডেশনের নাম',r);
 await G('fin');r=await H();ok(!r[0]&&r[1]=='জরিমানা','অন্য পাতায় পাতার নাম',r);
 for(const t of['mon','fin']){await G(t);r=await p.evaluate(()=>{const s=[...document.querySelectorAll('#m svg')].find(x=>x.querySelector('text')),k=s.getBoundingClientRect().width/320,T=[...s.querySelectorAll('text')].map(e=>e.getBoundingClientRect());return{px:Math.min(...[...s.querySelectorAll('text')].map(e=>e.getAttribute('font-size')*k)),hit:T.some((a,i)=>i&&a.left<T[i-1].right)}});ok(r.px>=12&&!r.hit,t+': চার্টের লেখা ১২px+, একটার গায়ে আরেকটা নয়',r)}
 await p.evaluate(()=>{const m=D.members;m.forEach((x,i)=>{x[2]=x[2].slice();x[2][1]=i<7?tex(x,1)/1000:i<9?tex(x,1)/2000:0})});await G('mon');
 r=await p.evaluate(()=>document.querySelectorAll('.mtx small')[1].textContent.replace(/\s/g,' '));ok(r=='৭ জন দিয়েছেন · ৩ জনের 3,000 ৳ বাকি','মাসে কতজন দিয়েছেন ও বাকি',r);
 await G('me');r=await p.evaluate(async()=>[document.querySelector('.nxb b').textContent,document.querySelector('.nxb').offsetHeight,document.querySelector('.nxb').click(),await new Promise(q=>setTimeout(q,400)),MET]);ok(r[0]=='অংশ ও জরিমানা'&&r[1]>=44&&r[4]==1,'পরের পাতার বোতাম কাজ করে',r);
 await p.evaluate(()=>{PT='';go('pay')});await w(300);await p.click('.nxb');await w(400);r=await p.evaluate(()=>PT);ok(r=='f','"টাকা পাঠিয়েছেন?" চাপলে তথ্যের ফর্ম',r);
 r=[];for(const t of['mem','mon','me']){await G(t);r.push(await p.evaluate(()=>/আংশিক/.test(document.getElementById('m').textContent)))}ok(!r.some(x=>x),'কোথাও "আংশিক" নেই',r);
 r=await p.evaluate(()=>['10-12-2026','১০-১২-২০২৬','10-10-2026 10:05','45-13-2026','WhatsApp-এ'].map(dateW));ok(r.join('|')=='১০ ডিসেম্বর ২০২৬|১০ ডিসেম্বর ২০২৬|১০ অক্টোবর ২০২৬, ১০:০৫|45-13-2026|WhatsApp-এ','তারিখের ধরন',r);
 await G('home');await w(1500);r=await p.evaluate(()=>[document.querySelector('.khero em').textContent,document.querySelector('.khero').innerText]);ok(/^[০-৯]+$/.test(r[0])&&/[0-9],[0-9]{2,3}\s*৳/.test(r[1]),'সংখ্যা বাংলায়, টাকা ইংরেজিতে',r);
 await p.evaluate(()=>{L='en';render(1)});await w(1500);r=await p.evaluate(()=>[document.querySelector('.khero').innerText,dateW('10-12-2026')]);ok(!/[০-৯]/.test(r[0])&&r[1]=='10 Dec 2026','ইংরেজি ভাষায় বাংলা অঙ্ক নেই',r);
 ok(!errs.length,'পেজে কোনো ভুল নেই',errs);await b.close()})();
