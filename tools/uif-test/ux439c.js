// অ্যাপ v439: তথ্য দেওয়ার ফর্মে মাস অ্যাপ নিজে বসায়
// চালান: node ux439c.js [ছবির ফোল্ডার]
const open=require('./app.js'),O=process.argv[2];
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{const {b,p,errs}=await open('member'),w=t=>p.waitForTimeout(t),E=(f,a)=>p.evaluate(f,a);let r;
await E(()=>{tourEnd();tourStart=welcomeCheck=()=>{};['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());D.pay=[];D.arr=[];D.fines=[];
window.paid=n=>{const m=D.members.find(x=>x[0]==USER.name);m[2]=m[2].map((_,k)=>k<n?tex(m,k)/1000:0);m.sp=m[2].map(()=>0)};
window.st=()=>new Promise(q=>{PT='f';if(tab!='pay')goPay('f');else render(1);setTimeout(()=>q({mn:document.getElementById('p_mn')?.textContent,mh:document.getElementById('p_mh')?.textContent,v:document.getElementById('p_m')?.value,a:+fv('p_a'),grid:document.querySelectorAll('.mgc').length,dis:document.getElementById('p_send')?.disabled,done:document.querySelector('.pyd')?.innerText,pk:!!document.querySelector('.pkb')}),150)})});
const at=d=>p.clock.setFixedTime(new Date(d+'T08:00:00Z')),ex=i=>E(i=>tex(D.members.find(x=>x[0]==USER.name),i),i),shot=async n=>{if(O){await p.setViewportSize({width:412,height:839});await w(500);await p.screenshot({path:`${O}/f_${n}.png`})}};
await at('2026-08-03');await E(()=>paid(7));r=await E(()=>st());ok(r.mn=='আগস্ট'&&r.mh=='এ মাস'&&r.v=='m:7'&&r.a==await ex(7)&&!r.grid&&!r.dis,'এ মাস বাকি: এ মাস ও ঠিক টাকা বসে, ছক নেই',r);await shot('now');
await E(()=>paid(8));r=await E(()=>st());ok(r.mn=='সেপ্টেম্বর'&&r.mh=='অগ্রিম'&&r.v=='m:8'&&r.a==await ex(8),'এ মাস দেওয়া: পরের মাস অগ্রিম',r);
await E(()=>{D.pay=[{id:'q',m:USER.name,st:'p',type:'চাঁদা',mon:MN[8],amt:monLeft(USER.name,8).e,at:'',date:'03-08-2026',meth:'বিকাশ'}]});r=await E(()=>st());ok(r.mn=='অক্টোবর'&&r.v=='m:9','অপেক্ষায় থাকা মাস বাদ দিয়ে তার পরেরটি',r);await E(()=>{D.pay=[]});
await at('2026-08-20');await E(()=>paid(6));r=await E(()=>st());ok(r.pk&&!r.mn&&r.v=='all'&&r.a==await ex(6)+await ex(7),'বকেয়া থাকলে আগের মতো সব একসাথে',r);
await at('2026-12-28');await E(()=>paid(12));r=await E(()=>st());ok(/সব মাসের চাঁদা দেওয়া/.test(r.done)&&r.dis===undefined,'সব মাস দেওয়া: ফর্মের বদলে সহজ বার্তা',r);await shot('done');
for(const l of ['bn','en'])for(const W of [320,360,412]){await p.setViewportSize({width:W,height:640});r=[];for(const n of [12,8]){await at(n==12?'2026-12-28':'2026-08-03');await E(([l,n])=>{L=l;paid(n);return st()},[l,n]);r.push(await E(()=>[document.documentElement.scrollWidth-innerWidth,...[...document.querySelectorAll('.pamt,.pyd,.pyd *')].filter(e=>e.scrollWidth>e.clientWidth+1&&e.clientWidth).map(e=>e.className)]))}ok(r.every(x=>x[0]<=0&&x.length==1),`${l} ${W}px: কিছু কাটা নেই`,r)}
await E(()=>{L='bn'});await at('2026-12-28');await E(()=>{paid(11);D.pay=[{id:'q',m:USER.name,st:'p',type:'চাঁদা',mon:MN[11],amt:monLeft(USER.name,11).e,at:'',date:'03-08-2026',meth:'বিকাশ'}]});r=await E(()=>st());ok(/যাচাইয়ের অপেক্ষায়/.test(r.done),'শেষ মাসটি অপেক্ষায় থাকলে তা বলে',r);await p.click('.pyd .b');await w(400);r=await E(()=>PT);ok(r=='r','বোতাম অবস্থা দেখায়',r);
await E(()=>{D.pay=[];paid(12);const m=D.members.find(x=>x[0]==USER.name);m[3]=1;D.fines=[[USER.name,500,'due',MN[9],98]]});r=await E(()=>st());ok(r.grid>0&&!r.done,'নিষ্ক্রিয় সদস্যের জরিমানা দেওয়ার পথ থাকে',r);
ok(!errs.length,'JS ত্রুটি নেই',errs);await b.close()})();
