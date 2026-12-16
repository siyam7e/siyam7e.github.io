// অ্যাপ v395: পুরনো APK-এ বাধ্যতামূলক আপডেট জানালা।
// APK (TWA) খোলা নকল করা হয় document.referrer = "android-app://io.github.siyam7e.twa/" দিয়ে।
// APK_NEW আজ 6 (জানালা ঘুমিয়ে আছে); "নতুন APK এলে" অবস্থা দেখতে অ্যাপের একটা কপিতে APK_NEW=7 বসানো হয়।
// চালান: node apk395.js   (স্ক্রিনশট: apk395-bn.png, apk395-en.png)
const fs=require('fs'),path=require('path');const {chromium,devices}=require('playwright');
const ROOT=path.resolve(__dirname,'../..');const ORIG=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log((c?'✓ ':'✗ ')+m)};
async function run(b,{newVer=6,twa=true,q='',lang=null,shot=null,click=false}){
 const ctx=await b.newContext({...devices['Pixel 7'],acceptDownloads:true});
 const html=newVer==6?ORIG:ORIG.replace('const APK_NEW=6,','const APK_NEW='+newVer+',');
 const asked=[];
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());
  if(u.host!='uif.test'){return /fonts\.(googleapis|gstatic)\.com/.test(u.host)?r.continue():r.abort()}
  let f=u.pathname=='/'?'index.html':u.pathname.slice(1);asked.push(f+u.search);
  if(f=='index.html')return r.fulfill({status:200,contentType:'text/html',body:html});
  if(f=='UIF.apk')return r.fulfill({status:200,contentType:'application/vnd.android.package-archive',body:'APK'});
  const fp=path.join(ROOT,f);if(!fs.existsSync(fp))return r.fulfill({status:404,body:''});return r.fulfill({status:200,path:fp})});
 if(twa)await ctx.addInitScript(()=>Object.defineProperty(Document.prototype,'referrer',{get:()=>'android-app://io.github.siyam7e.twa/'}));
 if(lang)await ctx.addInitScript(l=>{try{localStorage.setItem('uif_lang',l)}catch(e){}},lang);
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,160)));
 await p.goto('http://uif.test/index.html'+q);await p.waitForTimeout(1500);
 const shown=await p.$('#apku')!=null;let dl=null;const btn=shown?await p.$eval('#apku .ok',e=>({svg:!!e.querySelector('svg'),text:e.textContent.trim(),label:e.getAttribute('aria-label')})):null;
 if(shown&&shot)await p.screenshot({path:path.join(__dirname,shot)});
 if(shown&&click){const w=p.waitForEvent('download',{timeout:4000}).catch(()=>null);await p.click('#apku .ok');const d=await w;dl=d&&d.url();await p.waitForTimeout(300);
  dl={url:dl,note:await p.textContent('#apku .nt'),noteShown:await p.$eval('#apku .nt',e=>e.getBoundingClientRect().width>2),tick:await p.getAttribute('#apku .ok path','d'),hasPara:await p.$('#apku .is')!=null,w:await p.$eval('#apku .apc',e=>e.getBoundingClientRect().width),still:await p.$('#apku')!=null};await p.waitForTimeout(2100);dl.back=await p.getAttribute('#apku .ok path','d')}
 const esc=shown?(await p.keyboard.press('Escape'),await p.mouse.click(5,5),await p.$('#apku')!=null):null;
 await ctx.close();return {shown,dl,esc,errs,btn}}
(async()=>{const b=await chromium.launch();
 let r=await run(b,{newVer:6});ok(!r.shown&&!r.errs.length,'আজ (APK_NEW=6): পুরনো APK-এ জানালা আসে না, কোনো ত্রুটি নেই '+r.errs.join('|'));
 r=await run(b,{newVer:7,twa:false});ok(!r.shown,'ব্রাউজারে (referrer নেই) কখনো আসে না');
 r=await run(b,{newVer:7,q:'?apk=7'});ok(!r.shown,'নতুন APK (?apk=7) হলে আসে না');
 r=await run(b,{newVer:7,q:'?apk=8'});ok(!r.shown,'আরও নতুন APK (?apk=8) হলে আসে না');
 r=await run(b,{newVer:7,shot:'apk395-bn.png',click:true});
 ok(r.shown,'পুরনো APK (?apk নেই = 6), APK_NEW=7: জানালা আসে');
 ok(r.esc===true,'Escape বা বাইরে চাপলে বন্ধ হয় না (বাধ্যতামূলক)');
 ok(r.dl&&/UIF\.apk\?v=7$/.test(r.dl.url||''),'বোতামে UIF.apk?v=7 নামে: '+(r.dl&&r.dl.url));
 ok(r.dl&&!r.dl.noteShown&&/ডাউনলোড শুরু/.test(r.dl.note),'v396: চাপার পরে কোনো লেখা দেখায় না (শুধু স্ক্রিন-রিডারের জন্য লুকানো বার্তা)');
 ok(r.dl&&/^M5 12/.test(r.dl.tick)&&/^M12 4/.test(r.dl.back),'v396: চাপলে চিহ্ন ✓, ২ সেকেন্ড পরে আবার ⬇');
 ok(r.dl&&!r.dl.hasPara&&r.dl.w<=390,'v396: উপরের অনুচ্ছেদ নেই, পপআপ ৩৯০px-এর মধ্যে ('+(r.dl&&r.dl.w)+')');
 ok(r.btn&&r.btn.svg&&!r.btn.text&&/আপডেট ডাউনলোড/.test(r.btn.label),'v396: বোতামে শুধু ডাউনলোড চিহ্ন, লেখা নেই, aria-label আছে');
 ok(!r.errs.length,'কোনো ত্রুটি নেই '+r.errs.join('|'));
 r=await run(b,{newVer:7,lang:'en',shot:'apk395-en.png'});ok(r.shown,'ইংরেজিতেও জানালা আসে');
 await b.close();console.log(`\n${pass} পাস, ${fail} ব্যর্থ`);process.exit(fail?1:0)})();
