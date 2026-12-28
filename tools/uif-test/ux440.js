// অ্যাপ v440: ক্যাশিয়ারের "ক্যাশ জমা" ফর্মেও মাস অ্যাপ নিজে বসায়
// চালান: node ux440.js [ছবির ফোল্ডার]
const open=require('./app.js'),O=process.argv[2];
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{const {b,p,errs}=await open('admin'),sent=[],w=t=>p.waitForTimeout(t),E=(f,a)=>p.evaluate(f,a);let r;p.on('request',q=>{try{const d=JSON.parse(q.postData()||'{}');if(d.action=='pay_cash'||JSON.stringify(d).includes('pay_cash'))sent.push(d)}catch(e){}});
const at=d=>p.clock.setFixedTime(new Date(d+'T08:00:00Z'));await at('2026-08-03');
await E(()=>{tourEnd();tourStart=welcomeCheck=()=>{};['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());D.pay=[];D.arr=[];D.fines=[];
window.N=D.members.filter(m=>!m[3]).map(m=>m[0]);window.paid=(j,n)=>{const m=D.members.find(x=>x[0]==N[j]);m[2]=m[2].map((_,k)=>k<n?tex(m,k)/1000:0);m.sp=m[2].map(()=>0)};
N.forEach((_,j)=>paid(j,[7,8,6,12][j]??7));CTAB='cin';go('cash')});await w(500);
const pick=j=>E(async j=>{const s=document.getElementById('k_who');s.value=N[j];s.dispatchEvent(new Event('change'));await new Promise(q=>setTimeout(q,80));const g=i=>document.getElementById(i);return{mn:g('k_mn')?.textContent,mh:g('k_mh')?.textContent,v:g('k_m').value,a:+fv('k_a'),e:payAmt('k',N[j]).e,grid:document.querySelectorAll('.mgc').length,dis:g('k_send').disabled,box:g('k_av').closest('.fl').offsetHeight,pk:!!document.querySelector('#k_mw .pkb'),ox:document.documentElement.scrollWidth>innerWidth||[...document.querySelectorAll('#k_mw .pamt,#k_mw .pamt b')].some(e=>e.scrollWidth>e.clientWidth+1)}},j);
const shot=async n=>{if(O){await p.setViewportSize({width:412,height:839});await w(400);await p.screenshot({path:`${O}/k_${n}.png`})}};
r=await pick(0);ok(r.mn=='আগস্ট'&&r.mh=='এ মাস'&&r.v=='m:7'&&r.a>0&&r.a==r.e&&!r.grid&&!r.dis,'এ মাস বাকি: এ মাস বসে',r);await shot('now');

r=await pick(1);ok(r.mn=='সেপ্টেম্বর'&&r.mh=='অগ্রিম'&&r.v=='m:8'&&r.a==r.e,'এ মাস দেওয়া: পরের মাস অগ্রিম',r);
r=await pick(3);ok(/সব মাসের চাঁদা দেওয়া/.test(r.mn)&&r.dis&&!r.a&&!r.box,'সব মাস দেওয়া: তা বলে, টাকার ঘর নেই, বোতাম বন্ধ',r);await shot('done');
r=await pick(0);ok(r.mn=='আগস্ট'&&r.box>30&&!r.dis,'আবার অন্য সদস্য বাছলে ঘর ফিরে আসে',r);
await at('2026-08-20');r=await pick(2);ok(r.pk&&r.v=='all'&&r.a==r.e&&!r.box,'বকেয়া থাকলে সব একসাথে',r);
await at('2026-08-03');for(const l of ['bn','en'])for(const W of [320,360,412]){await p.setViewportSize({width:W,height:640});await E(l=>{L=l;render(1)},l);await w(150);const a=[await pick(0),await pick(3)];ok(!a.some(x=>x.ox),`${l} ${W}px: কিছু কাটা নেই`,a)}
await E(()=>{L='bn';render(1)});await w(150);r=await pick(0);{const am=r.a;await E(()=>{cashPay()});await w(300);await p.click('#uqy');await w(700);const j=JSON.stringify(sent[0]||{});ok(sent.length==1&&/"month":7[,}]/.test(j)&&j.includes('"type":"contrib"')&&j.includes('"amount":'+am),'জমা করলে ঠিক মাস ও টাকা যায়',sent)}
ok(!errs.length,'JS ত্রুটি নেই',errs);await b.close()})();
