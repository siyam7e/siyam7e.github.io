// v453: ১ জানুয়ারিতে বছর বন্ধ না হলেও হোমে লাল ব্যানার নেই; নিচের মেনুতে দাগ নেই
const open=require('./app.js');let bad=0;const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)bad++};
(async()=>{const {b,p,errs}=await open('admin');await p.clock.setFixedTime(new Date('2027-01-01T09:00:00+06:00'));
const r=await p.evaluate(()=>{tourEnd();tourStart=welcomeCheck=npPopCheck=vpopCheck=hmCheck=()=>{};go('mem');go('home');document.getElementById('uq')?.remove();return[new Date().getFullYear(),curY(),document.querySelectorAll('.mntbar').length,/এখনো বন্ধ হয়নি/.test(document.getElementById('m').innerText),getComputedStyle(document.querySelector('#bnav .bpl'),'::before').content]});
ok(r[0]==2027&&r[1]==2026&&!r[2]&&!r[3],'১ জানুয়ারি ২০২৭: লাল ব্যানার নেই',r);ok(r[4]=='none','মেনুর ঘরে দাগ নেই',r);
const g=await p.evaluate(()=>{ATAB='set';go('admin');return document.getElementById('m').innerText.includes('২০২৭')});ok(g,'অ্যাডমিন সেটিংসে নতুন বছর শুরুর জায়গা আছে',g);
await p.evaluate(()=>go('home'));await p.waitForTimeout(2300);if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});ok(!errs.length,'কোনো ভুল নেই',errs);await b.close();process.exit(bad?1:0)})();
