// অ্যাপ v447: পুরনো APK-এ বাধ্যতামূলক আপডেট — জানালার ভেতরে ডাউনলোড, তারপর ইনস্টলের নির্দেশ।
// APK (TWA) খোলা নকল করা হয় document.referrer দিয়ে। চালান: node apk395.js   (ছবি: SHOT=<ফোল্ডার>)
const fs=require('fs'),path=require('path'),http=require('http');const {chromium,devices}=require('playwright');
const ROOT=path.resolve(__dirname,'../..'),HTML=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),APK=fs.readFileSync(path.join(ROOT,'UIF.apk')),SHOT=process.env.SHOT;
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log((c?'✓ ':'✗ ')+m)};
let mode='ok',hits=0;// ok | half | html | off
const srv=http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x'),f=u.pathname=='/'?'index.html':u.pathname.slice(1);
 if(f=='index.html'){r.setHeader('content-type','text/html');return r.end(HTML)}
 if(f=='UIF.apk'){hits++;if(mode=='off')return q.socket.destroy();if(mode=='html'){r.setHeader('content-type','text/html');return r.end('<html>wifi login</html>')}
  r.setHeader('content-type','application/vnd.android.package-archive');r.setHeader('content-length',APK.length);const st=Math.ceil(APK.length/12);
  for(let i=0;i<12;i++){if(mode=='half'&&i==5)return q.socket.destroy();r.write(APK.subarray(i*st,(i+1)*st));await new Promise(z=>setTimeout(z,110))}return r.end()}
 const fp=path.join(ROOT,f);if(!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){r.statusCode=404;return r.end()}r.setHeader('content-type',/js$/.test(f)?'text/javascript':/png$/.test(f)?'image/png':'application/octet-stream');r.end(fs.readFileSync(fp))});
(async()=>{await new Promise(z=>srv.listen(0,z));const O='http://localhost:'+srv.address().port,b=await chromium.launch();
const open=async(url,{twa=true,lang,dev='Pixel 7',rm}={})=>{const c=await b.newContext({...devices[dev],acceptDownloads:true,serviceWorkers:'block',reducedMotion:rm?'reduce':'no-preference'});
 await c.route(u=>new URL(u).hostname!='localhost',r=>r.abort());if(twa)await c.addInitScript(()=>Object.defineProperty(Document.prototype,'referrer',{get:()=>'android-app://io.github.siyam7e.twa/'}));
 if(lang)await c.addInitScript(l=>localStorage.setItem('uif_lang',l),lang);const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message.slice(0,150)));p.dls=[];p.on('download',d=>p.dls.push(d));await p.goto(O+url);await p.waitForTimeout(900);return p};
const has=async p=>await p.$('#apku')!=null,sh=async(p,n)=>SHOT&&p.screenshot({path:path.join(SHOT,n+'.png')}),end=p=>p.context().close();
 const nv=+HTML.match(/const APK_NEW=(\d+)/)[1],sz=+HTML.match(/APK_SIZE=(\d+)/)[1];ok(sz==APK.length,'APK_SIZE ঠিক UIF.apk-এর মাপ ('+sz+')');
 ok(APK.includes(Buffer.from('index.html?apk='+nv)),'UIF.apk-এর ভেতরের ঠিকানায় ?apk='+nv+' আছে');
 const cases=[['/index.html',{},true,'পুরোনো APK'],['/index.html',{twa:false},false,'সাধারণ ব্রাউজার'],['/index.html?apk=7',{},false,'নতুন APK'],['/index.html?apk=8',{},false,'আরও নতুন APK'],['/index.html?go=pay',{},false,'নোটিফিকেশন থেকে (?go=)'],['/',{},false,'লিংক থেকে (/)']];
 await Promise.all(cases.map(async([u,o,w,n])=>{const p=await open(u,o);const a=await has(p);await p.reload();await p.waitForTimeout(700);const c=await has(p);ok(a==w&&c==w&&!p.errs.length,n+': জানালা '+(w?'আসে':'আসে না')+', রিফ্রেশেও একই '+p.errs);await end(p)}));
 {const q=await open('/index.html?go=pay');const a=await has(q);await q.reload();await q.waitForTimeout(700);const r=await has(q);await q.goto(O+'/index.html');await q.waitForTimeout(700);ok(!a&&!r&&await has(q),'নোটিফিকেশন থেকে খোলার পর পুরোনো APK সরাসরি খুললে জানালা আসে');await q.goto(O+'/index.html?apk=7');await q.waitForTimeout(700);const c=await has(q);await q.goto(O+'/index.html?go=pay');await q.waitForTimeout(700);ok(!c&&!await has(q),'নতুন APK বসানোর পর আর আসে না, নোটিফিকেশন থেকেও না');await end(q)}
 let p=await open('/index.html');await sh(p,'1');await p.keyboard.press('Escape');await p.mouse.click(5,5);ok(await has(p),'Escape বা বাইরে চাপলে বন্ধ হয় না');
 ok(!await p.evaluate(()=>[...document.querySelectorAll('#apku button')].some(x=>/পরে|বন্ধ|later|close/i.test(x.textContent))),'"পরে করব" বা বন্ধের বোতাম নেই');
 hits=0;await p.evaluate(()=>{const x=document.querySelector('#apku .ok');x.click();x.click();x.click()});await p.waitForTimeout(650);const mid=await p.evaluate(()=>({s:apku.dataset.s,n:+apku.querySelector('.ap-rg').getAttribute('aria-valuenow'),t:apku.querySelector('.ap-pt').innerText}));await sh(p,'2');
 ok(mid.s=='load'&&mid.n>10&&mid.n<95&&/[০-৯]/.test(mid.t)&&!/[0-9]/.test(mid.t),'মাঝপথে অগ্রগতি দেখায়, বাংলা অঙ্কে: '+mid.t.replace(/\s+/g,' '));
 await p.waitForFunction(()=>apku.dataset.s=='done',null,{timeout:6000});await p.waitForTimeout(1500);await sh(p,'3');ok(hits==1,'বারবার চাপলেও একবারই নামে');
 ok(p.dls.length==1&&p.dls[0].suggestedFilename()=='UIF.apk'&&fs.readFileSync(await p.dls[0].path()).equals(APK),'ফোনে রাখা ফাইল UIF.apk, হুবহু আসলটি');
 ok(await p.evaluate(()=>/UIF\.apk/.test(apku.innerText)&&/আপডেট/.test(apku.innerText)&&/Allow/.test(apku.innerText)),'শেষে ইনস্টলের তিন ধাপ দেখায়');
 await sh(p,'3b');{const n=()=>p.evaluate(()=>+apku.querySelector('.ap-ph').dataset.n);await p.waitForTimeout(2300);const x=await n();await sh(p,'3c');await p.waitForTimeout(3600);const y=await n();await sh(p,'3d');await p.click('#apku .ap-st[data-n="2"]');await p.waitForTimeout(4000);ok(x==2&&y==3&&await n()==2,'ছবির দৃশ্য ১→২→৩ নিজে বদলায়, ধাপে চাপলে সেখানেই থামে')}
 await p.click('#apku .ap-ag');await p.waitForTimeout(1800);ok(p.dls.length==2&&/UIF\.apk\?v=7$/.test(p.dls[1].url()),'"আবার ডাউনলোড করুন" সরাসরি ফাইল নামায়');ok(!p.errs.length,'কোনো ত্রুটি নেই '+p.errs);await end(p);
 for(const m of['off','half','html']){mode=m;p=await open('/index.html');await p.click('#apku .ok');await p.waitForFunction(()=>apku.dataset.s=='fail',null,{timeout:6000}).catch(()=>{});const f=await p.evaluate(()=>apku.dataset.s);if(m=='off')await sh(p,'4');const n0=p.dls.length;mode='ok';await p.click('#apku .ok');await p.waitForFunction(()=>apku.dataset.s=='done',null,{timeout:6000}).catch(()=>{});
  ok(f=='fail'&&!n0&&await p.evaluate(()=>apku.dataset.s)=='done'&&!p.errs.length,({off:'নেট নেই',half:'মাঝপথে নেট গেলে',html:'ভুল ফাইল এলে'})[m]+': নষ্ট ফাইল দেয় না, আবার চেষ্টায় হয়');await end(p)}
 for(const[n,o]of[['ছোট পর্দা',{dev:'Galaxy S5'}],['ইংরেজি',{lang:'en'}],['কম অ্যানিমেশন',{rm:true}]]){p=await open('/index.html',o);await sh(p,'6-'+(o.dev?'s':o.lang?'en':'rm'));await p.click('#apku .ok');await p.waitForFunction(()=>apku.dataset.s=='done',null,{timeout:6000});await p.waitForTimeout(500);await sh(p,'5-'+(o.dev?'s':o.lang?'en':'rm'));
  const r=await p.evaluate(()=>({x:apku.scrollWidth<=innerWidth,t:apku.innerText,y:apku.scrollHeight-apku.clientHeight,h:apku.querySelector('.ap-ag').getBoundingClientRect().height}));ok(r.x&&r.h>=44&&(!o.lang||!/[\u0980-\u09ff]/.test(r.t))&&!p.errs.length,n+': ঠিক আছে (নিচে গড়াতে হয় '+r.y+'px)');await end(p)}
 await b.close();srv.close();console.log(`\n${pass} পাস, ${fail} ব্যর্থ`);process.exit(fail?1:0)})();
