// অ্যাপ v418: বছর বদলের সময় চলতি মাস, আগাম জরিমানা বন্ধ, বাড়ানো শেষ সময়, নেট ছাড়া সাদা পর্দা, ছবির ধরন, সোর্সে নাম নেই
// চালান: node jan418.js
const open=require('./app.js');
const ok=(c,m)=>{console.log((c?'✓ ':'✗ ')+m);if(!c)process.exitCode=1};
(async()=>{const {b,p,errs}=await open('admin');
 const at=async(t,year,jdl,fn)=>{await p.clock.setFixedTime(new Date(t));return p.evaluate(`(()=>{SET.year=${year};SET.jdl=${jdl};return (${fn})()})()`)};
 let r=await at('2027-01-03T06:00:00Z',2026,0,()=>({m:curM(),f:faDef(),e:faEarly(faDef())}));
 ok(r.m==11&&r.f==11&&!r.e,'৩ জানুয়ারি, বছর বন্ধ হয়নি: চলতি মাস ডিসেম্বর, জরিমানা বসানো যায়');
 r=await at('2027-01-03T06:00:00Z',2027,0,()=>({m:curM(),f:faDef(),e:faEarly(faDef()),dec:faEarly(11)}));
 ok(r.m==0&&r.f==0&&r.e&&r.dec,'৩ জানুয়ারি, বছর বন্ধ: জানুয়ারি ও ভবিষ্যতের ডিসেম্বরে জরিমানা বন্ধ');
 r=await at('2026-12-28T06:00:00Z',2027,0,()=>({m:curM(),e:faEarly(faDef())}));
 ok(r.m==0&&r.e,'ডিসেম্বরেই বছর বন্ধ: চলতি মাস জানুয়ারি, জরিমানা বন্ধ');
 r=await at('2026-12-03T06:00:00Z',2026,0,()=>({m:curM(),f:faDef()}));ok(r.m==11&&r.f==10,'৩ ডিসেম্বর: জরিমানার মাস নভেম্বর');
 r=await at('2026-12-06T06:00:00Z',2026,0,()=>faDef());ok(r==11,'৬ ডিসেম্বর: জরিমানার মাস ডিসেম্বর');
 const J=Date.UTC(2027,0,15,21);
 r=await at('2027-01-12T06:00:00Z',2027,J,()=>({d:ownDlC(2027,0,360),f:ownDlC(2027,1,360),e:faEarly(0)}));
 ok(r.d==J&&r.f==Date.UTC(2027,1,5,18)&&r.e,'বাড়ানো শেষ সময় জরিমানার হিসাবেও ধরা হয়; ফেব্রুয়ারি আগের মতো');
 r=await p.evaluate(async()=>{const o=sbRaw,k=sbTok;sbTok=async()=>'t';const g=async t=>{sbRaw=async()=>({j:new Blob(['abc'],{type:t})});return sbImg('photos','x')};const a=[await g('image/jpeg'),await g('image/jpeg;x="><img src=q>"'),await g('text/html')];sbRaw=o;sbTok=k;return a});
 ok(r[0].startsWith('data:image/jpeg;base64,')&&r[1]==r[0]&&r[2]==='','ছবির ধরন পরিষ্কার হয়, ছবি না হলে বাদ');
 r=await p.evaluate(()=>{render=()=>{throw new Error('x')};offline();return document.getElementById('m').innerText});
 ok(/আবার চেষ্টা/.test(r),'আঁকায় ভুল হলেও "সংযোগ হয়নি" বার্তা ও বোতাম আসে');
 const s=require('fs').readFileSync(require('path').resolve(__dirname,'../../index.html'),'utf8');
 ok(/members:\[\],fines:\[\]/.test(s)&&/const NMS=\{\}/.test(s),'সোর্সে সদস্যদের তালিকা নেই');
 ok(!errs.length,'পেজে কোনো ভুল নেই '+errs);await b.close()})();
