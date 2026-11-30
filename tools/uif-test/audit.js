// আজ বদলানো সব পর্দার স্বয়ংক্রিয় পরীক্ষা: একা শব্দ, কাটা লেখা, কার্ডের নিচে ফাঁক নেই, পর্দার বাইরে যাওয়া
const open=require(process.env.T+'/app.js');
const SCAN=()=>{const out=[];const vis=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!='none'&&s.visibility!='hidden'&&r.width>0&&r.height>0&&!e.closest('#side:not(.on),svg,.top,#toast,textarea,input,select')};
 document.querySelectorAll('#m *').forEach(e=>{if(!vis(e))return;const tn=[...e.childNodes].filter(n=>n.nodeType==3&&n.textContent.trim());if(!tn.length)return;const lines={};
  tn.forEach(n=>{const re=/\S+/g;let m;while(m=re.exec(n.textContent)){const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);const rc=r.getClientRects();if(!rc.length)continue;const t=Math.round(rc[0].top/6);(lines[t]=lines[t]||[]).push(m[0])}});
  const ks=Object.keys(lines).map(Number).sort((a,b)=>a-b);if(ks.length>=2){const last=lines[ks[ks.length-1]];if(last.length==1&&last[0].length<=10)out.push('একা শব্দ: “'+e.innerText.replace(/\s+/g,' ').slice(0,50)+'”')}
  if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow!='visible')out.push('কাটা: “'+e.innerText.slice(0,30)+'”');
  const r=e.getBoundingClientRect();if(r.right>innerWidth+1)out.push('পর্দার বাইরে: “'+e.innerText.slice(0,30)+'”')});
 document.querySelectorAll('#m section.card').forEach(c=>{const cr=c.getBoundingClientRect();let mx=0;c.querySelectorAll('*').forEach(x=>{const s=getComputedStyle(x);if(s.display=='none'||s.visibility=='hidden'||s.position=='absolute'||s.position=='fixed')return;const b=x.getBoundingClientRect();if(!b.height||b.width>=cr.width-4)return;const own=[...x.childNodes].some(n=>n.nodeType==3&&n.textContent.trim());const bx=['BUTTON','INPUT','IMG','SELECT','TEXTAREA'].includes(x.tagName)||parseFloat(s.borderBottomWidth)>0;if(own||bx)mx=Math.max(mx,b.bottom)});const g=Math.round(cr.bottom-mx);if(mx&&g<10)out.push('কার্ডের নিচে ফাঁক '+g+'px: '+((c.querySelector('.ch')||c).innerText.replace(/\s+/g,' ').slice(0,30)))});
 return [...new Set(out)]};
(async()=>{const res={};for(const dev of ['Pixel 7','Galaxy S8']){process.env.DEV=dev;const {b,p,errs}=await open('admin');await p.evaluate(()=>{try{tourEnd();vpClose()}catch(e){}});
 const views=[['pay','w'],['pay','f'],['pay','r'],['cash','pay'],['cash','cin'],['cash','bd'],['cash','oth'],['admin',''],['fin',''],['home',''],['me','']];
 for(const [t,s] of views){await p.evaluate(([t,s])=>{try{vpClose()}catch(e){};if(t=='pay')PT=s;if(t=='cash')CTAB=s;go(t);scrollTo(0,0)},[t,s]);await p.waitForTimeout(1200);await p.evaluate(()=>{try{vpClose()}catch(e){}});const r=await p.evaluate(SCAN);if(r.length)res[dev+' · '+t+(s?'/'+s:'')]=r}
 if(errs.length)res[dev+' errs']=errs;await b.close()}
 console.log(JSON.stringify(res,null,1))})();
