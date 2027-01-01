// v453: ১ জানুয়ারিতে বছর বন্ধ না হলেও হোমে লাল ব্যানার নেই; নিচের মেনুতে দাগ নেই
const open=require('./app.js');let bad=0;const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)bad++};
(async()=>{const {b,p,errs}=await open('admin');await p.clock.setFixedTime(new Date('2027-01-01T09:00:00+06:00'));
const r=await p.evaluate(()=>{tourEnd();tourStart=welcomeCheck=npPopCheck=vpopCheck=hmCheck=()=>{};go('mem');go('home');document.getElementById('uq')?.remove();return[new Date().getFullYear(),curY(),document.querySelectorAll('.mntbar').length,/এখনো বন্ধ হয়নি/.test(document.getElementById('m').innerText),getComputedStyle(document.querySelector('#bnav .bpl'),'::before').content]});
ok(r[0]==2027&&r[1]==2026&&!r[2]&&!r[3],'১ জানুয়ারি ২০২৭: লাল ব্যানার নেই',r);ok(r[4]=='none','মেনুর ঘরে দাগ নেই',r);
const g=await p.evaluate(()=>{ATAB='set';go('admin');return document.getElementById('m').textContent.includes('২০২৭')});ok(g,'অ্যাডমিন সেটিংসে নতুন বছর শুরুর জায়গা আছে',g);
// এক রঙের নিয়ম: চালু ট্যাব সব জায়গায় একই নীল, বোতামের বর্ডার এক রঙের ও স্পষ্ট
const th=await p.evaluate(async()=>{const w=t=>new Promise(q=>setTimeout(q,t)),bg=(q,x)=>{const e=document.querySelector(q);return e?getComputedStyle(e,x).backgroundImage.replace(/, none$/,''):'নেই '+q},o={},bd=new Set,G=(t,f)=>{go(t);if(f){f();render(1)}};
G('admin');await w(400);o.adm=bg('.atabs','::after');o.nav0=getComputedStyle(document.querySelector('.atabs .sgc>i:nth-child(2)')).borderTopColor;
G('pay',()=>PT='f');await w(400);o.pay=bg('.ptb','::before');o.pmb=bg('.pmb.on');o.nav=bg('#bnav .bpl');document.querySelectorAll('.ptb button:not(.on),.pmb:not(.on)').forEach(e=>bd.add(getComputedStyle(e).borderTopColor));o.ic=document.querySelectorAll('.ptb .ico').length;
G('led');await w(400);o.led=bg('#m .sgf','::before');G('log');await w(400);o.log=bg('.lgc .on')+getComputedStyle(document.querySelector('.lgc .on')).backgroundColor;G('inbox');await w(400);o.inb=bg('#m .seg2','::after');G('home');await w(400);o.home=bg('.ats3','::before');o.side=bg('#side .it.on');o.fund=getComputedStyle(document.querySelector('.khl b span')||document.querySelector('.khl b')).color;o.bd=[...bd];return o});
ok(new Set([th.adm,th.pay,th.nav,th.side]).size==1&&/gradient/.test(th.adm),'পাতার মেনু সব জায়গায় একই নীল',th);
ok(new Set([th.led,th.inb,th.home]).size==1&&th.led!=th.adm&&/^nonergba\(240, 160, 0, 0\.1/.test(th.log),'সাব-মেজর একই স্বচ্ছ সোনালি, মেজরের চেয়ে আলাদা; বাছাই আরও হালকা',th);
const ac=await p.evaluate(async()=>{const w=t=>new Promise(q=>setTimeout(q,t)),bg=q=>{const e=document.querySelector(q);return e?getComputedStyle(e).backgroundImage:'নেই '+q};go('pw');await w(350);const a=bg('#m .b.p');go('bank');await w(350);const b=bg('#m .b.p');ask('ক');await w(350);const c=bg('.uqf .b.uqy');document.getElementById('uq').remove();say('ক');await w(350);const d=bg('.uqf .b.uqy');document.getElementById('uq').remove();
await document.fonts.ready;return[a,b,c,d,getComputedStyle(document.querySelector('#m .b')).fontFamily==getComputedStyle(document.body).fontFamily,document.fonts.check('600 15px "UIF Bangla"','ক্ষ')]});
ok(/247, 203, 85/.test(ac[0]),'সংরক্ষণের বোতাম সোনালি',ac);ok(/0, 184, 104/.test(ac[1])&&/34, 102, 255/.test(ac[3]),'ব্যাংকে জমা সোনালি নয়',ac);ok(ac[4]&&ac[5],'বোতাম ও লেখা একই বাংলা ফন্টে',ac);
/* কাজ দেখে রং: সব পাতার সব বোতাম */
const lg=await p.evaluate(async()=>{const w=t=>new Promise(q=>setTimeout(q,t)),bad=new Set,seen={r:0,g:0};
const num=c=>(c.match(/[\d.]+/g)||[]).map(Number),red=c=>{const[r,g,b]=num(c);return r>g*1.25&&r>b*1.2},gold=i=>/247, 203, 85/.test(i);
const chk=pg=>{document.querySelectorAll('#m details').forEach(d=>d.open=true);document.querySelectorAll('#m button,#side button,#uq button').forEach(e=>{if(!e.offsetWidth||e.disabled)return;const T=(e.getAttribute('aria-label')||'')+' '+e.textContent,oc=e.getAttribute('onclick')||'',s=getComputedStyle(e);
if(/মুছ|বাতিল|সরান|স্থগিত|সাময়িক বন্ধ|রিসেট|প্রত্যাখ্যান|বের কর|লগআউট/.test(T)&&!/cancelEdit|Close|আবার|setTimeout|hsClose/.test(oc)&&e.tagName=='BUTTON'&&!e.matches('.afh,.uqn,.on,[role=tab],.lgc button,.hsr')){seen.r++;if(!red(s.color)&&!red(s.borderTopColor))bad.add('মোছা লাল নয় | '+pg+' | '+T.trim().slice(0,30)+' | '+oc.slice(0,30)+' | '+s.color)}
if(gold(s.backgroundImage)){seen.g++;if(!/সংরক্ষণ|সেভ|বদলান|হালনাগাদ|আপডেট/.test(T))bad.add('সোনালি অথচ সংরক্ষণ নয় | '+pg+' | '+T.trim().slice(0,30)+' | '+oc.slice(0,30))}})};
for(const x of ['home','me','fund','fin','pay','mon','mem','led','bank','rules','vote','inv','help','inbox','ntf','log','rep','pw','tfa']){go(x);await w(260);chk(x)}
for(const x of ['acc','mem','not','set','sys']){ATAB=x;go('admin');await w(320);chk('admin/'+x)}
for(const u of D.users.slice(1,2))for(const k of ['us','ud','u']){try{uEdit(k,u[1]);await w(250);chk('admin/'+k);cancelEdit()}catch(e){}}
for(const x of ['req','cin','bd','oth']){CTAB=x;go('cash');await w(300);chk('cash/'+x)}
for(const x of ['w','f','l']){PT=x;go('pay');await w(300);chk('pay/'+x)}
askWhy();await w(250);chk('কারণ');const y=getComputedStyle(document.getElementById('uqy')).backgroundImage;document.querySelector('#uqn').click();return{bad:[...bad],seen,y}});
const od=await p.evaluate(async()=>{ATAB='';go('admin');await new Promise(q=>setTimeout(q,300));return[...document.querySelectorAll('.atabs button')].map(b=>b.textContent.trim()+(b.classList.contains('on')?'*':'')).join(' ')});ok(/^ঘোষণা\* সদস্য হিসাব সেটিং সিস্টেম$/.test(od),'অ্যাডমিন মেনুর ক্রম: ঘোষণা, সদস্য, হিসাব, সেটিং, সিস্টেম',od);
ok(!lg.bad.length&&lg.seen.r>8,'সব পাতা: মোছা/বাতিল লাল, সোনালি শুধু সংরক্ষণে',lg);ok(/240, 40, 44/.test(lg.y),'বাতিলের কারণ দিয়ে নিশ্চিত করা লাল',lg.y);
ok(th.nav0=='rgb(118, 144, 207)','সাধারণ বোতামের বর্ডার স্পষ্ট',th.nav0);ok(th.ic==3,'টাকা জমার তিন ট্যাবে আইকন',th.ic);ok(th.fund=='rgb(255, 255, 255)','মোট ফান্ডের অঙ্ক সাদা',th.fund);
await p.evaluate(()=>go('home'));await p.waitForTimeout(2300);if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});ok(!errs.length,'কোনো ভুল নেই',errs);await b.close();process.exit(bad?1:0)})();
