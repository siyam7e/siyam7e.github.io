// অ্যাপ v450: মেয়াদ পেরোনো বিনিয়োগ অ্যাডমিনের হোমে, বাংলায় শেয়ার ও আইডি, বড় টুল বোতাম
// চালান: node ux450.js [ছবির ফোল্ডার]
const open=require('./app.js'),O=process.argv[2];
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const clr=()=>['uq','vpop','npp','iosp','hmv','hs','gqv'].forEach(i=>document.getElementById(i)?.remove());
const one=async role=>{const {b,p,errs}=await open(role),E=(f,a)=>p.evaluate(f,a),w=t=>p.waitForTimeout(t),N=role+': ';let r;
const sh=async n=>{if(O){await w(600);await E(clr);await p.screenshot({path:`${O}/${role}-${n}.png`})}};
await E(()=>{tourEnd();tourStart=welcomeCheck=()=>{};const d=new Date(Date.now()-5*864e5),z=n=>String(n).padStart(2,'0');D.inv[1][8]=`${z(d.getDate())}-${z(d.getMonth()+1)}-${d.getFullYear()}`;const e=new Date(Date.now()+90*864e5);D.inv[0][8]=`${z(e.getDate())}-${z(e.getMonth()+1)}-${e.getFullYear()}`;go('home');render(1)});await w(400);await E(clr);await sh('home');
const row=()=>E(()=>{const e=[...document.querySelectorAll('.atr')].find(x=>/বিনিয়োগের মেয়াদ/.test(x.innerText));return e?e.innerText.replace(/\s+/g,' '):''});
r=await row();
if(role=='admin'){ok(/১টি/.test(r),N+'হোমে "বিনিয়োগের মেয়াদ শেষ" ১টি',r);
r=await E(()=>document.querySelectorAll('.atr').length);ok(r<=4,N+'সারি বাড়েনি, হোম এক পর্দায়',r);
await p.click('.atr:first-child');await w(500);r=await E(()=>({tab,on:[...document.querySelectorAll('.ivr.on')].map(x=>x.innerText.includes(D.inv[1][0])),y:document.querySelector('.ivr.on').getBoundingClientRect()}));ok(r.tab=='inv'&&r.on.length==1&&r.on[0]&&r.y.top>40&&r.y.top<700,N+'চাপলে ওই বিনিয়োগ খোলা অবস্থায় দেখায়',r);await sh('inv');
await E(()=>{window._o=D.inv[1][9];D.inv[1][9]='ফেরত ০১-১২-২০২৬';go('home')});await w(200);r=await row();ok(!r,N+'ফেরত হলে সারি থাকে না',r);
await E(()=>{D.inv[1][9]='';D.inv[1][8]='';render(1)});r=await row();ok(!r,N+'মেয়াদ না থাকলে সারি থাকে না',r);
for(const W of [412,360,320])for(const l of ['bn','en']){await p.setViewportSize({width:W,height:839});const bad=[];for(const u of ['acc','mem','not','set','sys']){await E(([u,l])=>{L=l;go('admin');ATAB=u;render(1);document.querySelectorAll('#m details').forEach(d=>d.open=true);document.querySelectorAll('.afb').forEach(e=>{e.classList.add('on');e.inert=false})},[u,l]);await w(150);
const q=await E(()=>({ox:document.documentElement.scrollWidth-innerWidth,sm:[...document.querySelectorAll('#m .tb')].filter(e=>e.offsetWidth&&(e.offsetWidth<44||e.offsetHeight<44)).length,ov:[...document.querySelectorAll('#m .tools')].filter(e=>{const f=e.parentNode.querySelector('.frm');return e.offsetWidth&&(e.getBoundingClientRect().right>innerWidth-8||(f&&f.offsetWidth<90))}).length,ids:document.getElementById('m').innerText.match(/UIF-\d+ ·|\d+ শেয়ার/g)}));if(q.ox>0||q.sm||q.ov||(u=='mem'&&q.ids))bad.push([u,q])}ok(!bad.length,N+`${W}px ${l}: টুল বোতাম ৪৪px, কিছু চাপে না`,bad)}
await p.setViewportSize({width:412,height:839});await E(()=>{L='bn';go('admin');ATAB='acc';render(1);scrollTo(0,520)});await sh('acc');await E(()=>{ATAB='mem';render(1);document.querySelectorAll('.afb').forEach(e=>{e.classList.add('on');e.inert=false});const e=[...document.querySelectorAll('.tools')].find(x=>/আইডি/.test(x.parentNode.innerText));scrollTo(0,e.getBoundingClientRect().top+scrollY-200)});await sh('mem')}
else{ok(!r,N+'সদস্য এই সারি দেখেন না',r);for(const W of [412,360,320])for(const l of ['bn','en']){await p.setViewportSize({width:W,height:839});await E(l=>{L=l;go('mem')},l);await w(250);r=await E(()=>({t:[...document.querySelectorAll('.midb')].slice(0,3).map(e=>e.innerText.replace(/\s+/g,' ').trim()),cut:[...document.querySelectorAll('.mrb')].filter(e=>e.scrollWidth>e.clientWidth+1).length,two:[...document.querySelectorAll('.midb')].filter(e=>e.offsetHeight>26).length,ox:document.documentElement.scrollWidth-innerWidth}));
ok(!r.cut&&r.ox<=0&&!r.two&&(l=='bn'?r.t.every(x=>/^আইডি [০-৯]+ ?\| ?[০-৯]+ শেয়ার$/.test(x)):r.t.every(x=>/^ID \d+ ?\| ?\d+ Shares?$/.test(x))),N+`${W}px ${l}: আইডি ও শেয়ার এক লাইনে`,r)}
await p.setViewportSize({width:412,height:839});await E(()=>{L='bn';go('mem')});await sh('mem')}
ok(!errs.length,N+'কোনো ত্রুটি নেই',errs);await b.close()};
Promise.all([one('admin'),one('member')]);
