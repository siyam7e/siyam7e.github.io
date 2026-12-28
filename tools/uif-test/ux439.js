// অ্যাপ v439: "টাকা পাঠানোর নাম্বার" — বিকাশ/নগদ ও নাম্বার এক বাক্সে
// চালান: node ux439.js [ছবির ফোল্ডার]
const open=require('./app.js'),O=process.argv[2];
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{const {b,p,errs}=await open('member'),w=t=>p.waitForTimeout(t),E=(f,a)=>p.evaluate(f,a);
await E(()=>{tourEnd();tourStart=welcomeCheck=()=>{};['uq','vpop','npp','iosp','hmv'].forEach(i=>document.getElementById(i)?.remove());SET.pay={num:'01711223344',type:'both'};go('pay')});
for(const l of ['bn','en'])for(const ty of ['both','bk','ng',''])for(const W of [320,351,360,384,412,430]){await p.setViewportSize({width:W,height:W==320?568:839});await E(([l,ty])=>{L=l;SET.pay.type=ty;PT='w';render(1)},[l,ty]);await w(250);
const r=await E(()=>{const x=document.querySelector('.pynb').getBoundingClientRect(),c=document.querySelector('.pynn .cpb2').getBoundingClientRect(),n=document.getElementById('pnum'),li=[...document.querySelectorAll('.pyv li')];return[li.length,new Set(li.map(e=>Math.round(e.offsetWidth))).size<=1,li.every(e=>e.scrollWidth<=e.clientWidth),c.right<=x.right,n.scrollWidth<=n.clientWidth+1,document.documentElement.scrollWidth<=innerWidth,n.getBoundingClientRect().right<=c.left||n.getBoundingClientRect().bottom<=c.top]});
ok(r[0]==({both:2,bk:1,ng:1}[ty]||0)&&r.slice(1).every(Boolean),`${l} ${ty||'ধরন নেই'} ${W}px: সব ধরে, কিছু কাটা নেই`,r);
if(O&&l=='bn'&&W==412&&ty)await p.screenshot({path:O+'/v439_'+ty+'.png'})}
await E(()=>{L='bn';SET.pay.type='both';render(1)});await w(200);await p.click('.pynn .cpb2');await w(300);const r=await E(()=>[document.querySelector('.cpb2.ok')!=null,document.querySelector('.pynb.cpd')!=null]);ok(r[0]&&r[1],'কপি বোতাম আগের মতো কাজ করে',r);
ok(!errs.length,'JS ত্রুটি নেই',errs);await b.close()})();
