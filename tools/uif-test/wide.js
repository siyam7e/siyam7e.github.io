// চওড়া ফন্টের ফোন অনুকরণ: ছকের মাসের নাম ও সদস্যের নাম ইচ্ছে করে বড় করে (ডিফল্ট ১.৩ গুণ; Samsung-এর বাংলা ফন্ট প্রায় এতটাই চওড়া)
// "সদস্য × মাস" ছকের মাসের নামগুলো একটার গায়ে আরেকটা লাগে কিনা, আর নাম কাটা পড়ে কিনা দেখে।
// ব্যবহার: node wide.js [গুণ, ডিফল্ট 1.3]  · DEV="Galaxy S8" দিলে ছোট ফোন
const open=require('./app.js');const extra=process.argv[2]||'1.3';
(async()=>{const {b,p,errs}=await open('admin');await p.evaluate(()=>{try{tourEnd();vpClose()}catch(e){}});
await p.evaluate(()=>go('mon'));await p.waitForTimeout(1200);
for(const ex of ['1',extra]){
 await p.evaluate(ex=>{let st=document.getElementById('wide');if(!st){st=document.createElement('style');st.id='wide';document.head.appendChild(st)}st.textContent=ex=='1'?'':`.mx2 thead th{font-size:calc(12px*${ex})!important}.mxr td:first-child{font-size:calc(14px*${ex})!important}`},ex);
 await p.waitForTimeout(300);
 const r=await p.evaluate(()=>{const th=[...document.querySelectorAll('.mx2 thead th')].slice(1);const box=e=>{const g=document.createRange();g.selectNodeContents(e.firstElementChild||e);return g.getBoundingClientRect()};
  let ov=[];for(let i=0;i<th.length;i++)for(let j=i+1;j<th.length;j++){const a=box(th[i]),b=box(th[j]);if(a.right>b.left-2&&b.right>a.left-2&&a.bottom>b.top&&b.bottom>a.top)ov.push(th[i].innerText+'+'+th[j].innerText)}
  const names=[...document.querySelectorAll('.mxn')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent);
  return {overlap:ov,cut:names}});
 console.log(`ফন্ট ${ex} গুণ:`,'লেগে যাওয়া মাস',JSON.stringify(r.overlap),'| কাটা নাম',JSON.stringify(r.cut));
 if(ex!='1'){const c=await p.evaluateHandle(()=>document.querySelector('.mx2').closest('.card'));await c.asElement().scrollIntoViewIfNeeded();await c.asElement().screenshot({path:'wide.png'})}
}
console.log('errs',errs);await b.close()})();
