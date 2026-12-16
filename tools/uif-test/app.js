// UIF অ্যাপ নকল (কাল্পনিক) ডেটা দিয়ে ব্রাউজারে চালানো।
// সার্ভারের সব অনুরোধ মাঝপথে ধরে mockdata.js-এর ডেটা ফেরত দেয় — আসল সার্ভারে কিছু যায় না, পাসওয়ার্ড লাগে না।
// v403: অ্যাপ এখন Supabase-এ চলে, তাই Supabase-এর অনুরোধও নকল করা হয় (আগে শুধু Apps Script ধরা হতো, ফলে লগইনই হতো না):
//   /functions/v1/login → নকল সেশন; /rest/v1/rpc/app_call → "data" হলে mockdata, বাকিগুলো {ok:true};
//   /functions/v1/<নাম> → {ok:true}; /auth/v1/* → টোকেন, 2FA (opts.tfa=true দিলে লগইনে 2FA চায়, কোড "123456");
//   /storage/* → 404 (ছবি নেই)। calls-এ প্রতিটি কাজের নাম জমা হয় (যেমন "login","data","photo_get")।
// APP=<file:// বা http://127.0.0.1 url> দিলে অন্য কপি খোলে (http-তে service worker-ও চলে); DEV="Galaxy S8" দিলে ছোট ফোনের মাপ (ডিফল্ট Pixel 7)।
const path=require('path');
const {chromium,devices}=require('playwright');const mock=require('./mockdata.js');
const DEFAULT='file://'+path.resolve(__dirname,'../../index.html');
const SESS={access_token:'mock-access',refresh_token:'mock-refresh',expires_in:3600,token_type:'bearer'};
async function open(role='admin',opts={}){
 const b=await chromium.launch();const ctx=await b.newContext({...devices[process.env.DEV||'Pixel 7'],reducedMotion:opts.rm||'no-preference'});
 const calls=[];
 const json=(r,body,status=200)=>r.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)});
 await ctx.route('**/*',r=>{const req=r.request(),u=req.url();
  if(u.startsWith('file://')||u.startsWith('http://127.0.0.1'))return r.continue();
  if(req.method()=='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
  let bd={};try{bd=JSON.parse(req.postData()||'{}')}catch(e){}
  if(/\.supabase\.co$/.test(new URL(u).host)){const pth=new URL(u).pathname;
   if(pth=='/functions/v1/login'){calls.push('login');return json(r,{ok:true,session:SESS,mfa:opts.tfa?'need':undefined})}
   if(pth=='/rest/v1/rpc/app_call'){const a=bd.p_action||'?';calls.push(a);
    if(a=='data'){const m=mock(role);return json(r,{ok:true,user:m.user,dv:m.dv||'',data:m.data,cashOn:m.cashOn,settings:m.settings})}
    if(a=='photo_get')return json(r,{ok:true,photos:{}});
    return json(r,{ok:true})}
   if(pth.startsWith('/functions/v1/')){calls.push(pth.slice(14));return json(r,{ok:true})}
   if(pth=='/auth/v1/token')return json(r,SESS);
   if(pth=='/auth/v1/user')return json(r,{id:'u1',factors:opts.tfa?[{id:'f1',factor_type:'totp',status:'verified'}]:[]});
   if(/\/auth\/v1\/factors\/[^/]+\/challenge$/.test(pth))return json(r,{id:'c1'});
   if(/\/auth\/v1\/factors\/[^/]+\/verify$/.test(pth)){calls.push('login2');return bd.code=='123456'?json(r,SESS):json(r,{error_code:'mfa_verification_failed'},422)}
   if(pth.startsWith('/auth/v1/'))return json(r,{});
   return json(r,{},404)}
  if(u.includes('script.google.com')){const a=bd.action||'?';calls.push(a);
    const body=(a=='login'||a=='data'||a=='login2')?mock(role):{ok:true};return json(r,body)}
  if(/fonts\.(googleapis|gstatic)\.com/.test(u))return r.continue();
  return r.abort();});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
 await p.goto(process.env.APP||DEFAULT);await p.waitForTimeout(1500);
 await p.fill('#lu','demo');await p.fill('#lp','demo');await p.click('#lb');await p.waitForTimeout(2500);
 return {b,ctx,p,errs,calls};}
module.exports=open;
if(require.main===module)(async()=>{const {b,p,errs,calls}=await open(process.argv[2]||'admin');await p.screenshot({path:'home.png'});
 const st=await p.evaluate(()=>({tab,user:USER&&USER.name,loggedIn:!!TOK&&!!USER,login:getComputedStyle(document.getElementById('login')).display}));
 console.log('calls',calls,'errs',errs,'tab',st.tab,'user',st.user,'loggedIn',st.loggedIn);await b.close();process.exit(st.loggedIn&&!errs.length?0:1)})();
