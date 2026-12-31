// প্রতিটি পেজের প্রতিটি লেখার মাপ: ফন্ট, লাইন সংখ্যা, কাটা পড়া, একা শব্দ
const open=require('./app.js');const fs=require('fs');
const out=process.argv[2]||'base.json', shots=process.argv[3]||'';
const MEAS=()=>{const res=[];const seen={};
 const vis=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!='none'&&s.visibility!='hidden'&&s.opacity!='0'&&r.width>0&&r.height>0&&!e.closest('#side:not(.on)')&&!e.closest('svg')};
 document.querySelectorAll('body *').forEach(e=>{if(!vis(e))return;const tn=[...e.childNodes].filter(n=>n.nodeType==3&&n.textContent.trim());if(!tn.length)return;
  const txt=e.innerText.replace(/\s+/g,' ').trim();if(!txt||txt.length<2)return;
  const k=txt.slice(0,40);seen[k]=(seen[k]||0)+1;const key=k+'#'+seen[k];
  const s=getComputedStyle(e);const tops=new Set();const words=[];
  tn.forEach(n=>{const re=/\S+/g;let m;while(m=re.exec(n.textContent)){const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);const rc=r.getClientRects();if(!rc.length)continue;const top=Math.round(rc[0].top);words.push(top);rc.length>1?[...rc].forEach(x=>tops.add(Math.round(x.top))):tops.add(top)}});
  // group tops within 4px
  const ts=[...tops].sort((a,b)=>a-b).filter((t,i,a)=>i==0||t-a[i-1]>4);
  const last=ts[ts.length-1];const lastWords=words.filter(t=>Math.abs(t-last)<=4).length;
  const trunc=(s.textOverflow=='ellipsis'||s.overflow=='hidden'||s.overflowX=='hidden')&&e.scrollWidth>e.clientWidth+1;
  res.push({key,fs:parseFloat(s.fontSize),lines:ts.length,orphan:ts.length>1&&lastWords==1&&words.length>2,trunc,nowrap:s.whiteSpace=='nowrap'});});
 return res};
(async()=>{const all={};for(const role of ['admin','member']){
 const {b,p,errs}=await open(role);await p.evaluate(()=>{try{tourEnd();hsClose()}catch(e){}});
 const tabs=role=='admin'?["home","mem","me","mon","fin","pay","inv","led","bank","inbox","rules","vote","rep","admin","cash","jrn","help","ntf","log"]:["home","me","mon","fin","pay"];
 for(const t of tabs){await p.evaluate(x=>{try{vpClose()}catch(e){};go(x)},t);await p.waitForTimeout(1300);await p.evaluate(()=>{try{vpClose();document.querySelectorAll('#vpop,#gqv,#hmv').forEach(e=>e.remove())}catch(e){}});
  all[role+':'+t]=await p.evaluate(MEAS);if(shots)await p.screenshot({path:`${shots}/${role}-${t}.png`,fullPage:true});}
 // side menu
 await p.evaluate(()=>mn(1));await p.waitForTimeout(600);all[role+':menu']=await p.evaluate(MEAS);if(shots)await p.screenshot({path:`${shots}/${role}-menu.png`});
 if(errs.length)console.log(role,'ERRORS',errs);await b.close();}
 fs.writeFileSync(out,JSON.stringify(all));
 let n=0,tiny=0,orph=0,tr=0;for(const v of Object.values(all))for(const x of v){n++;if(x.fs<12)tiny++;if(x.orphan)orph++;if(x.trunc)tr++}
 console.log(out,'texts',n,'tiny<12',tiny,'orphans',orph,'truncated',tr)})();
