// অ্যাপ v442: নামের পাশের চিহ্নে চাপলে পরিচয়-লেখা ছোট থাকে ও চিহ্নের পাশে আসে
// চালান: node ux442.js [ছবির ফোল্ডার]
const open=require('./app.js'),O=process.argv[2];
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{const {b,p,errs}=await open('member'),w=t=>p.waitForTimeout(t),E=(f,a)=>p.evaluate(f,a);let r;
await E(()=>{tourEnd();tourStart=welcomeCheck=()=>{};['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());go('mem')});await w(600);
const tip=()=>E(()=>{const a=[...document.querySelectorAll('.rtip')];if(a.length!=1)return{n:a.length};const e=a[0],q=e.getBoundingClientRect(),c=getComputedStyle(e);return{n:1,x:q.left,y:q.top,r:q.right,b:q.bottom,w:q.width,h:q.height,p:c.position,o:+c.opacity,W:innerWidth,H:innerHeight}});
const good=(t,g)=>t.n==1&&t.h<44&&t.w<200&&t.p=='fixed'&&t.o>.9&&t.x>=0&&t.r<=t.W&&t.y>=0&&t.b<=t.H&&(Math.abs(t.b-g.y)<16||Math.abs(t.y-(g.y+g.height))<16);
for(const W of [320,412])for(const open_ of [0,1]){await p.setViewportSize({width:W,height:839});await E(o=>{MOP=new Set(o?[D.members[1][0]]:[]);render(1);scrollTo(0,0)},open_);await w(300);
for(const k of ['rbM','rbA','rbC']){const q=p.locator('#mls '+(open_?'.mc.on ':'')+'.mrb .rbg').first();await q.evaluate((e,k)=>{e.classList.remove('rbM','rbA','rbC');e.classList.add(k)},k);const m0=await E(()=>MOP.size);await q.click();await w(350);const g=await q.boundingBox();r=await tip();ok(good(r,g)&&m0==await E(()=>MOP.size),`${W}px ${open_?'খোলা কার্ড':'সারি'} ${k}: ছোট লেখা, চিহ্নের পাশে`,[r,g]);if(O&&k=='rbM'&&open_&&W==412)await p.screenshot({path:`${O}/t_412.png`})}}
await w(2500);r=await tip();ok(r.n==0,'২ সেকেন্ড পরে নিজে চলে যায়',r);
await E(()=>{go('me');scrollTo(0,0)});await w(700);const q=p.locator('#m .rbg').first();if(await q.count()){await q.click();await w(350);r=await tip();ok(good(r,await q.boundingBox()),'প্রোফাইলেও ঠিক',r)}
// কোনো ভাসমান লেখার ক্লাস v431-এর .bl-এর সঙ্গে না মেলে
r=await E(()=>[...document.querySelectorAll('.bl')].filter(e=>!e.parentElement.classList.contains('bld')).length);ok(!r,'বোতামের বাইরে .bl নেই',r);
ok(!errs.length,'JS ত্রুটি নেই',errs);await b.close()})();
