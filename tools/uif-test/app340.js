// অ্যাপ v340: রিমাইন্ডার বার্তা বদলানোর কোড আর অতিরিক্ত চাঁদা (মাস ছাড়া) যোগ করার সুবিধা — দুটোই বাদ
// চালান: node app340.js
const open=require('./app.js');
const ok=(c,m)=>{if(!c){console.log("✗ "+m);process.exitCode=1}else console.log("✓ "+m)};
(async()=>{
 const {b,p,errs}=await open('admin');
 const r=await p.evaluate(async()=>{const o={};
  o.fn=["tplEd","tplPrev","tplIns","tplSave","tplReset"].filter(k=>typeof window[k]=="function");
  CTAB="oth";go("cash");await new Promise(z=>setTimeout(z,400));
  o.rmc=!!document.getElementById("rmc");o.rte=document.querySelectorAll(".rte,#rt_t").length;o.pv=!!document.querySelector(".rmpv .rtp");
  o.msg=remMsg(remList()[0]||{n:"ক",ms:[{m:0,exp:1000,paid:0,due:1000}],paid:0,due:1000,fs:[],fd:0},0);
  ATAB="acc";go("admin");await new Promise(z=>setTimeout(z,400));
  const sel=document.getElementById("sp_mo");o.sel=!!sel;
  if(sel){o.first=sel.options[0].textContent;o.vals=[...sel.options].map(x=>x.value);}
  o.cnt=String(document.body.innerHTML).includes("অতিরিক্ত চাঁদা যোগ");
  let called=null;const A=window.act;window.act=(a,q)=>{called=[a,q]};
  document.getElementById("sp_a").value="500";sel.value="";spcAdd();o.noMon=called;
  sel.value="2";spcAdd();o.withMon=called&&called[0];window.act=A;
  const h=HLP.find(x=>x[0]=="a_spc");o.h=h[3].bn[0]+" | "+h[3].bn[1].join(" ");
  return o});
 ok(!r.fn.length,"রিমাইন্ডার বার্তা বদলানোর ফাংশন নেই "+r.fn);
 ok(r.rmc&&!r.rte&&r.pv,"রিমাইন্ডার কার্ড আছে, বার্তা বদলানোর ঘর নেই, নমুনা বার্তা দেখায়");
 ok(/আসসালামু আলাইকুম/.test(r.msg)&&/যথাসময়ে পরিশোধ/.test(r.msg),"রিমাইন্ডার বার্তা ঠিক লেখায় তৈরি হয়");
 ok(r.sel&&/মাস বাছাই করুন/.test(r.first)&&r.vals.length==13,"বিশেষ চাঁদার ফর্মে \"মাস নেই\" বিকল্প নেই — প্রথমে \"মাস বাছাই করুন\"");
 ok(!r.cnt,"\"বিশেষ / অতিরিক্ত চাঁদা যোগ\" লেখা আর নেই");
 ok(r.noMon===null,"মাস না দিলে সার্ভারে পাঠায় না");
 ok(r.withMon=="spc_add","মাস দিলে বিশেষ চাঁদা আগের মতোই যোগ হয়");
 ok(/বিশেষ চাঁদা/.test(r.h)&&!/মাস না দিলে/.test(r.h),"সাহায্য: অতিরিক্ত চাঁদা যোগের পুরোনো নিয়ম নেই");
 ok(!errs.length,"JS ত্রুটি নেই "+JSON.stringify(errs));
 await b.close();
})();
