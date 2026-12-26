// v431: বোতামের ভেতরেই অপেক্ষা, টিক/ক্রস ও চাপার ঢেউ
const open=require('./app.js');let bad=0;const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)bad++};
async function T(rm){const Z=rm?' (কম নড়াচড়া)':'',{b,p,errs}=await open('admin',{rm:rm?'reduce':0});const E=(f,a)=>p.evaluate(f,a),w=n=>p.waitForTimeout(n);
 await E(()=>{tourEnd();['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());tourStart=welcomeCheck=()=>{};window.N=0;window.MS=700;window.FL='';window.SND=actSend;
  actSend=(a)=>{N++;return new Promise((k,x)=>setTimeout(()=>FL?x(new Error(FL)):api0('data').then(D=>k({ok:true,_d:D})),MS))}});
 const st=()=>E(()=>{const l=document.querySelector('.bl'),z=document.getElementById('busy');return{bl:l&&l.className+'|'+l.textContent,inb:z.classList.contains('inb'),busy:z.style.display,card:document.getElementById('bdn')?.className,N}});
 const yes=async()=>{await w(120);const y=p.locator('#uqy');if(await y.count())await y.click()};
 const box=h=>E(h=>{go('home');document.getElementById('m').innerHTML='<section class="card"><div class="frm2">'+h+'</div></section>';window.R1=window.R1||render;render=()=>{}},h);
 await box(`<div class="fb"><button class="b p" onclick="act('maint_set',{on:false})">সংরক্ষণ করুন</button></div>`);
 const B=p.locator('#m button').first();let g=await B.boundingBox();await B.click();await yes();await w(350);let r=await st(),g2=await B.boundingBox();
 ok(r.inb&&/সংরক্ষণ হচ্ছে/.test(r.bl)&&r.busy=='flex','বোতামে অপেক্ষা'+Z,r);ok(Math.abs(g.width-g2.width)<.6&&Math.abs(g.height-g2.height)<.6&&Math.abs(g.y-g2.y)<.6,'মাপ বদলায় না'+Z,[g,g2]);
 await p.mouse.click(g.x+20,g.y+10);await E(()=>document.querySelector('#m button').click());await w(50);r=await st();ok(r.N==1&&!await p.locator('#uq').count(),'চলাকালে আবার চাপলে দ্বিতীয়বার যায় না'+Z,r);
 await w(650);r=await st();ok(/bl ok/.test(r.bl)&&!r.card&&r.busy=='none','সফল: বোতামে টিক'+Z,r);await w(1100);r=await st();ok(!r.bl&&!await E(()=>document.querySelector('.bld,.blw,.blr,.rpr,.rpc')),'পরে বোতাম আগের মতো'+Z,r);
 await E(()=>{FL='কারণ'});await B.click();await yes();await w(1000);r=await st();ok(/bl no/.test(r.bl)&&await E(()=>/কারণ/.test(document.getElementById('toast').textContent)),'ব্যর্থ: লাল ক্রস ও কারণ'+Z,r);await w(1100);
 await E(()=>{document.getElementById('m').style.paddingTop=innerHeight-190+'px'});await B.click();await yes();await w(1000);r=await st();ok(r.card=='no'&&!r.bl,'বোতাম একদম নিচে থাকলে ফল মাঝের কার্ডে'+Z,r);await E(()=>{document.getElementById('m').style.paddingTop=''});await w(900);
 await E(()=>{FL='net'});await B.click();await yes();await w(1000);r=await st();ok(!r.bl&&!r.card,'নেটে ফল অজানা: টিক বা ক্রস নয়'+Z,r);await E(()=>{FL=''});
 // পাতা বদলে বোতাম হারালে মাঝের কার্ড
 await B.click();await yes();await w(250);await E(()=>{document.getElementById('m').innerHTML='<p>x</p>'});await w(330);r=await st();ok(!r.bl&&!r.inb&&r.busy=='flex','বোতাম হারালে মাঝের কার্ড দেখা যায়'+Z,r);await w(500);r=await st();ok(r.card=='ok','তখন টিকও মাঝে'+Z,r);await w(1000);
 // বোতাম ছাড়া (তালিকা বদল) শুরু হওয়া কাজ
 await box('<button class="b">অন্য</button><p id="q9">লেখা</p>');await p.click('#m .b');await p.click('#q9');await E(()=>{UQOK=Date.now();act('x',{})});await w(350);r=await st();ok(!r.bl&&!r.inb&&r.busy=='flex','বোতাম ছাড়া কাজে আগের কার্ডই থাকে'+Z,r);await w(1700);
 // ধীর নেটের বার্তা
 await box(`<button class="b p" onclick="act('pay_add',{})">পাঠান</button>`);await p.locator('#m button').click();await yes();await w(300);r=await st();ok(/পাঠানো হচ্ছে/.test(r.bl)&&/snd/.test(r.bl),'টাকার অনুরোধ: কাগজের উড়োজাহাজ'+Z,r);
 await E(()=>{document.querySelector('#busy .bzc>div:last-child').textContent=t('bz_re')});await w(60);r=await st();ok(!r.inb,'নেট ধীর হলে লম্বা বার্তা কার্ডে'+Z,r);await w(1700);
 // আসল পাতায় সব বোতাম: ঢেউ বা পরত বসলে মাপ/জায়গা বদলায় না
 await E(()=>{render=R1});const D=[];for(const t of['home','mem','me','pay','cash','inv','mon','admin','not','fund','rules','vote','bank','led']){await E(t=>go(t),t);await w(330);D.push(...await E(t=>{const o=[],q=e=>{const r=e.getBoundingClientRect();return[r.x,r.y,r.width,r.height].map(v=>Math.round(v*2)/2).join()};
  for(const b of document.querySelectorAll('#m button')){if(!b.checkVisibility()||b.offsetWidth<40)continue;const nx=b.nextElementSibling,k=[...b.children,...(nx?[nx]:[]),b],a=k.map(q).join('|'),r=b.getBoundingClientRect();b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:r.x+5,clientY:r.y+5,button:0}));const c=k.map(q).join('|');b.querySelectorAll('.rpc').forEach(e=>e.remove());b.classList.remove('rpr');blLay(b,'','<b class="bspin"></b><span>অপেক্ষা করুন…</span>');const d=k.map(q).join('|');blClr(b);if(a!=c||a!=d)o.push(t+' '+b.className+' '+b.textContent.trim().slice(0,20)+(a!=c?' ঢেউ':'')+(a!=d?' পরত':''))}return o},t))}
 ok(!D.length,'সব পাতার বোতামের মাপ ও জায়গা স্থির'+Z,D);
 // ঢেউ
 await E(()=>go('home'));await w(400);const h=await p.locator('.hhb').boundingBox();await p.mouse.move(h.x+20,h.y+15);await p.mouse.down();r=await E(()=>!!document.querySelector('.hhb .rpc'));ok(rm?!r:r,'চাপলে ঢেউ'+Z,r);await E(()=>dispatchEvent(new PointerEvent('pointercancel')));r=await E(()=>!!document.querySelector('.rpc'));ok(!r,'স্ক্রল শুরু হলে ঢেউ থামে'+Z,r);await p.mouse.move(2,300);await p.mouse.up();
 // ভুল পাসওয়ার্ড
 await E(()=>{logout&&logout(1);sbCall=()=>new Promise(k=>setTimeout(()=>k({ok:false,error:'wrong'}),300))});await w(400);await p.fill('#lu','a');await p.fill('#lp','b');await p.click('#lb');await w(200);
 r=await E(()=>{const b=document.getElementById('lb'),q=b.getBoundingClientRect();return[b.className,!!b.querySelector('.lgr'),document.getElementById('login').classList.contains('lw'),b.textContent,Math.round(q.height),b.disabled]});ok(/vfy/.test(r[0])&&r[1]&&r[2]&&/যাচাই/.test(r[3])&&r[5],'লগইন চাপলে বোতাম গোল ও অপেক্ষার লেখা'+Z,r);const H=r[4];
 await w(250);r=await E(()=>{const b=document.getElementById('lb');return[b.className,document.getElementById('le2').textContent,b.disabled]});ok((rm||/lbno/.test(r[0]))&&!/vfy/.test(r[0])&&r[1]&&!r[2],'ভুল পাসওয়ার্ড: কারণ ও লাল ক্রস, আবার চাপা যায়'+Z,r);
 await p.click('#lb');await w(100);r=await E(()=>document.getElementById('lb').className);ok(/vfy/.test(r)&&!/lbno/.test(r),'ক্রস থাকতেই আবার চাপলে নতুন করে শুরু'+Z,r);
 await w(1500);r=await E(()=>{const b=document.getElementById('lb');return[b.innerHTML,b.className,Math.round(b.getBoundingClientRect().height),document.getElementById('login').className]});ok(!/</.test(r[0])&&!/vfy|lbno/.test(r[1])&&r[2]==H&&!/lw/.test(r[3]),'পরে লগইন বোতাম আগের মতো'+Z,[r,H]);
 await E(()=>{sbCall=()=>Promise.reject(new Error('net'))});await p.click('#lb');await w(1300);r=await E(()=>[document.getElementById('lb').innerHTML,document.getElementById('le2').textContent,document.getElementById('lb').disabled]);ok(!/</.test(r[0])&&r[1]&&!r[2],'নেট না থাকলে আটকে থাকে না'+Z,r);
 ok(!errs.length,'পেজে কোনো ভুল নেই'+Z,errs);await b.close()}
Promise.all([T(false),T(true)]).then(()=>process.exit(bad?1:0));
