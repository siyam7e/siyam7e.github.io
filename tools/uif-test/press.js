// চেপে ধরার আচরণ: কোথায় ব্রাউজারের মেনু/লেখা বাছাই বন্ধ, কোথায় চালু থাকা উচিত
const open=require('./app.js');
(async()=>{const {b,p,errs}=await open('admin');await p.evaluate(()=>{try{tourEnd();vpClose()}catch(e){}});
const test=async(tab,sel,label)=>{await p.evaluate(x=>{try{vpClose()}catch(e){};go(x)},tab);await p.waitForTimeout(1000);
 const r=await p.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const ev=new MouseEvent('contextmenu',{bubbles:true,cancelable:true});e.dispatchEvent(ev);return {menuBlocked:ev.defaultPrevented,select:getComputedStyle(e).userSelect||getComputedStyle(e).webkitUserSelect}},sel);
 console.log(label.padEnd(22),JSON.stringify(r))};
await test('home','.top .av','উপরের লোগো');
await test('me','.mhc .av','আমার ছবি');
await test('home','main h1','হোম শিরোনাম');
await test('home','.k','স্ট্যাট কার্ড');
await test('not','.nt p','নোটিশের লেখা');
await test('rules','.rule p','নিয়মের লেখা');
await test('pay','input','ইনপুট ঘর');
console.log('errs',errs);await b.close()})();
