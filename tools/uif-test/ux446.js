// অ্যাপ v446: বাকি না থাকলে "টাকা পাঠান" পাতায় শেষ জমা ও পরের চাঁদা
// চালান: node ux446.js [ছবির ফোল্ডার]
const open=require('./app.js'),O=process.argv[2];
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{const {b,p,errs}=await open('member'),E=(f,a)=>p.evaluate(f,a);let r;
const day=d=>p.clock.setFixedTime(new Date(d+'T08:00:00Z'));await day('2026-12-28');
await E(()=>{tourEnd();tourStart=welcomeCheck=()=>{};['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());
const n=USER.name,m=()=>D.members.find(x=>x[0]==n);
window.setP=(upto,pay)=>{const q=m();q[2]=q[2].map((_,k)=>k<=upto?tex(q,k)/1000:0);q.sp=q[2].map(()=>0);D.arr=[];D.fines=[];D.pay=pay.map((x,i)=>Object.assign({id:'t'+i,m:n,st:'a',type:'চাঁদা',at:'',meth:'বিকাশ'},x))};
window.see=()=>{PT='w';go('pay');PT='w';render(1);scrollTo(0,0);const N=e=>e?e.innerText.replace(/\u00a0/g,' ').replace(/\s*\n+\s*/g,'|').trim():'';return[...document.querySelectorAll('.dmr')].map(N)};
window.A=i=>tex(m(),i);window.SH=m()[5][11]});
const F=n=>Number(n).toLocaleString('en-IN')+' ৳';
const dec=await E(()=>A(11)),sh=await E(()=>SH);
r=await E(()=>{setP(11,[{mon:MN[11],amt:A(11),date:'03-12-2026'}]);return see()});await p.waitForTimeout(300);
ok(r.length==2&&/^শেষ জমা\|ডিসেম্বর · চাঁদা\|৩ ডিসেম্বর ২০২৬\|/.test(r[0])&&r[0].endsWith(F(dec)),'শেষ জমা: মাস, তারিখ, টাকা',r);
ok(r[1]=='পরের চাঁদা|জানুয়ারি ২০২৭|শেষ তারিখ: ৫ জানুয়ারি|'+F(sh*4000),'পরের চাঁদা: নতুন বছরের হারে',[r,sh]);
if(O)await p.screenshot({path:O+'/n_dec.png'});
r=await E(()=>{SET.spr=[{r:4000,f:'2026-12',t:'2026-12'}];const x=see();delete SET.spr;return x});ok(/জানুয়ারি ২০২৭/.test(r[1])&&!/৳/.test(r[1]),'নতুন বছরের হার না থাকলে টাকা দেখায় না',r);
await day('2027-01-02');r=await E(()=>see());ok(/নতুন বছর চালু হলে/.test(r[1]),'বছর বন্ধ না হলে জানুয়ারিতে আলাদা কথা',r);
await day('2026-10-20');
r=await E(()=>{setP(9,[{mon:MN[9],amt:A(9),date:'02-10-2026',g:'a',id:'a'},{mon:MN[8],amt:A(8),date:'02-10-2026',g:'a',id:'b'}]);return[see(),A(8)+A(9),A(10)]});
ok(/২ মাসের টাকা একসাথে/.test(r[0][0])&&r[0][0].endsWith(F(r[1]))&&/^পরের চাঁদা\|নভেম্বর\|শেষ তারিখ: ৫ নভেম্বর\|/.test(r[0][1])&&r[0][1].endsWith(F(r[2])),'একসাথে দেওয়া টাকা; পরের মাস নভেম্বর',r);
r=await E(()=>{setP(9,[{mon:MN[8],amt:A(8),date:'02-09-2026'}]);return see()});ok(/অক্টোবর · চাঁদা/.test(r[0])&&!/২০২৬/.test(r[0]),'হাতে তোলা মাস থাকলে পুরোনো টাকাকে শেষ বলে না',r);
r=await E(()=>{setP(9,[{mon:MN[9],amt:A(9),date:'02-10-2026'},{mon:MN[9],type:'জরিমানা',amt:400,date:'03-10-2026',st:'r'}]);return see()});ok(/অক্টোবর · চাঁদা/.test(r[0]),'বাতিল হওয়া টাকা ধরে না',r);
r=await E(()=>{setP(8,[{mon:MN[9],amt:A(9),date:'20-10-2026',st:'p'},{mon:MN[8],amt:A(8),date:'02-09-2026'}]);return[see(),document.querySelector('.dmt').innerText]});ok(/অপেক্ষায়/.test(r[1])&&/সেপ্টেম্বর/.test(r[0][0])&&/নভেম্বর/.test(r[0][1]),'যাচাইয়ের অপেক্ষায় থাকলেও ঠিক',r);
if(O){await p.waitForTimeout(300);await p.screenshot({path:O+'/n_pend.png'})}
r=await E(()=>{setP(-1,[]);return[see(),!!document.querySelector('.dma')]});ok(!r[0].length&&r[1],'বাকি থাকলে কার্ড আগের মতো',r);
for(const l of ['bn','en'])for(const W of [320,360,412]){await p.setViewportSize({width:W,height:900});r=await E(l=>{L=l;setP(9,[{mon:MN[8],amt:123400,date:'02-10-2026',g:'a',id:'a'},{mon:MN[8],type:'জরিমানা',amt:400,date:'02-10-2026',g:'a',id:'b'},{mon:MN[9],amt:1,date:''}].reverse().slice(1));const m=D.members.find(x=>x[0]==USER.name);m[2][9]=0;D.pay.push({id:'z',m:USER.name,st:'p',type:'চাঁদা',mon:MN[9],amt:A(9),date:''});const x=see(),z=.92;return{x,ox:document.documentElement.scrollWidth-innerWidth,cut:[...document.querySelectorAll('.dml *')].filter(e=>e.scrollWidth>e.clientWidth+1).length,px:Math.min(...[...document.querySelectorAll('.dml *')].map(e=>parseFloat(getComputedStyle(e).fontSize)*z)),bad:/undefined|NaN/.test(x.join())}},l);ok(r.x.length==2&&r.ox<=0&&!r.cut&&r.px>=13&&!r.bad,`${l} ${W}px: বড় অঙ্কেও কিছু কাটা নেই, লেখা ১৩px+`,r);if(O&&l=='bn'&&W==320){await p.waitForTimeout(300);await p.screenshot({path:O+'/n_320.png'})}}
ok(!errs.length,'JS ত্রুটি নেই',errs);await b.close()})();
