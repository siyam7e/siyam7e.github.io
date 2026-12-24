// অ্যাপ v422: পাতার নাম, চার্টের লেখার মাপ, মাসওয়ারি পূর্ণ/আংশিক, তীরের লেখা, তারিখ ও অঙ্কের নিয়ম (টাকা ইংরেজি, বাকি বাংলা)
// চালান: node ux422.js
const open=require('./app.js');
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{const {b,p,errs}=await open('member');const w=ms=>p.waitForTimeout(ms),G=async t=>{await p.evaluate(t=>go(t),t);await w(300)};
 await p.evaluate(()=>{tourEnd();['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove())});
 const H=()=>p.evaluate(()=>[!!document.querySelector('.tbrand .tw').offsetWidth,document.querySelector('.tpt').offsetWidth?document.querySelector('.tpt').textContent:'']);
 let r=await H();ok(r[0]&&!r[1],'হোমে ফাউন্ডেশনের নাম',r);
 await G('fin');r=await H();ok(!r[0]&&r[1]=='জরিমানা','অন্য পাতায় পাতার নাম',r);
 for(const t of['mon','fin','inv']){await G(t);r=await p.evaluate(()=>{const s=[...document.querySelectorAll('#m svg')].find(x=>x.querySelector('text')),k=s.getBoundingClientRect().width/320,T=[...s.querySelectorAll('text')].map(e=>e.getBoundingClientRect());return{px:Math.min(...[...s.querySelectorAll('text')].map(e=>e.getAttribute('font-size')*k)),hit:T.some((a,i)=>i&&a.left<T[i-1].right)}});ok(r.px>=12&&!r.hit,t+': চার্টের লেখা ১২px+, একটার গায়ে আরেকটা নয়',r)}
 await p.evaluate(()=>{const m=D.members;m.forEach((x,i)=>{x[2]=x[2].slice();x[2][1]=i<7?tex(x,1)/1000:i<9?tex(x,1)/2000:0})});await G('mon');
 r=await p.evaluate(()=>document.querySelectorAll('.mtx small')[1].textContent);ok(r=='৭ পূর্ণ · ২ আংশিক · ১ বাকি','মাসে কতজন পূর্ণ/আংশিক/বাকি',r);
 await G('me');r=await p.evaluate(()=>document.querySelector('.pgar').textContent.trim());ok(r=='এরপর: অংশ ও জরিমানা','তীরের পাশে লেখা',r);
 r=await p.evaluate(()=>['10-12-2026','১০-১২-২০২৬','10-10-2026 10:05','45-13-2026','WhatsApp-এ'].map(dateW));ok(r.join('|')=='১০ ডিসেম্বর ২০২৬|১০ ডিসেম্বর ২০২৬|১০ অক্টোবর ২০২৬, ১০:০৫|45-13-2026|WhatsApp-এ','তারিখের ধরন',r);
 await G('home');await w(1500);r=await p.evaluate(()=>[document.querySelector('.khero em').textContent,document.querySelector('.khero').innerText]);ok(/^[০-৯]+$/.test(r[0])&&/[0-9],[0-9]{2,3}\s*৳/.test(r[1]),'সংখ্যা বাংলায়, টাকা ইংরেজিতে',r);
 await p.evaluate(()=>{L='en';render(1)});await w(1500);r=await p.evaluate(()=>[document.querySelector('.khero').innerText,dateW('10-12-2026')]);ok(!/[০-৯]/.test(r[0])&&r[1]=='10 Dec 2026','ইংরেজি ভাষায় বাংলা অঙ্ক নেই',r);
 ok(!errs.length,'পেজে কোনো ভুল নেই',errs);await b.close()})();
