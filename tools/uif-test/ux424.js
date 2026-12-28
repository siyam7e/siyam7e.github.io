// অ্যাপ v424: সদস্য খোঁজা ও "বাকি আছে", "মনোযোগ দরকার" আমার/সবার, নাম্বার না থাকলে কার কাছে চাইবেন
// চালান: node ux424.js
const open=require('./app.js');
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const run=async role=>{const {b,p,errs}=await open(role);const w=ms=>p.waitForTimeout(ms),E=(f,a)=>p.evaluate(f,a),names=()=>E(()=>[...document.querySelectorAll('#mls .mn>b')].map(e=>e.textContent.trim()));let r;
 const wide=()=>E(()=>document.documentElement.scrollWidth-innerWidth);
 await E(()=>{tourEnd();['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());D.fines=[];D.pay=[];D.members.forEach((x,k)=>{x.ex=x[2].map(()=>x[1]*1000);x[2]=x[2].map((v,i)=>[3,6,8].includes(k)&&i>9?0:x[1])});go('home');render(1)});await w(300);
 const A=()=>E(()=>[...document.querySelectorAll('.atr')].map(e=>e.querySelector('em').textContent+'='+e.querySelector('b').textContent.replace(/\s/g,' ')));
 r=await A();ok(role=='member'?r[0]=='চাঁদা বাকি=4,000 ৳'&&r[1]=='জরিমানা বাকি=✓'&&r[3].startsWith('আমার পেন্ডিং'):r[0]=='চাঁদা বাকি=✓'&&r[3].startsWith('দেরি হওয়া'),role+': "আমার" ভাগে নিজের হিসাব',r);
 if(role=='member'){await E(()=>{D.pay.push({m:USER.name,st:'p',type:'চাঁদা',mon:MN[10],amt:2000,at:'',id:'z'});render(1)});r=await A();ok(r[0]=='চাঁদা বাকি=2,000 ৳','যাচাইয়ের অপেক্ষার টাকা বাকিতে ধরা হয় না',r)}
 await p.click('.ats3 button:nth-child(2)');await w(400);r=await A();ok(r.join('|')=='এ মাসের চাঁদা বাকি=৩ জন|নির্ধারিত থেকে পিছিয়ে=৩ জন|জরিমানা বাকি=✓','"সবার" ভাগ',r);
 r=await E(()=>[document.documentElement.scrollHeight-innerHeight,document.querySelector('.ats3 .on').getAttribute('aria-pressed')]);ok(r[0]<=0&&r[1]=='true','হোম এক পর্দায় থাকে',r);
 await p.click('.atr:nth-child(2)');await w(400);r=await names();const y=await E(()=>document.querySelector('.mtl').getBoundingClientRect().top-document.querySelector('header').getBoundingClientRect().bottom);ok(r.length==3&&y>=0,'"পিছিয়ে" চাপলে শুধু বাকি থাকা সদস্য',[r,y]);
 await E(()=>{MF='all';render(1)});for(const [q,n] of[['রহিম',1],['০৪',1],['04',1],['  জামাল  মিয়া ',1],['মিয়া',null]]){await p.fill('#mq',q);r=await names();ok(n?r.length==n:r.length>0,'খোঁজা: '+q,r)}
 r=await E(()=>document.activeElement.id);ok(r=='mq','লেখার সময় ঘর হারায় না',r);
 await p.fill('#mq','<img src=x onerror=alert(1)>'+'ক'.repeat(60));await w(100);r=[await E(()=>[document.querySelector('.mno b').textContent.includes('<img'),!document.querySelector('.mno img')]),await wide()];ok(r[0][0]&&r[0][1]&&r[1]<=0,'না পাওয়া গেলে স্পষ্ট লেখা, নিরাপদ, পাতা চওড়া হয় না',r);
 await p.click('.mno button');await w(200);r=await names();ok(r.length==10,'সব সদস্য দেখুন',r.length);
 await p.fill('#mq','রহিম');await p.click('#mqx');r=[(await names()).length,await E(()=>document.activeElement.id)];ok(r[0]==10&&r[1]=='mq','✕ চাপলে লেখা মোছে',r);
 r=await E(()=>[...document.querySelectorAll('#mqx,.mtl .sgf button')].every(e=>e.hidden||e.offsetHeight>=44));ok(r,'চাপার জায়গা ৪৪px',r);
 await E(()=>{MQ='x';go('home');go('mem')});r=await names();ok(r.length==10,'পাতা বদলালে খোঁজা মুছে যায়',r.length);
 await E(()=>{SET.pay={};D.roles={'রহিম উদ্দিন':'admin'};D.info.forEach(q=>q[9]=q[0]=='রহিম উদ্দিন'?'01700000000':'');window.openWA=(n,m)=>window._w=[n,m];go('pay')});await w(300);
 if(role=='member'){r=await E(()=>[document.querySelector('.pask').textContent,document.querySelectorAll('.cpf').length,document.querySelector('.pask .wab').click(),_w]);ok(/অ্যাডমিন রহিম উদ্দিন/.test(r[0])&&!r[1]&&r[3][0]=='8801700000000'&&/সাকিব/.test(r[3][1]),'ক্যাশিয়ার না থাকলে অ্যাডমিনের কাছে',r);
  await E(()=>{D.roles['করিম হোসেন']='cashier';D.info.find(q=>q[0]=='করিম হোসেন')[9]='01800000000';render(1)});r=await E(()=>[document.querySelector('.pask').textContent,document.querySelectorAll('.cpf').length,document.querySelectorAll('.wab').length]);ok(/ক্যাশিয়ার করিম হোসেন/.test(r[0])&&r[1]==1&&r[2]==1,'ক্যাশিয়ার থাকলে তাঁর কাছে',r);
  await E(()=>{D.roles={};SET.msgr='';render(1)});r=await E(()=>[document.querySelector('.pask').textContent,document.querySelectorAll('.pask button').length]);ok(/অ্যাডমিনের কাছে/.test(r[0])&&!r[1],'কারও নাম্বার না থাকলেও লেখা থাকে',r);
  await E(()=>{SET.pay={type:'bk',num:'01900000000'};render(1)});r=await E(()=>[!!document.querySelector('.pask'),!!document.getElementById('pnum')]);ok(!r[0]&&r[1],'নাম্বার থাকলে আগের মতো নাম্বার',r);
  await E(()=>{D.roles={'করিম হোসেন':'cashier'};render(1)});await p.setViewportSize({width:360,height:640});await w(400);await E(()=>scrollTo(0,99999));await w(200);r=await E(()=>{const R=e=>e.getBoundingClientRect(),n=document.querySelector('.nxb'),c=[...document.querySelectorAll('#m section.card')];return[...c.slice(1).map((x,i)=>R(x).top-R(c[i]).bottom),R(n).top-R(c[c.length-1]).bottom,R(document.getElementById('bnav')).top-R(n).bottom]});ok(Math.max(...r)-Math.min(...r)<1,'কার্ড, বোতাম ও মেনুর মাঝে সমান ফাঁকা',r)}
 else{r=await E(()=>[!!document.querySelector('.pask'),/নাম্বার দিন/.test(document.getElementById('m').textContent)]);ok(!r[0]&&r[1],'অ্যাডমিন "নাম্বার দিন" বোতাম পান',r)}
 r=await E(()=>[mLabel('ডিসে 2026'),yLbl('ডিসে 2026'),mLabel('ডিসে ২০২৫'),mLabel('ডিসে'),mLabel('পুরোনো'),mLabel('<b>x')]);ok(r[0]=='ডিসে ২০২৬'&&r[1]==r[0]&&r[2]=='ডিসে ২০২৫'&&r[3]=='ডিসে'&&!r[5].includes('<b'),'আগের বছরের মাসে সাল বাংলায়',r);
 await E(()=>{L='en';SET.pay={}});
 r=await E(()=>[mLabel('ডিসে 2026'),yLbl('ডিসে ২০২৬')]);ok(r[0]=='Dec 2026'&&r[1]==r[0],'ইংরেজিতে Dec 2026',r);for(const t of['home','mem','pay']){await E(t=>go(t),t);await w(1300);r=await E(()=>document.getElementById('m').innerText.replace(/\d{2}-\d{2}-\d{4}/g,''));ok(!/[০-৯]/.test(r)&&await wide()<=0,'ইংরেজি: '+t,r.match(/.*[০-৯].*/g))}
 ok(!errs.length,'পেজে কোনো ভুল নেই',errs);await b.close()};
Promise.all([run('member'),run('admin')]);
