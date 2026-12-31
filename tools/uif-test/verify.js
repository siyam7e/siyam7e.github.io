// বোতামের মাপ (অদৃশ্য চাপার জায়গাসহ) ও সাহায্য বোতাম কোনো লেখা ঢাকে কিনা
const open=require('./app.js');
(async()=>{const {b,p,errs}=await open(process.argv[2]||'admin');await p.evaluate(()=>tourEnd());
const tabs=["home","mem","me","mon","fin","inv","led","bank","inbox","rules","vote","rep","jrn","ntf","log","admin","cash"];
let small={},cover=[];
for(const t of tabs){await p.evaluate(x=>{vpClose();go(x)},t);await p.waitForTimeout(1300);
 const r=await p.evaluate(()=>{const o=[];document.querySelectorAll('button,a,input:not([type=checkbox]):not([type=radio]),select,summary,[onclick]').forEach(e=>{if(e.closest('svg,#side'))return;const s=getComputedStyle(e),rc=e.getBoundingClientRect();if(s.display=='none'||s.visibility=='hidden'||!rc.width)return;let w=rc.width,h=rc.height;const a=getComputedStyle(e,'::after');if(a.content!='none'&&a.position=='absolute'){const t=-parseFloat(a.top)||0,l=-parseFloat(a.left)||0;h+=2*Math.max(0,t);w+=2*Math.max(0,l)}if(h<44||w<44)o.push((e.innerText||e.getAttribute('aria-label')||e.className||e.tagName).toString().trim().slice(0,16).replace(/\n/g,' ')+' '+Math.round(w)+'x'+Math.round(h))});return o});
 r.forEach(x=>small[x]=(small[x]||0)+1);
 // স্ক্রল করে প্রতিটি অবস্থানে সাহায্য বোতাম লেখা ঢাকে কিনা
 const H=await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight);
 for(let y=0;y<=H;y+=300){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(260);
  const c=await p.evaluate(()=>{const f=document.getElementById('fab');if(!f)return null;const vis=!f.classList.contains('off')&&!f.classList.contains('cv');if(!vis)return null;const r=f.querySelector('.fbb').getBoundingClientRect();for(const e of document.querySelectorAll('#m *')){if(![...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim()))continue;const g=document.createRange();g.selectNodeContents(e);for(const q of g.getClientRects())if(q.width&&q.bottom>=r.top&&q.top<=r.bottom&&q.right>=r.left&&q.left<=r.right)return e.innerText.slice(0,30)}return null});
  if(c)cover.push(t+'@'+y+': '+c)}
}
console.log('ছোট টার্গেট:',small);console.log('ঢাকা লেখা:',cover);console.log('ত্রুটি:',errs);await b.close()})();
