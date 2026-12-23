// অ্যাপ v420: জানালার ফোকাস ও Escape/Back, বন্ধ মেনু, বোতামের নাম, দুই ট্যাবের টোকেন, লগআউটের পরের উত্তর, CSP, PDF লাইব্রেরি
// চালান: node ux420.js
const open=require('./app.js');
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{const {b,ctx,p,errs}=await open('admin');const w=ms=>p.waitForTimeout(ms);const csp=[];p.on('console',m=>{if(/Content Security Policy/.test(m.text()))csp.push(m.text().slice(0,200))});
 const clr=()=>p.evaluate(()=>{tourEnd();['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove())});await w(600);await clr();await w(200);
 const S=()=>p.evaluate(()=>{const a=document.activeElement,i=ovTop()||'',d=i&&(document.getElementById(i));return{top:i,inside:!!d&&d.contains(a),mInert:document.getElementById('m').inert,sideInert:document.getElementById('side').inert,act:a.id||a.className||a.tagName,name:d?(d.matches('[role=dialog]')?d:d.querySelector('[role=dialog]'))?.getAttribute('aria-label'):''}});
 let r=await S();ok(!r.top&&!r.mInert&&r.sideInert,'শুরুতে: পাতা চালু, বন্ধ মেনু কিবোর্ডে ধরা যায় না',r);
 r=await p.evaluate(()=>[...document.querySelectorAll('header.top .ib')].map(x=>x.getAttribute('aria-label')).concat(document.documentElement.lang));ok(r[0]=='মেনু'&&/^নোটিফিকেশন/.test(r[1])&&r[2]=='bn','মেনু ও ঘণ্টার নাম আছে',r);
 await p.focus('header.top .ib');await p.keyboard.press('Enter');await w(400);r=await S();ok(r.top=='side'&&r.inside&&r.mInert&&!r.sideInert,'মেনু খুললে ফোকাস ভেতরে, পাতা বন্ধ',r);
 await p.keyboard.press('Escape');await w(400);r=await S();ok(!r.top&&!r.mInert&&r.sideInert&&r.act=='ib','Escape-এ মেনু বন্ধ, ফোকাস মেনু বোতামে',r);
 // প্রশ্ন, তালিকা, ক্যালেন্ডার
 await p.evaluate(()=>{window._r='x';ask('পরীক্ষা?').then(v=>window._r=v)});await w(200);r=await S();ok(r.top=='uq'&&r.inside&&r.mInert&&r.name,'প্রশ্নের জানালা: নাম, ফোকাস',r);
 for(let i=0;i<4;i++)await p.keyboard.press('Tab');r=await S();ok(r.mInert&&(r.inside||r.act=='BODY'),'Tab-এ পেছনের পাতায় যায় না',r);
 await p.keyboard.press('Escape');await w(200);r=await p.evaluate(()=>[window._r,ovTop()||'']);ok(r[0]===false&&!r[1],'Escape = না',r);
 await p.evaluate(()=>{PT='f';go('pay');const i=document.createElement('input');i.type='date';i.id='tdt';document.getElementById('m').appendChild(i);calOpen(i)});await w(200);r=await S();ok(r.top=='cal'&&r.inside&&r.name=='তারিখ বাছাই','ক্যালেন্ডার: নাম, ফোকাস',r);
 await p.goBack().catch(()=>{});await w(300);r=await p.evaluate(()=>[!!document.getElementById('cal'),tab]);ok(!r[0]&&r[1]=='pay','ফোনের Back-এ ক্যালেন্ডার বন্ধ, পাতা একই',r);
 r=await p.evaluate(()=>Math.min(...[...document.querySelectorAll('.pfm .pmb')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect().height)));ok(r>=44,'টাকা জমার ফর্মের বোতাম ৪৪px+',r);
 await p.evaluate(()=>{go('home');onlOpen()});await w(400);r=await S();ok(r.top=='olp'&&r.inside,'অনলাইন তালিকায় ফোকাস',r);await p.goBack().catch(()=>{});await w(400);r=await S();ok(!r.top&&!r.mInert,'Back-এ অনলাইন তালিকা বন্ধ',r);
 await p.evaluate(()=>document.querySelector('.khero').focus());await p.keyboard.press('Enter');await w(300);r=await p.evaluate(()=>tab);ok(r=='fund','মোট ফান্ডের কার্ড কিবোর্ডে খোলে',r);
 r=await p.evaluate(async()=>{const o=[];for(const m of [t('cdel'),t('pcq'),cfMsg('inv_add'),t('vcq'),'পরীক্ষা?']){ask(m,1);o.push(document.getElementById('uqy').textContent.trim()+'/'+document.getElementById('uqn').textContent.trim());document.getElementById('uqn').click()}return o});ok(r.join()=='মুছুন/ফিরে যান,বাতিল করুন/ফিরে যান,যোগ করুন/ফিরে যান,ভোট দিন/ফিরে যান,✓ হ্যাঁ/✕ না','বোতামে কাজের নাম লেখা',r);
 // onclick-এর ভেতরে উদ্ধৃতি চিহ্ন
 r=await p.evaluate(()=>{const d=document.createElement('div');window._q=0;const n="a'+(window._q=1)+'\\b\"<";d.innerHTML=`<button onclick="window._n='${ej(n)}'">x</button>`;d.firstChild.click();return[window._q,window._n===n]});ok(r[0]===0&&r[1],'নামে উদ্ধৃতি চিহ্ন থাকলেও নিরাপদ',r);
 // দুই ট্যাব, 429
 r=await p.evaluate(async()=>{const J=(s,n)=>'h.'+btoa(JSON.stringify({sub:s,n}))+'.x',st=x=>localStorage.setItem('uif_sb',JSON.stringify(x)),raw=sbRaw,now=Date.now(),o=[];let c=0;
  const old={a:J('u',1),r:'r1',e:now-1};sbSet(old);st({a:J('u',2),r:'r2',e:now+9e5});sbRaw=async()=>{c++;return{s:400,j:{}}};o.push(await sbTok()==J('u',2)&&c==0);
  sbSet({a:J('u',1),r:'r1',e:now-1});st({a:J('other',2),r:'r9',e:now+9e5});sbRaw=async()=>({s:200,j:{access_token:J('u',3),refresh_token:'r3',expires_in:3600}});o.push(await sbTok()==J('u',3));
  sbSet({a:J('u',1),r:'r1',e:now-1});sbRaw=async()=>({s:429,j:{}});let e1='';try{await sbTok()}catch(e){e1=e.message}o.push(e1=='srv'&&!!SBS);
  sbRaw=async()=>({s:400,j:{}});o.push(await sbTok()===null&&SBS===null);sbRaw=raw;return o}).catch(e=>[String(e)]);
 ok(r[1]===true,'অন্য কারো টোকেন নেয় না',r);r.splice(1,1);ok(r[0]===true,'অন্য ট্যাবের নতুন টোকেন নেয়',r);ok(r[1]===true,'সার্ভার ব্যস্ত (429) হলে লগআউট নয়',r);ok(r[2]===true,'টোকেন সত্যিই বাতিল হলে লগআউট',r);
 // PDF লাইব্রেরি ও CSP
 r=await p.evaluate(async()=>{await libs();return[typeof html2canvas,typeof jspdf]}).catch(e=>[String(e)]);ok(r[0]=='function'&&r[1]=='object','PDF লাইব্রেরি নিজেদের সাইট থেকে আসে',r);
 r=await p.evaluate(async()=>{let g=null;const o=window.fetch;const t0=TOK;sbSet({a:'x',r:'y',e:Date.now()+9e5});sbCall=()=>new Promise(z=>setTimeout(()=>z({ok:true,user:{name:'ভুল',username:'x',role:'admin'},data:D.raw||{}}),500));const q=api0('data').then(()=>'এলো',e=>e.message);setTimeout(()=>logout(1),100);return[await q,USER,TOK]});ok(r[0]=='auth'&&!r[1]&&!r[2],'লগআউটের পরে আসা উত্তর বাদ',r);
 ok(!csp.length,'CSP-তে অ্যাপের কিছু আটকায়নি',csp);ok(!errs.length,'পেজে কোনো ভুল নেই',errs);await b.close()})();
