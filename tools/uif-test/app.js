// UIF অ্যাপ নকল (কাল্পনিক) ডেটা দিয়ে ব্রাউজারে চালানো।
// সার্ভারের সব অনুরোধ মাঝপথে ধরে mockdata.js-এর ডেটা ফেরত দেয় — আসল সার্ভারে কিছু যায় না, পাসওয়ার্ড লাগে না।
// APP=<file:// বা http://127.0.0.1 url> দিলে অন্য কপি খোলে (http-তে service worker-ও চলে); DEV="Galaxy S8" দিলে ছোট ফোনের মাপ (ডিফল্ট Pixel 7)।
const path=require('path');
const {chromium,devices}=require('playwright');const mock=require('./mockdata.js');
const DEFAULT='file://'+path.resolve(__dirname,'../../index.html');
async function open(role='admin',opts={}){
 const b=await chromium.launch();const ctx=await b.newContext({...devices[process.env.DEV||'Pixel 7'],reducedMotion:opts.rm||'no-preference'});
 const calls=[];
 await ctx.route('**/*',r=>{const u=r.request().url();
  if(u.startsWith('file://')||u.startsWith('http://127.0.0.1'))return r.continue();
  if(u.includes('script.google.com')){let a='?';try{a=JSON.parse(r.request().postData()||'{}').action}catch(e){}calls.push(a);
    const body=(a=='login'||a=='data'||a=='login2')?mock(role):{ok:true};return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)})}
  if(/fonts\.(googleapis|gstatic)\.com/.test(u))return r.continue();
  return r.abort();});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
 await p.goto(process.env.APP||DEFAULT);await p.waitForTimeout(1500);
 await p.fill('#lu','demo');await p.fill('#lp','demo');await p.click('#lb');await p.waitForTimeout(2500);
 return {b,ctx,p,errs,calls};}
module.exports=open;
if(require.main===module)(async()=>{const {b,p,errs,calls}=await open(process.argv[2]||'admin');await p.screenshot({path:'home.png'});console.log('calls',calls,'errs',errs,'tab',await p.evaluate(()=>tab));await b.close()})();
