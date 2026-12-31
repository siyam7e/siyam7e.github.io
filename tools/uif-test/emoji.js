// অ্যাপের কাঠামোয় (মেনু, স্ট্যাট কার্ড, কার্ডের শিরোনাম, বোতাম…) কোন ইমোজি আইকন হিসেবে আছে — সব পেজ ঘুরে তালিকা
// নোটিশ/বার্তার লেখার ইমোজি গোনা হয় না
const open=require('./app.js');
const SEL=process.env.SEL||'.ii,.ic,.ch,.b2,.qb,.att,.gqi,.yri,.ai,.hsr .ii,.row,.it,.mt2,.fchip,.b';
(async()=>{const agg={};for(const role of ['admin','member']){const {b,p}=await open(role);await p.evaluate(()=>{try{tourEnd();hsClose()}catch(e){}});
 const tabs=role=='admin'?["home","mem","me","mon","fin","pay","inv","led","bank","inbox","rules","vote","rep","admin","cash","jrn","help","ntf","log"]:["home","me","mon","fin","pay"];
 for(const t of [...tabs,'menu']){if(t=='menu')await p.evaluate(()=>mn(1));else await p.evaluate(x=>{try{vpClose()}catch(e){};mn(0);go(x)},t);await p.waitForTimeout(1000);
  const r=await p.evaluate(sel=>{const o=[];const re=/^\s*((?:\p{Extended_Pictographic}|[☀-➿])️?)/u;
   document.querySelectorAll(sel).forEach(el=>{if(el.closest('.nt,.rule,.vpd,#prt'))return;const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);while(w.nextNode()){const v=w.currentNode.nodeValue;if(!v.trim())continue;const m=v.match(re);if(m)o.push(m[1]+'|'+(el.className.split?el.className.split(' ')[0]:'')+'|'+v.trim().slice(0,22));break}});return o},SEL);
  r.forEach(x=>{const [e,c,tx]=x.split('|');agg[e]=agg[e]||{n:0,c:new Set(),ex:tx};agg[e].n++;agg[e].c.add(c)});}
 await b.close()}
 const ks=Object.keys(agg).sort((a,b)=>agg[b].n-agg[a].n);console.log('মোট',ks.length,'ধরনের ইমোজি');
 ks.forEach(k=>console.log(k,String(agg[k].n).padStart(3),[...agg[k].c].join(','),'|',agg[k].ex))})();
