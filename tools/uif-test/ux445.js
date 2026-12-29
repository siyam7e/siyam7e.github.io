// অ্যাপ v445: বিনিয়োগ পাতায় "খাতভিত্তিক বিনিয়োগ" চার্ট নেই, বাকি সব আগের মতো
// চালান: node ux445.js [ছবির ফোল্ডার]
const open=require('./app.js'),O=process.argv[2];
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{const {b,p,errs}=await open('member'),E=(f,a)=>p.evaluate(f,a);let r;
await E(()=>{tourEnd();tourStart=welcomeCheck=()=>{};['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());go('inv')});await p.waitForTimeout(700);
for(const l of ['bn','en'])for(const W of [320,412]){await p.setViewportSize({width:W,height:839});r=await E(l=>{L=l;render(1);const m=document.getElementById('m');return{t:/খাতভিত্তিক|by sector|undefined/.test(m.innerText),svg:m.querySelectorAll('svg:not(.ico) rect').length,n:D.inv.length,all:D.inv.every(x=>m.innerText.includes(x[0])),pf:!!m.querySelector('.frt'),ox:document.documentElement.scrollWidth-innerWidth}},l);ok(!r.t&&!r.svg&&r.n&&r.all&&r.pf&&r.ox<=0,`${l} ${W}px: চার্ট নেই; সব বিনিয়োগ ও লাভের হিসাব আছে`,r)}
if(O){await E(()=>{L='bn';render(1);scrollTo(0,1e6)});await p.waitForTimeout(400);await p.screenshot({path:`${O}/i_412.png`})}
for(const t of ['fin','mon','home','mem']){await E(t=>go(t),t);await p.waitForTimeout(400)}
ok(!errs.length,'অন্য পাতাতেও JS ত্রুটি নেই',errs);await b.close()})();
