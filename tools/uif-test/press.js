// চেপে ধরার আচরণ (v240):
// - contextmenu কোথাও আটকানো হয় না (আটকালে ব্রাউজার চাপকে "কাজে লেগেছে" ধরে ফোন কাঁপায়)
// - ছবি আঙুলের চাপ নেয় না (চাপ নিচের অংশে যায়), তাই ব্রাউজারের ছবি-মেনু আসে না
// - লেখা বাছাই শুধু স্থায়ী বার্তা, নিয়ম ও ইনপুটে
const open=require('./app.js');
(async()=>{const {b,p,errs}=await open('admin');await p.evaluate(()=>{try{tourEnd();vpClose()}catch(e){}});
const test=async(tab,sel,label)=>{await p.evaluate(x=>{try{vpClose()}catch(e){};mn(0);go(x)},tab);await p.waitForTimeout(1000);
 const r=await p.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;e.scrollIntoView({block:'center'});const rc=e.getBoundingClientRect();const hit=document.elementFromPoint(rc.left+rc.width/2,rc.top+rc.height/2);const ev=new MouseEvent('contextmenu',{bubbles:true,cancelable:true});(hit||e).dispatchEvent(ev);return {চাপ_পায়:hit?hit.tagName.toLowerCase()+(hit.className&&typeof hit.className=='string'?'.'+hit.className.split(' ')[0]:''):'-',মেনু_আটকানো:ev.defaultPrevented,বাছাই:getComputedStyle(e).userSelect}},sel);
 console.log(label.padEnd(20),JSON.stringify(r))};
await test('home','.top .av','উপরের লোগো');
await test('me','.mhc .av','আমার ছবি');
await test('home','main h1','হোম শিরোনাম');
await test('home','.k','স্ট্যাট কার্ড');
await test('inbox','.nfp p','স্থায়ী বার্তার লেখা');
await test('rules','.rule p','নিয়মের লেখা');
await test('pay','input','ইনপুট ঘর');
// v403: হেডারের পুরনো লোগো-বোতাম (.top .avw) আর নেই — নতুন হেডারের লোগো শুধু দেখানোর জন্য; হোমে ফেরা এখন নিচের "হোম" বোতামে
await p.evaluate(()=>go('me'));await p.waitForTimeout(800);await p.click('#bnav button[onclick*="\'home\'"]');await p.waitForTimeout(800);
console.log('নিচের হোম বোতাম চাপলে পেজ:',await p.evaluate(()=>tab));
console.log('হেডারে লোগো দেখা যায়:',await p.evaluate(()=>{const e=document.querySelector('.top .tbrand .tlg');return!!e&&e.complete&&e.naturalWidth>0}));
console.log('errs',errs);await b.close()})();
