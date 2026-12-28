// v433: কত দিতে হবে কার্ড, নিশ্চিত করার জানালা, "আবার পাঠান"। চালান: node ux433.js
const open=require('./app.js');const O=process.env.SHOT||'';let bad=0;const ok=(c,m,x)=>{if(!c)bad=1;console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)))};
(async()=>{const {b,p,errs}=await open('admin');const w=n=>p.waitForTimeout(n),E=(f,a)=>p.evaluate(f,a);
await E(()=>{tourEnd();tourStart=welcomeCheck=()=>{};['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());SET.pay={num:'01711223344',type:'both'};window._cp='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:x=>{_cp=x;return Promise.resolve()}}});go('pay')});await w(500);
let r;const form=()=>E(()=>{PT='f';render(1);return new Promise(r=>setTimeout(()=>r(+document.getElementById('p_a').value),80))});
const card=()=>E(()=>{PT='w';render(1);const c=document.querySelector('.dm1');return{t:c?c.innerText:'',e:dueMe(USER.name)?.e}});
r=await card();let a=await form();ok(r.e>0&&r.e==a,'কার্ডের টাকা = ফর্মের টাকা',[r,a]);
await card();await p.click('.dma .cpb2');await w(150);r=await E(()=>_cp);ok(r==String(a),'কপি হয় শুধু অঙ্ক (কমা ছাড়া)',r);
await p.click('.pynn .cpb2');await w(150);r=await E(()=>_cp);ok(r=='01711223344','নাম্বার কপি আগের মতো',r);
// সব মাসে, সব সদস্যে কার্ড = ফর্ম
r=await E(()=>{const o=[],U=USER.name;for(const m of D.members){USER.name=m[0];const d=dueMe(m[0]);PT='f';render(1);const s=document.getElementById('p_m');const e=s?payAmt('p',m[0]).e:0;if(d&&d.it.length&&d.e!=e)o.push([m[0],d.e,e]);if(m[3]&&d)o.push([m[0],'নিষ্ক্রিয়'])}USER.name=U;return o});ok(!r.length,'সব সদস্যের কার্ডের অঙ্ক ফর্মের সাথে মেলে',r);
// নিশ্চিত করার জানালা
await form();await E(()=>{window._s=[];const f0=act;act=(...x)=>{_s.push(x);return Promise.resolve(false)}});await p.fill('#p_l4','4821');await p.click('#p_send');await w(300);
r=await E(()=>({a:document.querySelector('#uq .qa')?.textContent,h:document.querySelector('#uq .vpt').textContent,n:document.querySelectorAll('#uq .qn .pkr').length,y:document.getElementById('uqy').textContent}));ok(r.a&&r.a.replace(/\D/g,'')==String(a)&&r.n>1&&/রিকোয়েস্ট পাঠান/.test(r.y),'জানালায় মোট, ভাগ ও বোতামের লেখা',r);
await p.click('#uqn');await w(150);r=await E(()=>_s.length);ok(r==0,'ফিরে গেলে কিছু পাঠায় না',r);
await p.click('#p_send');await w(250);await p.click('#uqy');await w(300);r=await E(()=>_s);ok(r.length==1&&r[0][1].amount==a&&r[0][1].last4=='4821','একবারই পাঠায়, ঠিক টাকা',r);
await E(()=>{L='en';render(1)});await w(100);await p.fill('#p_l4','4821');await p.click('#p_send');await w(250);r=await E(()=>document.getElementById('uq').innerText);ok(!/[\u0980-\u09FF]/.test(r.replace(/৳/g,'')),'ইংরেজিতে বাংলা লেখা নেই',r);await p.click('#uqn');await E(()=>{L='bn';render(1)});
// ছোট পর্দা, ১৪টি ভাগ, ব্যাংক
await p.setViewportSize({width:320,height:568});await E(()=>{const k=pkC;window._k=k;pkC=n=>[...k(n),...Array.from({length:10},(_,i)=>({type:'জরিমানা',mon:MN[i],amt:12400000}))];RCN={img:'data:image/gif;base64,R0lGODlhAQABAAAAACw=',b64:'x'};PT='f';render(1)});await w(200);await p.locator('.pmb').nth(2).click();await p.click('#p_send');await w(400);
r=await E(()=>{const c=document.querySelector('#uq .vpc').getBoundingClientRect(),y=document.getElementById('uqy').getBoundingClientRect(),q=document.querySelector('.qa');return{t:c.top,b:c.bottom,y:y.bottom,h:innerHeight,ox:q.scrollWidth>q.clientWidth+1||q.getBoundingClientRect().height>50,sc:document.querySelector('#uq .vpc').scrollHeight-document.querySelector('#uq .vpc').clientHeight}});ok(r.t>=0&&r.y<=r.h&&!r.ox,'৩২০×৫৬৮ পর্দায় বোতাম দেখা যায়',r);if(O)await p.screenshot({path:O+'a.png'});
await p.click('#uqn');await E(()=>{PT='w';render(1)});await w(200);r=await E(()=>[document.documentElement.scrollWidth,document.querySelector('.dma>b').scrollWidth-document.querySelector('.dma>b').clientWidth]);ok(r[0]<=320&&r[1]<=1,'বড় অঙ্ক কার্ডে ধরে',r);r=await E(()=>{const b=document.querySelector('.pynn b'),c=document.querySelector('.pynn .cpb2').getBoundingClientRect(),q=document.createRange();q.selectNodeContents(b);const t=q.getBoundingClientRect();return t.right<=c.left+1||t.bottom<=c.top+1});ok(r,'৩২০ পর্দায় নাম্বার বোতামের নিচে ঢাকা পড়ে না',r);await E(()=>scrollTo(0,0));await w(150);if(O)await p.screenshot({path:O+'b.png'});
await E(()=>{pkC=_k;RCN=null});await p.setViewportSize({width:412,height:839});
// আবার পাঠান
const rows=(o)=>E(o=>{const P=(id,x)=>Object.assign({id,at:'26-12-2026 20:11',m:USER.name,l4:'4821',amt:2000,date:'26-12-2026',type:'চাঁদা',mon:'মার্চ',meth:'নগদ',st:'r',by:'ক',byat:'',hist:'',rc:'',tz:'',g:''},x);D.pay=o.map((x,i)=>P('T'+i,x.oth?{m:D.members.find(m=>m[0]!=USER.name)[0]}:x));PT='r';PF='all';render(1);return document.querySelectorAll('.rag .b').length},o);
ok(await rows([{}])==1,'হয়নি, টাকা বাকি: বোতাম আছে');
ok(await rows([{oth:1}])==0,'অন্যের রিকোয়েস্টে নেই');ok(await rows([{st:'a'},{st:'p'},{st:'c'}])==0,'জমা/পেন্ডিং/বাতিলে নেই');
r=await E(()=>{D.pay=[];const e=monLeft(USER.name,2).e;return e});ok(await rows([{},{st:'p',amt:r}])==0,'আবার পাঠানো হয়ে গেলে বোতাম সরে যায়',r);
await rows([{}]);await p.locator('.rag .b').click();await w(300);r=await E(()=>[tab,PT,pmVal(),fv('p_l4'),fv('p_d'),+fv('p_a')]);ok(r[1]=='f'&&r[2]=='নগদ'&&r[3]=='4821'&&r[4]=='2026-12-26'&&r[5]>0,'আগের তথ্য বসে, টাকা এখনকার হিসাবে',r);
await rows([{meth:'ব্যাংক',l4:'',rc:'1'}]);await p.locator('.rag .b').click();await w(300);r=await E(()=>[pmVal(),getComputedStyle(document.getElementById('p_l4w')).display,getComputedStyle(document.getElementById('p_rcw')).display]);ok(r[0]=='ব্যাংক'&&r[1]=='none'&&r[2]!='none','ব্যাংকে রশিদের ঘর খোলে',r);
await rows([{meth:'ক্যাশ',l4:''}]);await p.locator('.rag .b').click();await w(300);r=await E(()=>pmVal());ok(r=='ক্যাশ','ক্যাশ',r);
// পেন্ডিং ও পরিশোধিত
r=await E(()=>{D.fines=[];D.arr=[];D.pay=[];D.members.find(m=>m[0]==USER.name)[2].fill(20);PT='w';render(1);return document.querySelector('.dm1').innerText});ok(/কোনো বাকি নেই/.test(r),'সব দেওয়া',r);
ok(!errs.length,'JS ত্রুটি নেই',errs);await b.close();process.exitCode=bad})()
