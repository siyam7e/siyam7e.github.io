// অ্যাপ v449: হিসাব পাতার ফর্ম গুটানো, "সদস্য × মাস" এক লাইনে, লেখা অন্তত ১৩px
// চালান: node ux449.js [ছবির ফোল্ডার]
const open=require('./app.js'),O=process.argv[2];
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const clr=()=>['uq','vpop','npp','iosp','hmv','hs','gqv'].forEach(i=>document.getElementById(i)?.remove());
(async()=>{const {b,p,errs,calls}=await open('admin'),E=(f,a)=>p.evaluate(f,a),w=t=>p.waitForTimeout(t);let r;
const sh=async n=>{if(O){await w(400);await p.screenshot({path:`${O}/${n}.png`,fullPage:true})}};
await E(()=>{tourEnd();tourStart=welcomeCheck=()=>{};go('admin');ATAB='acc';render(1)});await w(500);await E(clr);await sh('acc');
const st=()=>E(()=>[...document.querySelectorAll('.aff')].slice(0,2).map(x=>x.classList.contains('on')));
r=await st();ok(r.length==2&&!r[0]&&!r[1],'দুটি ফর্মই শুরুতে গুটানো',r);
r=await E(()=>document.querySelector('.ledr,.lr,[class*=led]')&&document.querySelector('#m').textContent.includes(D.inv[0][0]));ok(r,'তালিকা সরাসরি দেখা যায়',r);
await p.click('.afh');await w(300);await p.click('.afp');await w(350);r=await st();ok(r[0]&&!r[1],'"নতুন এন্ট্রি" চাপলে শুধু ওই ফর্ম খোলে',r);await sh('acc_open');
await p.selectOption('.aff select','out');await w(350);r=await st();ok(r[0]&&await E(()=>LT=='out'),'ধরন বদলালেও ফর্ম খোলা থাকে',r);
await p.selectOption('.aff select','in');await w(200);await p.fill('#l_a','500');const n0=calls.length;await p.click('.aff .b.p');await w(500);
for(let i=0;i<3;i++){const h=await E(()=>{const u=document.getElementById('uq');if(!u)return 0;const x=[...u.querySelectorAll('button')].find(z=>/হ্যাঁ|নিশ্চিত|সংরক্ষণ|যোগ/.test(z.innerText));x&&x.click();return u.innerText.slice(0,80)});if(!h)break;await w(700)}
await w(1200);r=await st();ok(calls.slice(n0).includes('led_add')&&!r[0],'সংরক্ষণ হলে ফর্ম আবার গুটায়',[calls.slice(n0),r]);await E(clr);
await E(()=>startEdit('i',D.inv[0][5]));await w(500);r=await E(()=>({o:document.querySelectorAll('.aff')[1].classList.contains('on'),v:document.getElementById('i_s').value==D.inv[0][0],vis:document.getElementById('i_s').offsetHeight>0}));ok(r.o&&r.v&&r.vis,'বিনিয়োগ সম্পাদনায় ফর্ম নিজে খোলে, তথ্য ভরা থাকে',r);
await E(()=>cancelEdit());await w(300);r=await st();ok(!r[0]&&!r[1],'সম্পাদনা বাতিল করলে ফর্ম আবার গুটায়',r);
await E(()=>{go('home');go('admin')});await w(400);r=await st();ok(!r[0]&&!r[1],'পাতা ছেড়ে ফিরলে আবার গুটানো',r);
await E(()=>go('mon'));await w(500);await E(clr);
r=await E(()=>{const d=[...document.querySelectorAll('details.mrow')];return{n:d.length,m:D.members.length,me:d[0].dataset.n==String(USER.name).trim(),op:d.map(x=>x.open),sum:d.every(x=>x.querySelectorAll('.g12 span').length==12)}});
ok(r.n==r.m&&r.me&&r.op[0]&&r.op.slice(1).every(x=>!x)&&r.sum,'সব সদস্য আছে, নিজেরটা সবার ওপরে ও খোলা',r);await sh('mon');
await p.click('details.mrow:nth-of-type(3) summary');await w(300);await E(()=>render(1));await w(300);r=await E(()=>[...document.querySelectorAll('details.mrow')].filter(x=>x.open).length);ok(r==2,'চাপলে ১২ মাস খোলে, নতুন তথ্য এলেও খোলা থাকে',r);
for(const W of [412,360,320])for(const l of ['bn','en']){await p.setViewportSize({width:W,height:839});const bad=[];
for(const [t,u] of [['home'],['me'],['fin'],['mon'],['mem'],['led'],['vote'],['inv'],['rep'],['abt'],['admin','acc'],['admin','mem'],['cash','req'],['cash','cin']]){await E(([t,u,l])=>{L=l;go(t);if(t=='admin')ATAB=u;if(t=='cash')CTAB=u;render(1);if(t=='admin')document.querySelectorAll('.afb').forEach(e=>{e.classList.add('on');e.inert=false});if(t=='mon')document.querySelectorAll('.mrow').forEach(x=>x.open=true)},[t,u,l]);await w(120);
const q=await E(m=>{let s=0;document.querySelectorAll('#m *').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width||e.closest('svg')||![...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim()))return;if(parseFloat(getComputedStyle(e).fontSize)<m)s++});return[document.documentElement.scrollWidth-innerWidth,s,[...document.querySelectorAll('.g12 span,.atabs button span')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow=='hidden').length]},W>380?12.9:11.9);if(q[0]>0||q[1]>3||q[2])bad.push([t,u,q])}
ok(!bad.length,`${W}px ${l}: পাশে গড়ায় না, লেখা কাটে না, ছোট লেখা নেই`,bad)}
ok(!errs.length,'কোনো ত্রুটি নেই',errs);await b.close()})();
