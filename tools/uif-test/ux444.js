// অ্যাপ v444: বকেয়ার তালিকা মাস ধরে (একই মাসের চাঁদা + জরিমানা এক লাইনে)
// চালান: node ux444.js [ছবির ফোল্ডার]
const open=require('./app.js'),O=process.argv[2];
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const PREP=()=>{tourEnd();tourStart=welcomeCheck=()=>{};['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());
window.setD=(n,from,fines,arr)=>{const m=D.members.find(x=>x[0]==n);m[2]=m[2].map((_,k)=>k<from?tex(m,k)/1000:0);m.sp=m[2].map(()=>0);D.pay=[];D.arr=arr.map(a=>[n,a[1],'due',a[0]]);D.fines=fines.map(a=>[n,a[1],'due',a[0],''])};
window.rows=s=>[...document.querySelectorAll(s+' .pkm')].map(e=>[e.querySelector('span').firstChild.textContent,e.querySelector('small').textContent.replace(/\u00a0/g,' '),+e.querySelector('b').textContent.replace(/\D/g,'')])};
(async()=>{const T=new Date('2026-12-28T08:00:00Z');let {b,p,errs}=await open('member');const E=(f,a)=>p.evaluate(f,a),w=t=>p.waitForTimeout(t);let r;
await p.clock.setFixedTime(T);await E(PREP);
await E(()=>{setD(USER.name,10,[['অক্টো',400],['নভে',400],['নভে ২০২৫',300]],[['নভে ২০২৫',3000],['ডিসে ২০২৫',2000]]);goPay('f')});await w(800);
r=await E(()=>({r:rows('#p_mw'),pk:pkC(USER.name),a:+fv('p_a')}));const sum=r.r.reduce((a,x)=>a+x[2],0);
ok(r.r.map(x=>x[0]).join()=='নভেম্বর ২০২৫,ডিসেম্বর ২০২৫,অক্টোবর,নভেম্বর,ডিসেম্বর','পুরোনো মাস আগে, প্রতি মাস এক লাইনে',r.r);
ok(/চাঁদা 3,000 ৳ \+ জরিমানা 300 ৳/.test(r.r[0][1])&&r.r[0][2]==3300&&r.r[2][1]=='জরিমানা'&&r.r[4][1]=='চাঁদা','ভাগ ঠিক: আগের বছর, শুধু জরিমানা, শুধু চাঁদা',r.r);
ok(sum==r.a&&sum==r.pk.reduce((a,x)=>a+x.amt,0)&&r.pk.length==7,'লাইনের যোগফল = মোট = সার্ভারের ভাগগুলোর যোগ',[sum,r]);
await p.fill('#p_l4','1234');await p.click('#p_send');await w(400);r=await E(()=>({n:rows('#uq').length,s:rows('#uq').reduce((a,x)=>a+x[2],0)}));ok(r.n==5&&r.s==sum,'নিশ্চিত করার জানালায় একই তালিকা',r);if(O){await p.setViewportSize({width:412,height:900});await w(300);await p.screenshot({path:`${O}/g_ask.png`})}
await E(()=>document.getElementById('uq')?.remove());await E(()=>{PT='w';render(1)});await w(300);r=await E(()=>({t:document.querySelector('.dmd summary').textContent,n:rows('.dmd').length}));ok(/৫ মাসের বকেয়া/.test(r.t)&&r.n==5,'"টাকা পাঠান" পাতায় মাসের সংখ্যা ও তালিকা',r);
await E(()=>{setD(USER.name,11,[['ডিসে',400]],[]);PT='w';render(1)});r=await E(()=>[!!document.querySelector('.dmd'),document.querySelector('.dms').textContent.replace(/\u00a0/g,' ')]);ok(!r[0]&&/^ডিসেম্বর · চাঁদা [\d,]+ ৳ \+ জরিমানা 400 ৳$/.test(r[1]),'এক মাস হলে না খুলেই পুরো হিসাব',r);await E(()=>{setD(USER.name,12,[['ডিসে',400]],[]);PT='w';render(1)});r=await E(()=>document.querySelector('.dms').textContent);ok(r=='ডিসেম্বর · জরিমানা','শুধু জরিমানা হলে মাসসহ লেখা',r);
for(const l of ['bn','en'])for(const W of [320,360,412]){await p.setViewportSize({width:W,height:900});await E(l=>{L=l;setD(USER.name,11,[['ডিসে',12000]],[]);PT='w';render(1)},l);r=await E(()=>[document.documentElement.scrollWidth-innerWidth,document.querySelector('.dms').scrollWidth-document.querySelector('.dms').clientWidth]);ok(r[0]<=0&&r[1]<=1,`${l} ${W}px: "টাকা পাঠান" কার্ড ঠিক`,r);await E(l=>{L=l;setD(USER.name,0,[['নভে ২০২৫',12000]],[['নভে ২০২৫',13000]]);PT='f';render(1)},l);await w(250);r=await E(()=>[document.documentElement.scrollWidth-innerWidth,[...document.querySelectorAll('.pkm,.pkm span,.pkm small,.pkm b')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).length,Math.min(...[...document.querySelectorAll('.pkm small')].map(e=>parseFloat(getComputedStyle(e).fontSize)*.92))]);ok(r[0]<=0&&!r[1]&&r[2]>=13,`${l} ${W}px: বড় অঙ্কেও কিছু কাটা নেই, লেখা ১৩px+`,r)}
ok(!errs.length,'সদস্য: JS ত্রুটি নেই',errs);await b.close();
({b,p,errs}=await open('admin'));const F=(f,a)=>p.evaluate(f,a);await p.clock.setFixedTime(T);await F(PREP);
await F(()=>{window.Q=D.members.find(m=>!m[3])[0];setD(Q,10,[['নভে',400]],[]);CTAB='cin';go('cash')});await p.waitForTimeout(500);await F(()=>{const s=document.getElementById('k_who');s.value=Q;s.dispatchEvent(new Event('change'))});await p.waitForTimeout(200);
r=await F(()=>({r:rows('#k_mw'),a:+fv('k_a')}));ok(r.r.length==2&&r.r.reduce((a,x)=>a+x[2],0)==r.a,'ক্যাশিয়ারের ফর্মেও মাস ধরে, মোট মেলে',r);
await F(()=>{cashPay()});await p.waitForTimeout(400);r=await F(()=>document.getElementById('uq').innerText.replace(/\u00a0/g,' '));ok(/• নভেম্বর — [\d,]+ ৳ \(চাঁদা [\d,]+ ৳ \+ জরিমানা 400 ৳\)/.test(r),'ক্যাশিয়ারের নিশ্চিত প্রশ্নেও মাস ধরে',r);
ok(!errs.length,'ক্যাশিয়ার: JS ত্রুটি নেই',errs);await b.close()})();
