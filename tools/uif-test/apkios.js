// আইফোনে কখনো APK ডাউনলোড করতে বলা হয় না — নিশ্চিত করার পরীক্ষা (সিয়ামের অনুরোধ)।
// "নতুন APK এসেছে" অবস্থা নকল করতে অ্যাপের একটা কপিতে APK_NEW=7 বসানো হয় (সবচেয়ে খারাপ অবস্থা)।
// আইফোনের তিন রকম খোলা: Safari, হোম স্ক্রিনের অ্যাপ, আর জোর করে পুরনো APK-এর চিহ্ন (uif_apkv=6) রেখে।
// চালান: node apkios.js
const fs=require('fs'),path=require('path');const {chromium,devices}=require('playwright');
const ROOT=path.resolve(__dirname,'../..');
const HTML=fs.readFileSync(path.join(ROOT,'index.html'),'utf8').replace('const APK_NEW=6,','const APK_NEW=7,');
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log((c?'✓ ':'✗ ')+m)};
async function run(b,{dev,standalone=false,fakeOld=false,lang=null}){
 const ctx=await b.newContext({...devices[dev],acceptDownloads:true});const asked=[];
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());
  if(u.host!='uif.test')return /fonts\.(googleapis|gstatic)\.com/.test(u.host)?r.continue():r.abort();
  const f=u.pathname=='/'?'index.html':u.pathname.slice(1);asked.push(f);
  if(f=='index.html')return r.fulfill({status:200,contentType:'text/html',body:HTML});
  const fp=path.join(ROOT,f);return fs.existsSync(fp)?r.fulfill({status:200,path:fp}):r.fulfill({status:404,body:''})});
 if(standalone)await ctx.addInitScript(()=>{Object.defineProperty(Navigator.prototype,'standalone',{get:()=>true});
  const m=window.matchMedia.bind(window);window.matchMedia=q=>/standalone/.test(q)?{matches:true,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:m(q)});
 if(fakeOld)await ctx.addInitScript(()=>{try{sessionStorage.setItem('uif_apkv','6')}catch(e){}});
 if(lang)await ctx.addInitScript(l=>{try{localStorage.setItem('uif_lang',l)}catch(e){}},lang);
 const p=await ctx.newPage();const errs=[],dls=[];p.on('pageerror',e=>errs.push(e.message.slice(0,160)));p.on('download',d=>dls.push(d.url()));
 await p.goto('http://uif.test/index.html');await p.waitForTimeout(1800);
 const r={popup:await p.$('#apku')!=null,
  apkText:await p.evaluate(()=>{const t=document.body.innerText;return /\bAPK\b|UIF\.apk/i.test(t)}),
  apkLink:await p.evaluate(()=>[...document.querySelectorAll('a[href]')].some(a=>/\.apk/i.test(a.getAttribute('href')))),
  asked:asked.some(f=>/\.apk$/i.test(f)),dls,errs};
 await ctx.close();return r}
(async()=>{const b=await chromium.launch();
 const cases=[['iPhone 13 · Safari',{dev:'iPhone 13'}],['iPhone 13 · হোম স্ক্রিনের অ্যাপ',{dev:'iPhone 13',standalone:true}],
  ['iPhone 13 · পুরনো APK-এর চিহ্ন জোর করে রাখা',{dev:'iPhone 13',standalone:true,fakeOld:true}],
  ['iPhone SE · ইংরেজি',{dev:'iPhone SE',lang:'en'}],['iPad · Safari',{dev:'iPad (gen 7)'}]];
 for(const [n,o] of cases){const r=await run(b,o);
  ok(!r.popup,n+': APK আপডেট পপআপ আসে না');
  ok(!r.apkText&&!r.apkLink,n+': পর্দায় কোথাও "APK" লেখা বা APK লিংক নেই');
  ok(!r.asked&&!r.dls.length,n+': কোনো APK নামানো হয় না');
  ok(!r.errs.length,n+': কোনো ত্রুটি নেই '+r.errs.join('|'))}
 await b.close();console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0)})();
