/* ---- Supabase সংযোগ: পুরনো Apps Script-এর মতো একই প্রশ্ন-উত্তর ({action,…} → {ok,…}) ----
   অ্যাপে শুধু প্রজেক্টের ঠিকানা ও সাধারণ (publishable) চাবি; গোপন চাবি কখনো নয়।
   বেশিরভাগ কাজ → ডাটাবেসের app_call; লগইন/পাসওয়ার্ড/ব্যবহারকারী → Edge Function; 2FA → Supabase Auth; ছবি → Storage */
const SB_ENV="test";/* "test" = UIF Test (নকল তথ্য), "prod" = আসল। আসলে বদলানো শুধু অনুমতি পেলে */
const SBU=SB_ENV=="prod"?"https://ggssyccbhnbozkwsslnh.supabase.co":"https://hmlqyaoymubngzolilwd.supabase.co",
SBK=SB_ENV=="prod"?"sb_publishable_LWSBcNxyM3MgE80MsLv5JQ_P1n_FkW9":"sb_publishable_oZ-ACQTuHPC6IZsb2XJqJw_Gv20vhOz";
let SBS=null,SBR=null;try{SBS=JSON.parse(localStorage.getItem("uif_sb")||"null")}catch(e){}
function sbSet(s){SBS=s;try{s?localStorage.setItem("uif_sb",JSON.stringify(s)):localStorage.removeItem("uif_sb")}catch(e){}}
const sbSess=(x,old)=>({a:x.access_token,r:x.refresh_token,e:Date.now()+((x.expires_in||3600)-60)*1000,f:old&&old.f});
/* একটি অনুরোধ; নেটওয়ার্ক না থাকলে fetch নিজেই ভুল ছোড়ে ("net") */
async function sbRaw(path,o){o=o||{};const h={apikey:SBK};if(o.tok)h.Authorization="Bearer "+o.tok;let body;
if(o.raw!==undefined)body=o.raw;else if(o.b!==undefined){body=JSON.stringify(o.b);h["Content-Type"]="application/json"}
const r=await fetch(SBU+path,{method:o.m||"POST",credentials:"omit",headers:Object.assign(h,o.h||{}),body});
if(o.blob)return{s:r.status,j:r.ok?await r.blob():null};const tx=await r.text();let j=null;try{j=tx?JSON.parse(tx):null}catch(e){j=null}return{s:r.status,j}}
/* চালু টোকেন; মেয়াদ ফুরোলে একবারই নতুন করে আনে */
async function sbTok(force){if(!SBS)return null;if(!force&&Date.now()<SBS.e)return SBS.a;
if(!SBR)SBR=(async()=>{const old=SBS,r=await sbRaw("/auth/v1/token?grant_type=refresh_token",{b:{refresh_token:old.r}});
if(r.s==200&&r.j&&r.j.access_token){if(SBS===old)sbSet(sbSess(r.j,old));return SBS&&SBS.a}
if(r.s>=400&&r.s<500){if(SBS===old)sbSet(null);return null}throw new Error("srv")})().finally(()=>{SBR=null});return SBR}
const SB_OUT={ok:false,auth:false,kicked:false,kick:"",error:"login_required"};
async function sbRpc(action,p){let tk=await sbTok();if(!tk)return SB_OUT;let r=await sbRaw("/rest/v1/rpc/app_call",{tok:tk,b:{p_action:action,p:p||{}}});
if(r.s==401){tk=await sbTok(1);if(!tk)return SB_OUT;r=await sbRaw("/rest/v1/rpc/app_call",{tok:tk,b:{p_action:action,p:p||{}}});if(r.s==401)return SB_OUT}
if(r.s!=200||!r.j||typeof r.j!="object"){try{console.warn("UIF sb:",r.s,r.j&&(r.j.message||r.j.code))}catch(e){}throw new Error("srv")}return r.j}
/* Edge Function-এর উত্তর পুরনো ধাঁচে */
async function sbFn(name,b){const tk=await sbTok();if(!tk)return SB_OUT;const r=await sbRaw("/functions/v1/"+name,{tok:tk,b});const j=r.j;
if(!j||typeof j!="object")throw new Error("srv");if(j.ok)return j;
if(j.error=="login_required")return SB_OUT;if(j.error=="suspended")return{ok:false,auth:false,kicked:true,kick:"s",error:"kicked"};
if(j.error=="maint"||j.error=="must_change_pw"||j.error=="must_2fa")return{ok:false,error:j.error,maint:j.maint};
return{ok:false,error:j.msg||j.error||"error"}}
async function sbUser(tk){const u=await sbRaw("/auth/v1/user",{m:"GET",tok:tk});return(u.j&&u.j.factors)||[]}
/* challenge ও verify একই IP থেকে হতে হয়; মোবাইল নেটওয়ার্কে IP বদলালে কয়েকবার চেষ্টা */
async function sbVerify(tk,fid,code){for(let i=0;i<6;i++){const c=await sbRaw("/auth/v1/factors/"+fid+"/challenge",{tok:tk,b:{}});if(c.s!=200||!c.j||!c.j.id)return null;
const v=await sbRaw("/auth/v1/factors/"+fid+"/verify",{tok:tk,b:{challenge_id:c.j.id,code:String(code||"")}});if(v.s==200&&v.j&&v.j.access_token)return v.j;
if(!(v.j&&v.j.error_code=="mfa_ip_address_mismatch"))return null}return null}
async function sbAfterLogin(){const d=await sbRpc("data",{});if(!d.ok){sbSet(null);return{ok:false,error:d.error=="maint"?"maint":"server",maint:d.maint}}
return{ok:true,token:"sb",user:d.user,dv:d.dv,data:d.data,cashOn:d.cashOn,settings:d.settings}}
/* ছবি: data URL ⇄ Storage */
function sbBytes(d){const m=/^data:([^;,]+);base64,(.*)$/.exec(d||"");if(!m)return null;const b=atob(m[2]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return{t:m[1],u}}
async function sbUp(bucket,path,d,upsert){const x=sbBytes(d);if(!x)return"ছবিটি সঠিক নয়";const tk=await sbTok();if(!tk)return"login";
const r=await sbRaw("/storage/v1/object/"+bucket+"/"+path,{tok:tk,raw:x.u,h:{"Content-Type":x.t,"x-upsert":upsert?"true":"false","cache-control":"no-cache"}});
return r.s==200?"":(r.j&&(r.j.message||r.j.error))||"ছবি আপলোড হয়নি"}
async function sbImg(bucket,path){const tk=await sbTok();if(!tk)return"";const r=await sbRaw("/storage/v1/object/authenticated/"+bucket+"/"+path,{m:"GET",tok:tk,blob:1});
if(!r.j)return"";return new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(String(f.result||""));f.onerror=()=>ok("");f.readAsDataURL(r.j)})}
const sbHex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,"0")).join("");
/* মূল: পুরনো সার্ভারের মতো {action,…} নিয়ে {ok,…} ফেরত */
async function sbCall(o){const a=o.action,p=Object.assign({},o);delete p.action;delete p.token;delete p.dev;let tk,j,f,e;
switch(a){
case"login":{const r=await sbRaw("/functions/v1/login",{b:{username:p.username,password:p.password,dev:o.dev||""}});j=r.j;
 if(!j||typeof j!="object")throw new Error("srv");if(!j.ok)return{ok:false,error:j.error||"server",sus:j.sus,maint:j.maint};
 sbSet(sbSess(j.session));if(j.mfa=="need")return{need2fa:true,tf:"sb"};return sbAfterLogin()}
case"login2":{tk=await sbTok();if(!tk)return{ok:false,error:"login_required"};f=(await sbUser(tk)).find(x=>x.factor_type=="totp"&&x.status=="verified");
 if(!f)return{ok:false,error:"server"};j=await sbVerify(tk,f.id,p.code);if(!j)return{ok:false,error:"tf_wrong"};sbSet(sbSess(j,SBS));return sbAfterLogin()}
case"logout":{const s=SBS;sbSet(null);if(!s)return{ok:true};
 try{await sbRaw("/rest/v1/rpc/app_call",{tok:s.a,b:{p_action:"logout",p:{ptk:p.ptk||""}}})}catch(x){}try{await sbRaw("/auth/v1/logout?scope=local",{tok:s.a})}catch(x){}return{ok:true}}
case"pass_change":j=await sbFn("change-password",{old:p.old,password:p.password});if(j.ok&&j.session)sbSet(sbSess(j.session,SBS));return j;
case"user_add":return sbFn("admin-users",{action:"create",name:p.name,username:p.username,password:p.password});
case"user_pass":return sbFn("admin-users",{action:"set_password",target_username:p.username,password:p.password});
case"user_rename":return sbFn("admin-users",{action:"rename",target_username:p.username,username:p.newUsername});
case"tfa_reset":return sbFn("admin-users",{action:"mfa_reset",target_username:p.username});
case"tfa_init":{tk=await sbTok();if(!tk)return SB_OUT;for(f of await sbUser(tk))if(f.status!="verified")await sbRaw("/auth/v1/factors/"+f.id,{m:"DELETE",tok:tk});
 const r=await sbRaw("/auth/v1/factors",{tok:tk,b:{factor_type:"totp",friendly_name:"UIF "+Date.now(),issuer:"UIF"}});
 if(r.s!=200||!r.j||!r.j.totp)return{ok:false,error:(r.j&&(r.j.msg||r.j.message))||"2FA চালু করা যায়নি"};SBS.f=r.j.id;sbSet(SBS);
 return{ok:true,secret:r.j.totp.secret,uri:r.j.totp.uri}}
case"tfa_on":{tk=await sbTok();if(!tk)return SB_OUT;if(!SBS.f)return{ok:false,error:"আবার প্রথম থেকে শুরু করুন"};j=await sbVerify(tk,SBS.f,p.code);
 if(!j)return{ok:false,error:"tf_wrong"};sbSet(sbSess(j,null));return{ok:true,codes:null}}
case"push_sched":return{ok:true};/* Supabase-এ সময়সূচি নিজে চলে */
case"push_cfg":delete p.sa;break;/* Firebase-এর গোপন ফাইল সার্ভারের গোপন ঘরে থাকে; অ্যাপ থেকে পাঠানো হয় না */
case"backup_now":return{ok:false,error:"হাতে ব্যাকআপ: script.google.com → UIF Backup → backupNow Run করুন"};
case"tfa_codes":return{ok:false,error:"নতুন ব্যবস্থায় ব্যাকআপ কোড নেই। ফোন হারালে অন্য অ্যাডমিন 2FA রিসেট করবেন।"};
case"photo_get":{j=await sbRpc("photo_get",{names:p.names||[]});if(!j.ok)return j;const photos={};
 await Promise.all((j.list||[]).map(async x=>{const img=await sbImg("photos",x.path).catch(()=>"");if(img)photos[x.name]={img,v:x.v}}));return{ok:true,photos}}
case"photo_set":{const mid=USER&&USER.mid;if(!mid)return{ok:false,error:"সদস্যের তালিকায় আপনার নাম নেই"};e=await sbUp("photos",mid+".jpg",p.hi||p.img,1);
 if(e=="login")return SB_OUT;if(e)return{ok:false,error:e};delete p.img;delete p.hi;return sbRpc("photo_set",p)}
case"rc_get":{j=await sbRpc("rc_get",{id:p.id});if(!j.ok)return j;const img=await sbImg("receipts",j.path);return img?{ok:true,img}:{ok:false,error:"রশিদের ছবি আর নেই"}}
case"pay_add":case"bd_add":if(p.img){const mid=USER&&USER.mid;if(!mid)return{ok:false,error:"সদস্যের তালিকায় আপনার নাম নেই"};
 const path=mid+"/"+sbHex(16)+".jpg";e=await sbUp("receipts",path,p.img,0);if(e=="login")return SB_OUT;if(e)return{ok:false,error:e};
 p.rc_path=path;p.rc_size=Math.round(String(p.img).length*3/4);delete p.img}
}
return sbRpc(a,p)}
