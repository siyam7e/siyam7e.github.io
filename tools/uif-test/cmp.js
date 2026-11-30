const P=require('path'),a=require(P.resolve(process.argv[2])),b=require(P.resolve(process.argv[3]));let rows=[];
// ইমোজি বাদ দিয়ে লেখা মেলানো (ইমোজি আইকনে বদলালেও আগে-পরে তুলনা হয়)
const NK=k=>k.replace(/[\p{Extended_Pictographic}\uFE0F\u2600-\u27BF]/gu,'').replace(/\s+/g,' ').trim();
for(const pg of Object.keys(b)){const A={};(a[pg]||[]).forEach(x=>A[NK(x.key)]=x);
 for(const x of b[pg]){const o=A[NK(x.key)];
  if(x.trunc)rows.push(['কাটা',pg,x.key,x.fs]);
  if(x.orphan&&!(o&&o.orphan))rows.push(['একা-শব্দ',pg,x.key,x.fs,o?o.lines:'?','→',x.lines]);
  if(o&&x.lines>o.lines)rows.push(['লাইন-বাড়ল',pg,x.key,o.fs+'→'+x.fs,o.lines+'→'+x.lines]);
  if(x.fs<12)rows.push(['এখনো-ছোট',pg,x.key,x.fs]);}}
const g={};rows.forEach(r=>{g[r[0]]=(g[r[0]]||0)+1});console.log(g);rows.forEach(r=>console.log(r.join(' | ')))
