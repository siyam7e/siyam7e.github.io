// v453: ১ জানুয়ারিতে বছর বন্ধ না হলেও হোমে লাল ব্যানার নেই; নিচের মেনুতে দাগ নেই
const open=require('./app.js');let bad=0;const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)bad++};
(async()=>{const {b,p,errs}=await open('admin');await p.clock.setFixedTime(new Date('2027-01-01T09:00:00+06:00'));
const r=await p.evaluate(()=>{tourEnd();tourStart=welcomeCheck=npPopCheck=vpopCheck=hmCheck=()=>{};go('mem');go('home');document.getElementById('uq')?.remove();return[new Date().getFullYear(),curY(),document.querySelectorAll('.mntbar').length,/এখনো বন্ধ হয়নি/.test(document.getElementById('m').innerText),getComputedStyle(document.querySelector('#bnav .bpl'),'::before').content]});
ok(r[0]==2027&&r[1]==2026&&!r[2]&&!r[3],'১ জানুয়ারি ২০২৭: লাল ব্যানার নেই',r);ok(r[4]=='none','মেনুর ঘরে দাগ নেই',r);
const g=await p.evaluate(()=>{ATAB='set';go('admin');return document.getElementById('m').innerText.includes('২০২৭')});ok(g,'অ্যাডমিন সেটিংসে নতুন বছর শুরুর জায়গা আছে',g);
// এক রঙের নিয়ম: চালু ট্যাব সব জায়গায় একই নীল, বোতামের বর্ডার এক রঙের ও স্পষ্ট
const th=await p.evaluate(async()=>{const w=t=>new Promise(q=>setTimeout(q,t)),bg=(q,x)=>{const e=document.querySelector(q);return e?getComputedStyle(e,x).backgroundImage:'নেই '+q},o={},bd=new Set,G=(t,f)=>{go(t);if(f){f();render(1)}};
G('admin');await w(400);o.adm=bg('.atabs .on');o.nav0=getComputedStyle(document.querySelector('.atabs button:not(.on)')).borderTopColor;
G('pay',()=>PT='f');await w(400);o.pay=bg('.ptb','::before');o.pmb=bg('.pmb.on');o.nav=bg('#bnav .bpl');document.querySelectorAll('.ptb button:not(.on),.pmb:not(.on)').forEach(e=>bd.add(getComputedStyle(e).borderTopColor));o.ic=document.querySelectorAll('.ptb .ico').length;
G('led');await w(400);o.led=bg('#m .sgf','::before');G('log');await w(400);o.log=bg('.lgc .on');G('inbox');await w(400);o.inb=bg('#m .seg2 .on');G('home');await w(400);o.home=bg('.ats3','::before');o.side=bg('#side .it.on');o.fund=getComputedStyle(document.querySelector('.khl b span')||document.querySelector('.khl b')).color;o.bd=[...bd];return o});
ok(new Set([th.adm,th.pay,th.pmb,th.nav,th.led,th.log,th.inb,th.home,th.side]).size==1&&/gradient/.test(th.adm),'চালু ট্যাব ও নিচের মেনু সব জায়গায় একই নীল',th);
ok(th.bd.length==1&&th.bd[0]==th.nav0&&th.nav0=='rgb(118, 144, 207)','বোতামের বর্ডার এক রঙের, স্পষ্ট',th);ok(th.ic==3,'টাকা জমার তিন ট্যাবে আইকন',th.ic);ok(th.fund=='rgb(255, 255, 255)','মোট ফান্ডের অঙ্ক সাদা',th.fund);
await p.evaluate(()=>go('home'));await p.waitForTimeout(2300);if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});ok(!errs.length,'কোনো ভুল নেই',errs);await b.close();process.exit(bad?1:0)})();
