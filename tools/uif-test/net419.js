// অ্যাপ v419: উত্তর হারালে একই নম্বরে (rid) আবার পাঠানো, দুবার জমা না হওয়া, ঝুলে না থাকা, বছর শেষের আগে বন্ধ নয়
// চালান: node net419.js
const open=require('./app.js');
const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{const {b,ctx,p,errs}=await open('admin');
 let mode='ok',log=[],done={};
 // নকল সার্ভার: একই rid-এ একবারই জমা; mode অনুযায়ী উত্তর হারায় বা ঝুলে থাকে
 await ctx.route('**/rest/v1/rpc/app_call',async r=>{const q=r.request();if(q.method()=='OPTIONS')return r.fallback();const d=JSON.parse(q.postData());if(d.p_action=='data'||d.p_action=='ping'||d.p_action=='photo_get')return r.fallback();
  const id=d.p.rid,js=x=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(x)}).catch(()=>{});log.push({a:d.p_action,rid:id});
  if(mode=='bad')return js({ok:false,error:'ভুল'});
  const dup=!!done[id];if(id)done[id]=(done[id]||0)+(dup?0:1);
  if(mode=='lose1'){mode='ok';return r.abort('connectionreset')}if(mode=='lose')return r.abort('connectionreset');
  if(mode=='hang')return;
  return js({ok:true,dup:dup||undefined})});
 const run=(a,v)=>p.evaluate(async([a,v])=>{UQOK=Date.now();const t0=performance.now();const r=await act(a,v);return{r:!!r,ms:performance.now()-t0,toast:document.getElementById('toast').textContent,busy:document.getElementById('busy').style.display}},[a,v]);
 const n=()=>Object.keys(done).length,rs=()=>{log=[];done={}};
 const L={type:'in',amount:5000,date:'2026-12-20',cat:'x'};
 let r=await run('led_add',L);ok(r.r&&n()==1&&/^[0-9a-f]{32}$/.test(log[0].rid),'সাধারণ জমা: একটি এন্ট্রি, সঠিক নম্বর',{r,log});
 r=await run('led_add',L);ok(r.r&&n()==2,'সফল হওয়ার পর ইচ্ছে করে একই এন্ট্রি আবার দেওয়া যায়',{r,log});
 rs();mode='lose1';r=await run('led_add',L);ok(r.r&&log.length==2&&log[0].rid==log[1].rid&&n()==1,'উত্তর হারালে নিজে আবার চেষ্টা, এন্ট্রি একটিই',{r,log});
 rs();mode='lose';r=await run('led_add',L);ok(!r.r&&/দুবার জমা হবে না/.test(r.toast)&&log.length==2,'দুবারই হারালে পরিষ্কার বার্তা',r);
 mode='ok';r=await run('led_add',L);ok(r.r&&n()==1&&/আগেই সংরক্ষিত/.test(r.toast),'পরে আবার চাপলে নতুন এন্ট্রি হয় না',{r,log});
 rs();mode='lose';await run('led_add',L);mode='ok';r=await run('led_add',{...L,amount:6000});ok(r.r&&n()==2,'তথ্য বদলালে আলাদা এন্ট্রি',{r,log});
 rs();mode='lose';await run('led_add',L);mode='ok';await run('led_add',{...L,amount:7000});r=await run('led_add',L);ok(n()==2&&/আগেই সংরক্ষিত/.test(r.toast),'মাঝে অন্য এন্ট্রি দিলেও আগেরটি দুবার হয় না',{r,log});
 rs();mode='bad';r=await run('led_add',L);ok(!r.r&&log.length==1&&/ভুল/.test(r.toast),'সার্ভার মানা করলে আবার পাঠায় না',{r,log});
 rs();mode='hang';r=await p.evaluate(()=>{SB_T=1500}).then(()=>run('led_add',L));ok(!r.r&&r.busy=='none'&&r.ms<8000,'সার্ভার চুপ থাকলে অপেক্ষার পর্দা নিজে সরে',r);
 const at=(t,f)=>p.clock.setFixedTime(new Date(t)).then(()=>p.evaluate(f));
 const y=()=>{SET.year=2026;return[ycEarly(2026),ycTxt(2026)]};
 r=[await at('2026-12-31T20:59:00Z',y),await at('2026-12-31T21:00:00Z',y)];ok(r[0][0]&&!r[1][0]&&/২০২৬ সাল/.test(r[0][1]),'বছর বন্ধ শুধু ১ জানুয়ারি থেকে',r);
 ok(!errs.length,'পেজে কোনো ভুল নেই',errs);await b.close()})();
