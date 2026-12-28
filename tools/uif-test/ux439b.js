// অ্যাপ v439: সদস্য কার্ড ও প্রোফাইলে ১২ মাসের সমান ঘর
// চালান: node ux439b.js [ছবির ফোল্ডার]
const open=require('./app.js'),O=process.argv[2];
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{const {b,p,errs}=await open('member'),w=t=>p.waitForTimeout(t),E=(f,a)=>p.evaluate(f,a);let r;
await E(()=>{tourEnd();tourStart=welcomeCheck=()=>{};['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());
const full=(m,n=12)=>{m[2]=m[2].map((_,k)=>k<n?tex(m,k)/1000:0);m.sp=m[2].map(()=>0)};D.members.forEach((m,i)=>full(m,[12,12,10][i%3]));D.pay=[];D.arr=[];D.fines=[]});
const chk=()=>E(()=>{const o=[];status().forEach(x=>{const m=D.members.find(q=>q[0]==x.n),d=document.createElement('div');MOP.add(x.n);d.innerHTML=memCard(x);const c=[...d.querySelectorAll('.mgd li')];if(c.length!=12)o.push([x.n,c.length]);c.forEach((e,i)=>{const v=tpd(m,i),q=tex(m,i),z=i<=curM()&&v<q&&!(x.off&&!v)?'no':v?'ok':'fu';if(e.className!=z)o.push([x.n,i,e.className,z])});const N=c.filter(e=>e.className=='no').length;if(!!N!=(x.d<0))o.push([x.n,'মোট',N,x.d])});MOP.clear();return o});
r=await chk();ok(!r.length,'প্রতি মাসের চিহ্ন হিসাবের সঙ্গে মেলে (ডিসেম্বর)',r);
await p.clock.setFixedTime(new Date('2026-08-20T08:00:00Z'));r=await E(()=>{D.members.forEach(m=>{m[2]=m[2].map((v,k)=>k<=7?v:0)});const m=D.members[0],x=status().find(z=>z.n==m[0]);MOP.add(x.n);const d=document.createElement('div');d.innerHTML=memCard(x);MOP.clear();return[...d.querySelectorAll('.mgd li')].map(e=>e.className).join()});ok(r=='ok,ok,ok,ok,ok,ok,ok,ok,fu,fu,fu,fu','আগস্টে: ৮টি জমা, সামনের ৪ মাস ফাঁকা',r);
await p.clock.setFixedTime(new Date('2026-12-28T08:00:00Z'));await E(()=>D.members.forEach((m,i)=>{m[2]=m[2].map((_,k)=>k<[12,12,10][i%3]?tex(m,k)/1000:0)}));
for(const l of ['bn','en'])for(const W of [320,360,412]){await p.setViewportSize({width:W,height:W==320?568:839});for(const g of ['mem','me']){await E(([l,g])=>{L=l;go(g);MOP=new Set([D.members[2][0]]);render(1)},[l,g]);await w(300);
r=await E(()=>{const c=[...document.querySelectorAll('.mgd li')],h=document.querySelector('.mgh');return[c.length,new Set(c.map(e=>Math.round(e.getBoundingClientRect().width))).size==1,new Set(c.map(e=>e.offsetHeight)).size==1,c.every(e=>e.scrollWidth<=e.clientWidth),h.scrollWidth<=h.clientWidth,document.documentElement.scrollWidth<=innerWidth,!document.querySelector('.lgd')]});ok(r[0]==12&&r.slice(1).every(Boolean),`${l} ${g} ${W}px: ১২টি সমান ঘর, কিছু কাটা নেই`,r);
if(O&&l=='bn'&&W!=360){await E(()=>{const e=document.querySelector('.mbd');if(e)scrollTo(0,e.getBoundingClientRect().top+scrollY-200)});await w(300);await p.screenshot({path:`${O}/m_${g}${W}.png`})}}}
r=await E(()=>{L='bn';const d=document.createElement('div');d.innerHTML=mock('mmine');return d.querySelectorAll('.mgd li').length});ok(r==12,'সাহায্যের ছবিতেও একই ১২ ঘর',r);
ok(!errs.length,'JS ত্রুটি নেই',errs);await b.close()})();
