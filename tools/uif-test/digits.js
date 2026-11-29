// টাকার অঙ্ক ও সংখ্যা কোথায় বাংলা অঙ্কে (০-৯) আর কোথায় ইংরেজি অঙ্কে (0-9) — পেজ ধরে গণনা ও উদাহরণ
const open=require('./app.js');
(async()=>{const {b,p}=await open('admin');await p.evaluate(()=>{try{tourEnd()}catch(e){}});
const tabs=["home","mem","me","mon","fin","pay","inv","led","bank","rep","cash","admin"];const tot={bnTk:0,enTk:0,bnNum:0,enNum:0};
for(const t of tabs){await p.evaluate(x=>{try{vpClose()}catch(e){};go(x)},t);await p.waitForTimeout(1200);
 const r=await p.evaluate(()=>{const o={bnTk:[],enTk:[],bnNum:[],enNum:[],tab:0};const w=document.createTreeWalker(document.getElementById('m'),NodeFilter.SHOW_TEXT);
  while(w.nextNode()){const n=w.currentNode,s=n.nodeValue,el=n.parentElement;if(!el||!el.offsetParent)continue;const ctx=(el.closest('[class]')||el).innerText.replace(/\s+/g,' ').slice(0,40);
   (s.match(/[০-৯][০-৯,]*\s*৳|৳\s*[০-৯][০-৯,]*/g)||[]).forEach(x=>o.bnTk.push(ctx));
   (s.match(/[0-9][0-9,]*\s*৳|৳\s*[0-9][0-9,]*/g)||[]).forEach(x=>o.enTk.push(ctx));
   if(!/৳/.test(s)){(s.match(/[০-৯]+/g)||[]).forEach(()=>o.bnNum.push(ctx));(s.match(/[0-9]+/g)||[]).forEach(()=>o.enNum.push(ctx))}}
  const tn=[...document.querySelectorAll('#m td,#m .mtr b,#m .frr b,#m .k b')];o.tab=tn.filter(e=>getComputedStyle(e).fontVariantNumeric.includes('tabular')).length+'/'+tn.length;return o});
 for(const k of ['bnTk','enTk','bnNum','enNum'])tot[k]+=r[k].length;
 console.log(t.padEnd(6),'৳বাংলা',String(r.bnTk.length).padStart(3),'৳ইংরেজি',String(r.enTk.length).padStart(3),'| সংখ্যা বাংলা',String(r.bnNum.length).padStart(3),'ইংরেজি',String(r.enNum.length).padStart(3),'| tabular',r.tab);
 if(r.bnTk.length&&r.enTk.length)console.log('        বাংলা৳ উদাহরণ:',[...new Set(r.bnTk)].slice(0,3).join(' ¦ '));
}
console.log('মোট',JSON.stringify(tot));await b.close()})();
