// অ্যাপ v443: সদস্য তালিকায় প্রতি সদস্য আলাদা কার্ড
// চালান: node ux443.js [ছবির ফোল্ডার]
const open=require('./app.js'),O=process.argv[2];
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{const {b,p,errs}=await open('member'),w=t=>p.waitForTimeout(t),E=(f,a)=>p.evaluate(f,a);let r;
await E(()=>{tourEnd();tourStart=welcomeCheck=()=>{};['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());D.members.forEach((m,i)=>{m[2]=m[2].map((_,k)=>k<([1,3].includes(i)?1:12)?tex(m,k)/1000:0);m.sp=m[2].map(()=>0)});D.pay=[];D.arr=[];D.fines=[1,3].map(i=>[D.members[i][0],400,'due','ডিসে','']);go('mem')});await w(600);
for(const l of ['bn','en'])for(const W of [320,360,412]){await p.setViewportSize({width:W,height:839});await E(l=>{L=l;MOP.clear();render(1);scrollTo(0,0)},l);await w(300);
r=await E(()=>{const c=[...document.querySelectorAll('#mls .mc')],q=c.map(e=>e.getBoundingClientRect()),st=status();return{gap:q.slice(1).map((x,i)=>Math.round(x.top-q[i].bottom)),h:q.map(x=>Math.round(x.height)),col:c.filter(e=>{const x=st.find(z=>z.n==e.dataset.n);return e.classList.contains('mdu')!=(!x.off&&(x.d<0||fDue(x.n)>0))}).length,n:c.filter(e=>e.classList.contains('mdu')).length,ox:document.documentElement.scrollWidth-innerWidth,cut:c.filter(e=>{const n=e.querySelector('.mn'),s=e.querySelector('.mst'),i=e.querySelector('.midb');return i.scrollWidth>i.clientWidth+1||s&&n.getBoundingClientRect().right>s.getBoundingClientRect().left+1}).map(e=>e.innerText)}});
ok(r.gap.every(x=>x>=9&&x<=11),`${l} ${W}px: প্রতি কার্ডের মাঝে সমান ফাঁকা`,r);ok(Math.max(...r.h)-Math.min(...r.h)<=2,`${l} ${W}px: সব কার্ড সমান উঁচু`,r.h);ok(!r.col&&r.n==2,`${l} ${W}px: শুধু বাকি থাকা সদস্যে লাল আভা`,r);ok(r.ox<=0&&!r.cut.length,`${l} ${W}px: কিছু কাটা নেই`,r.cut);
if(O&&l=='bn'&&W!=360){await E(()=>scrollTo(0,150));await w(300);await p.screenshot({path:`${O}/c_${W}.png`})}}
await p.setViewportSize({width:412,height:839});await E(()=>{L='bn';MOP=new Set([D.members[1][0]]);render(1);const e=document.querySelector('#mls .mc.on');scrollTo(0,e.getBoundingClientRect().top+scrollY-190)});await w(400);if(O)await p.screenshot({path:`${O}/c_on.png`});
ok(!errs.length,'JS ত্রুটি নেই',errs);await b.close()})();
