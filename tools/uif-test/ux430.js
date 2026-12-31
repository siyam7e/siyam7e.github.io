// v430: আলোর ইফেক্ট শুধু opacity/transform; সব বোতামে চাপার সাড়া
const open=require('./app.js');let bad=0;const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)bad++};
async function T(rm){const Z=rm?' (কম নড়াচড়া)':'',{b,p,errs}=await open('admin',{rm:rm?'reduce':0});const E=(f,a)=>p.evaluate(f,a),w=n=>p.waitForTimeout(n);
 await E(()=>{tourEnd();['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());tourStart=()=>{}});await w(800);
 const props=()=>E(()=>{const S=new Set();document.getAnimations({subtree:true}).filter(a=>a.playState=='running'&&!a.effect.target.closest('svg')).forEach(a=>a.effect.getKeyframes().forEach(k=>Object.keys(k).forEach(q=>{if(!['offset','easing','composite','computedOffset','transform','opacity'].includes(q))S.add((a.animationName||a.transitionProperty)+':'+q)})));return[...S]});
 await E(()=>{document.getElementById('m').innerHTML='<section class="fnb">x</section><div class="rmd rr rd5">x</div><section class="card"><div class="r2 fdue"><span class="pr">x</span></div></section><span class="absst ok"><i></i>x</span><div class="abslk"><span class="absln"></span></div>'});await w(100);
 let r=await props();ok(!r.length,'লাল আভা ও সংযোগ রেখা: শুধু opacity/transform'+Z,r);
 if(!rm){r=await E(()=>document.getAnimations().map(a=>a.animationName));ok(['glOn','glOut','abMv'].every(n=>r.includes(n)),'আভাগুলো আছে, উঠে যায়নি',r)}
 await w(rm?200:6300);r=await E(()=>[['.fnb'],['.rd5'],['.pr']].map(q=>getComputedStyle(document.querySelector(q[0]),'::after').opacity));ok(r.every(x=>x==0),'শেষে আভা থেমে মিলিয়ে যায়'+Z,r);
 await E(()=>{go('home');HMQ=[];hmShow('p',[{amt:10000,m:11,y:2026}])});await w(700);r=await props();ok(!r.length,'শুভেচ্ছা কার্ড: শুধু opacity/transform'+Z,r);
 r=await E(()=>document.querySelectorAll('.cfx i').length);ok(rm?!r:r>40&&r<=70,'কাগজকুচি'+Z,r);
 const q=await p.locator('.hmo').boundingBox();await p.mouse.click(q.x+q.width/2,q.y+q.height/2);await w(80);r=await E(()=>!!document.getElementById('hmv'));ok(!r,'কুচি পড়ার মধ্যেও কার্ড বন্ধ করা যায়'+Z,r);
 await w(3300);r=await E(()=>document.querySelectorAll('.cfx').length);ok(!r,'কুচি নিজে মুছে যায়'+Z,r);
 // চাপার সাড়া
 const N=new Set();for(const t of['home','mem','me','pay','cash','inv','mon','admin','inbox','fund']){await E(t=>go(t),t);await w(330);
  const L=await p.evaluateHandle(()=>[...document.querySelectorAll('#m button,#m .lnk')].filter(e=>{const r=e.getBoundingClientRect();if(e.disabled||r.width<8||r.top<80||r.bottom>innerHeight-90||r.left<0||r.right>innerWidth)return 0;const k=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return k&&e.contains(k)&&k.closest('button,.lnk')==e}).filter((e,i,A)=>A.findIndex(z=>z.className==e.className)==i));
  const n=await L.evaluate(l=>l.length);for(let i=0;i<n;i++){const g=await L.evaluate((l,i)=>{const e=l[i],r=e.getBoundingClientRect(),s=getComputedStyle(e);return{x:r.left+r.width/2,y:r.top+r.height/2,k:e.tagName+'.'+e.className,s:s.transform+s.backgroundColor+s.filter}},i);await p.mouse.move(g.x,g.y);await p.mouse.down();await w(170);const a=await L.evaluate((l,i)=>{const s=getComputedStyle(l[i]);return s.transform+s.backgroundColor+s.filter},i);await p.mouse.move(2,2);await E(()=>addEventListener('click',e=>{e.stopPropagation();e.preventDefault()},{capture:true,once:true}));await p.mouse.up();await E(()=>document.body.click());if(a==g.s)N.add(t+' '+g.k)}}
 ok(!N.size,'সব বোতাম চাপলে সাড়া দেয়'+Z,[...N]);ok(!errs.length,'পেজে কোনো ভুল নেই'+Z,errs);await b.close()}
Promise.all([T(false),T(true)]).then(()=>process.exit(bad?1:0));
