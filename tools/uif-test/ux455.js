// v455: ফোনে আগের তথ্য (uif_cache) জমা থাকা অবস্থায় খোলা — পাতা কখনো ফাঁকা থাকে না; আঁকায় ভুল হলেও না
const open=require('./app.js');const ok=(c,m)=>{console.log((c?'✓ ':'✗ ')+m);if(!c)process.exitCode=1};
(async()=>{await Promise.all(['member','admin'].map(async role=>{const {b,p,errs}=await open(role);
const st=()=>p.evaluate(()=>{const m=document.getElementById('m'),h=document.querySelector('.top');return{c:!!localStorage.getItem('uif_cache'),rdy:document.documentElement.classList.contains('rdy'),vis:getComputedStyle(m).visibility+getComputedStyle(h).visibility,len:m.textContent.trim().length,name:!!m.querySelector('.hhg')&&m.textContent.includes(USER.name.trim()),u:window.__uifOK}});
for(let i=1;i<=3;i++){errs.length=0;await p.reload();await p.waitForTimeout(i==2?300:1800);const s=await st();ok(s.c&&s.rdy&&s.vis=='visiblevisible'&&s.len>200&&s.name&&s.u==1&&!errs.length,role+' জমা তথ্য নিয়ে '+i+' নম্বর বার খোলা '+JSON.stringify(s)+errs)}
await p.evaluate(()=>{const c=JSON.parse(localStorage.getItem('uif_cache'));c.d.Contributions=[{x:1}];c.d.Notifs=5;localStorage.setItem('uif_cache',JSON.stringify(c))});await p.reload();await p.waitForTimeout(1800);const s=await st();ok(s.rdy&&s.vis=='visiblevisible'&&s.len>200&&s.name,role+' জমা তথ্য নষ্ট হলেও নতুন তথ্যে খোলে '+JSON.stringify(s));
await b.close()}))})()
