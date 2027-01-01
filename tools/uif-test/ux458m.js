// v458: মেনুতে আঙুল ওপর-নিচে বা কোনাকুনি টানলে শুধু স্ক্রল, স্পষ্ট বাঁয়ে টানলে শুধু পাশে সরে; একসঙ্গে দুদিকে কখনো নয় (আসল আঙুলের ছোঁয়ার মতো)
const open=require('./app.js');const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m,x===undefined?'':JSON.stringify(x));if(!c)process.exitCode=1};
(async()=>{const {b,p,errs}=await open('admin');const w=ms=>p.waitForTimeout(ms);await p.evaluate(()=>{tourEnd();tourStart=()=>{};['vpop','uq','hs','npp'].forEach(i=>document.getElementById(i)?.remove())});
const c=await p.context().newCDPSession(p),T=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type=='touchEnd'?[]:[{x,y}]});
const drag=async pts=>{await p.evaluate(()=>{document.getElementById('side').scrollTop=0;mn(1)});await w(600);await p.evaluate(()=>{window.__q=[];window.__on=1;const s=document.getElementById('side');(function f(){if(!__on)return;const t=getComputedStyle(s).transform;__q.push([t=='none'?0:Math.round(new DOMMatrix(t).m41),Math.round(s.scrollTop)]);requestAnimationFrame(f)})()});
let [x,y]=pts[0];await T('touchStart',x,y);for(const [X,Y] of pts.slice(1)){const n=10,a=x,d=y;for(let i=1;i<=n;i++){x=a+(X-a)*i/n;y=d+(Y-d)*i/n;await T('touchMove',x,y);await w(16)}}const held=await p.evaluate(()=>{const t=getComputedStyle(document.getElementById('side')).transform;return t=='none'?0:Math.round(new DOMMatrix(t).m41)});await T('touchEnd');await w(600);
const r=await p.evaluate(()=>{__on=0;const s=document.getElementById('side');return{minX:Math.min(...__q.map(v=>v[0])),maxY:Math.max(...__q.map(v=>v[1])),open:s.classList.contains('on'),st:s.style.transform,drg:s.classList.contains('drg')}});return{held,...r}};
let r=await drag([[180,600],[180,350]]);ok(r.minX==0&&r.maxY>100&&r.open,'সোজা ওপরে: শুধু স্ক্রল',r);
r=await drag([[200,600],[130,480],[60,380]]);ok(r.minX==0&&r.maxY>100&&r.open,'কোনাকুনি: শুধু স্ক্রল',r);
r=await drag([[220,600],[150,545],[90,400]]);ok(r.minX==0&&r.maxY>50&&r.open,'আরও কাত হয়ে: তবু শুধু স্ক্রল',r);
r=await drag([[200,500],[150,498],[130,350],[150,600]]);ok(r.maxY==0&&r.minX<-20&&r.open&&!r.st&&!r.drg,'পাশে শুরু করে ওপর-নিচে: স্ক্রল হয় না, ছাড়লে ফিরে আসে',r);
r=await drag([[260,500],[80,495]]);ok(r.maxY==0&&!r.open&&!r.st,'বাঁয়ে টানলে বন্ধ হয়',r);
ok(!errs.length,'কোনো ত্রুটি নেই',errs);await b.close()})();
