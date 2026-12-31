// প্রতিটি পেজে কোন অ্যানিমেশন বিরতিহীন (infinite) চলছে তার তালিকা
const open=require('./app.js');
(async()=>{const agg={};for(const role of ['admin','member']){const {b,p}=await open(role);await p.evaluate(()=>{try{tourEnd();hsClose()}catch(e){}});
 const tabs=role=='admin'?["home","mem","me","mon","fin","pay","inv","led","bank","inbox","rules","vote","rep","admin","cash","jrn","help","ntf","log"]:["home","me","mon","fin","pay"];
 for(const t of [...tabs,'menu']){if(t=='menu')await p.evaluate(()=>mn(1));else await p.evaluate(x=>{try{vpClose()}catch(e){};go(x)},t);await p.waitForTimeout(1500);
  const r=await p.evaluate(()=>document.getAnimations().filter(a=>a.effect&&a.effect.getTiming().iterations===Infinity&&a.playState=='running').map(a=>{const e=a.effect.target;const pe=a.effect.pseudoElement||'';const c=e?(e.tagName.toLowerCase()+(typeof e.className=='string'&&e.className?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):(e.id?'#'+e.id:''))):'?';return (a.animationName||'?')+' '+c+pe+' ('+Math.round(a.effect.getTiming().duration)+'ms)'}));
  r.forEach(x=>{agg[x]=agg[x]||{n:0,tabs:new Set()};agg[x].n++;agg[x].tabs.add(role[0]+':'+t)});}
 await b.close()}
 Object.entries(agg).sort((a,b)=>b[1].n-a[1].n).forEach(([k,v])=>console.log(String(v.n).padStart(3),k,'|',[...v.tabs].slice(0,8).join(',')))})();
