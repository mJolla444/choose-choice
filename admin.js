import {FS,AU,auth,col,dref,norm,ts,ping,signIn,whenUser,esc,fmt,STATUS,avState,AVLBL} from "./core.js";
const root=document.getElementById("flow-root");
let ADMIN=null,TAB="overview",ST={q:"",f:"",n:20},DATA={};
const TABS=[["overview","Overview"],["providers","Service providers"],["verification","Verification"],["suggestions","Category suggestions"],["categories","Categories"],["customers","Customers"],["requests","Service requests"],["reviews","Reviews"],["complaints","Complaints"],["reports","Reports and messages"],["emaillogs","Email logs"],["activity","Activity logs"],["settings","Settings"]];
const all=async n=>{const s=await FS.getDocs(FS.query(col(n),FS.limit(500)));return s.docs.map(norm).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0))};
const log=(action,target,details)=>FS.addDoc(col("adminLogs"),{admin:ADMIN.email,action,target:String(target).slice(0,120),details:String(details||"").slice(0,500),createdAt:ts()}).catch(()=>{});
const clearCache=()=>{try{sessionStorage.removeItem("cc_prov_v3")}catch(e){}};
async function start(){
  try{await (window.CC&&window.CC.ready)}catch(e){}
  root.innerHTML='<div class="c">Loading…</div>';
  ADMIN=await whenUser();
  if(!ADMIN){root.innerHTML='<section style="max-width:520px"><h1>Admin</h1><p class="m">Only the site owner can open this area.</p><button class="btn" id="si">Sign in with Google</button><p class="err" id="e"></p></section>';root.querySelector("#si").onclick=async()=>{try{ADMIN=await signIn();start()}catch(e){root.querySelector("#e").textContent="Sign-in failed."}};return}
  try{await FS.getDocs(FS.query(col("adminLogs"),FS.limit(1)))}catch(e){root.innerHTML='<section style="max-width:520px"><h1>Admin</h1><div class="c">This Google account is not the admin account.</div><p><button class="btn s" id="so">Sign out</button></p></section>';root.querySelector("#so").onclick=()=>AU.signOut(auth).then(start);return}
  const h=location.hash.slice(1);if(TABS.some(t=>t[0]===h))TAB=h;
  shell();
}
function shell(){
  root.innerHTML=`<section><div class="row between"><h1>Admin dashboard</h1><button class="btn s" id="so">Sign out</button></div><p class="m">${esc(ADMIN.email)}</p>
  <div class="tabs">${TABS.map(t=>`<button data-t="${t[0]}" class="${t[0]===TAB?"on":""}">${t[1]}</button>`).join("")}</div><div id="pane"></div></section>`;
  root.querySelector("#so").onclick=()=>AU.signOut(auth).then(start);
  root.querySelectorAll(".tabs button").forEach(b=>b.onclick=()=>{TAB=b.dataset.t;ST={q:"",f:"",n:20};location.hash=TAB;shell()});
  render();
}
const pane=()=>root.querySelector("#pane");
async function render(){const p=pane();p.innerHTML='<div class="c">Loading…</div>';try{await V[TAB](p)}catch(e){console.error(e);p.innerHTML='<div class="c">Could not load: '+esc(e.code||e.message)+"</div>"}}
/* generic list with search, filter and "load more" */
function list(p,rows,{cardFn,keys,filters,empty}){
  const q=ST.q.toLowerCase(),r=rows.filter(x=>(!ST.f||filters.fn(x,ST.f))&&(!q||keys(x).join(" ").toLowerCase().includes(q)));
  p.innerHTML=`<div class="sb"><input id="aq" placeholder="Search" value="${esc(ST.q)}">${filters?`<select id="af">${filters.opts.map(o=>`<option value="${esc(o[0])}" ${o[0]===ST.f?"selected":""}>${esc(o[1])}</option>`).join("")}</select>`:""}</div><p class="m">${r.length} result${r.length===1?"":"s"}</p>
  <div id="al">${r.slice(0,ST.n).map(cardFn).join("")||`<div class="c">${empty||"Nothing here yet."}</div>`}</div>${r.length>ST.n?'<p><button class="btn s" id="more">Load more</button></p>':""}`;
  p.querySelector("#aq").oninput=e=>{ST.q=e.target.value;list(p,rows,{cardFn,keys,filters,empty});p.querySelector("#aq").focus();p.querySelector("#aq").setSelectionRange(ST.q.length,ST.q.length);bind()};
  const f=p.querySelector("#af");if(f)f.onchange=()=>{ST.f=f.value;list(p,rows,{cardFn,keys,filters,empty});bind()};
  const m=p.querySelector("#more");if(m)m.onclick=()=>{ST.n+=20;list(p,rows,{cardFn,keys,filters,empty});bind()};
  bind();
}
const rowc=(h)=>`<div class="rec" style="background:#fff;border:1px solid #E5E7EB;border-radius:12px;padding:12px 14px;margin:10px 0">${h}</div>`;
const kv=(o,skip)=>Object.entries(o).filter(([k,v])=>!(skip||[]).includes(k)&&v!==""&&v!=null&&typeof v!=="object").map(([k,v])=>`<div><span class="m">${esc(k)}:</span> ${esc(typeof v==="number"&&v>1e12?fmt(v):v)}</div>`).join("");
const V={};let ACT={};
function bind(){pane().querySelectorAll("[data-a]").forEach(b=>b.onclick=async()=>{try{await ACT[b.dataset.a](b.dataset.id,b)}catch(e){console.error(e);alert("Failed: "+(e.code||e.message))}})}
const btn=(a,id,label,cls)=>`<button class="btn ${cls||"s"}" data-a="${a}" data-id="${esc(id)}">${label}</button>`;
/* ---------- overview ---------- */
V.overview=async p=>{
  const [pr,us,sg,rq,cp,rp,cs]=await Promise.all(["providers","users","categorySuggestions","requests","complaints","reports","categories"].map(all));
  const c=(a,f)=>a.filter(f).length;
  const stats=[["Total customers",us.length],["Total providers",pr.length],["Approved providers",c(pr,x=>x.status==="approved")],["Pending providers",c(pr,x=>x.status==="pending")],["Verified providers",c(pr,x=>x.verification==="verified")],["Active providers (available, confirmed)",c(pr,x=>x.status==="approved"&&avState(x)==="available")],["Categories (built-in + added)",(window.CC?window.CC.BASECATS:0)+cs.filter(x=>!x.parent&&!x.deleted).length],["Pending category suggestions",c(sg,x=>x.status==="pending")],["Total service requests",rq.length],["Pending complaints",c(cp,x=>x.status==="pending")],["Reports received",rp.length],["Suspended providers",c(pr,x=>x.status==="suspended")]];
  p.innerHTML=`<h2>Overview</h2><div class="stats">${stats.map(s=>`<div><b>${s[1]}</b><span>${s[0]}</span></div>`).join("")}</div><h3 style="margin-top:24px">Recent registrations</h3>${pr.slice(0,6).map(x=>rowc(`<b>${esc(x.name)}</b> · ${esc(x.service)} · ${esc(x.country)} <span class="tag">${esc(x.status)}</span> <span class="m">${fmt(x.createdAt)}</span>`)).join("")||'<p class="m">None yet.</p>'}`;
};
/* ---------- providers ---------- */
V.providers=async p=>{
  const [pr,pv]=await Promise.all([all("providers"),all("providersPrivate")]);const em=Object.fromEntries(pv.map(x=>[x.id,x]));DATA.pr=Object.fromEntries(pr.map(x=>[x.id,x]));
  list(p,pr,{keys:x=>[x.name,x.service,x.category,x.country,x.district,x.city,(em[x.id]||{}).email],filters:{opts:[["","All statuses"],["pending","Pending"],["approved","Approved"],["rejected","Rejected"],["suspended","Suspended"]],fn:(x,f)=>x.status===f},
   cardFn:x=>rowc(`<div class="row between"><div><b>${esc(x.name)}</b> <span class="tag">${esc(x.status)}</span> <span class="tag">${esc(x.verification||"unverified")}</span><div class="m">${esc(x.service)} · ${esc(x.category)} · ${esc([x.city,x.district,x.country].filter(Boolean).join(", "))}</div><div class="m">${esc((em[x.id]||{}).email||"no email")} · ${esc(x.phone)} · registered ${fmt(x.createdAt)}</div></div></div><p>${esc(x.about||"")}</p>${x.statusNote?`<p class="m">Note: ${esc(x.statusNote)}</p>`:""}
   <div class="row">${x.status!=="approved"?btn("approve",x.id,"Approve","")+" ":""}${x.status==="pending"?btn("reject",x.id,"Reject")+" "+btn("info",x.id,"Request more info"):""}${x.status==="approved"?btn("suspend",x.id,"Suspend","bad"):""}${x.status==="suspended"?btn("approve",x.id,"Reactivate",""):""}${x.status==="rejected"?btn("approve",x.id,"Approve anyway"):""} ${btn("pdel",x.id,"Delete","bad")}</div>`)});
  const set=async(id,status,note,act)=>{const o={status,updatedAt:ts(),statusAt:ts()};if(note!=null)o.statusNote=note;await FS.updateDoc(dref("providers",id),o);clearCache();await log(act,id,note||"");ping({t:"providerStatus",id});render()};
  ACT.approve=id=>set(id,"approved","","provider "+(DATA.pr[id].status==="suspended"?"reactivated":"approved"));
  ACT.reject=id=>{const n=prompt("Reason (optional, shown to the provider):","");if(n===null)return;return set(id,"rejected",n,"provider rejected")};
  ACT.suspend=id=>{const n=prompt("Reason for suspension (shown to the provider):","");if(n===null)return;return set(id,"suspended",n,"provider suspended")};
  ACT.info=id=>{const n=prompt("What additional information do you need?","");if(!n)return;return set(id,"pending",n,"provider info requested")};
  ACT.pdel=async id=>{if(!confirm("Delete this provider profile permanently? Their requests and reviews stay."))return;await FS.deleteDoc(dref("providers",id));await FS.deleteDoc(dref("providersPrivate",id)).catch(()=>{});clearCache();await log("provider deleted",id,DATA.pr[id].name);render()};
};
/* ---------- verification ---------- */
V.verification=async p=>{
  const [pr,pv]=await Promise.all([all("providers"),all("providersPrivate")]);const info=Object.fromEntries(pv.map(x=>[x.id,x]));DATA.pr=Object.fromEntries(pr.map(x=>[x.id,x]));
  list(p,pr.filter(x=>x.verification&&x.verification!=="unverified"),{keys:x=>[x.name,x.service,x.verification],filters:{opts:[["","All"],["pending","Pending"],["verified","Verified"],["rejected","Rejected"]],fn:(x,f)=>x.verification===f},empty:"No verification submissions yet.",
   cardFn:x=>rowc(`<b>${esc(x.name)}</b> <span class="tag">${esc(x.verification)}</span><div class="m">${esc(x.service)} · ${esc(x.country)}</div><p><b>Submitted information (private):</b><br>${esc((info[x.id]||{}).verificationInfo||"(none)").replace(/\n/g,"<br>")}</p><div class="row">${x.verification!=="verified"?btn("vok",x.id,"Verify",""):btn("vrev",x.id,"Revoke","bad")} ${x.verification==="pending"?btn("vno",x.id,"Reject")+" "+btn("vinfo",x.id,"Request more info"):""}</div>`)});
  const vset=async(id,v,note,act)=>{await FS.updateDoc(dref("providers",id),{verification:v,verificationNote:note||"",updatedAt:ts(),verifiedAt:ts()});clearCache();await log(act,id,note||"");ping({t:"verification",id});render()};
  ACT.vok=id=>vset(id,"verified","","verification approved");
  ACT.vno=id=>{const n=prompt("Reason (optional):","");if(n===null)return;return vset(id,"rejected",n,"verification rejected")};
  ACT.vinfo=id=>{const n=prompt("What more information is needed?","");if(!n)return;return vset(id,"rejected","More information needed: "+n,"verification info requested")};
  ACT.vrev=id=>{const n=prompt("Reason for revoking:","");if(!n)return;return vset(id,"unverified",n,"verification revoked")};
};
/* ---------- category suggestions ---------- */
const catNames=()=>{const C=window.CC;return C?C.CATS.map(c=>c.name):[]};
V.suggestions=async p=>{
  const sg=await all("categorySuggestions");DATA.sg=Object.fromEntries(sg.map(x=>[x.id,x]));
  list(p,sg,{keys:x=>[x.name,x.sub,x.parent,x.providerName,x.description],filters:{opts:[["","All"],["pending","Pending"],["needs_modification","Needs modification"],["approved","Approved"],["rejected","Rejected"]],fn:(x,f)=>x.status===f},
   cardFn:x=>rowc(`<b>${esc(x.name)}</b> <span class="tag">${esc(x.status)}</span><div class="m">by ${esc(x.providerName)} · ${fmt(x.createdAt)}${x.parent?` · parent: ${esc(x.parent)}`:""}${x.sub?` · subcategory: ${esc(x.sub)}`:""}</div><p>${esc(x.description||"")}</p>${x.details?`<p class="m">${esc(x.details)}</p>`:""}${x.adminNote?`<p class="m">Note: ${esc(x.adminNote)}</p>`:""}
   ${["pending","needs_modification"].includes(x.status)?`<div class="row">${btn("sedit",x.id,"Edit name")} ${btn("sapp",x.id,"Approve","")} ${btn("smerge",x.id,"Merge into existing")} ${btn("smod",x.id,"Needs modification")} ${btn("srej",x.id,"Reject","bad")}</div>`:""}`)});
  const done=async(id,o,act)=>{await FS.updateDoc(dref("categorySuggestions",id),{...o,updatedAt:ts()});await log(act,id,DATA.sg[id].name);ping({t:"categoryDecision",id});render()};
  ACT.sedit=async id=>{const n=prompt("Category name:",DATA.sg[id].name);if(!n||!n.trim())return;await FS.updateDoc(dref("categorySuggestions",id),{name:n.trim().slice(0,80),updatedAt:ts()});await log("suggestion edited",id,n);render()};
  ACT.sapp=async id=>{const s=DATA.sg[id];if(!confirm('Approve "'+s.name+'" and assign it to the provider?'))return;
    const cid=await FS.addDoc(col("categories"),{name:s.name,parent:s.parent||"",sub:s.sub||"",active:true,createdAt:ts(),fromSuggestion:id});
    if(s.providerUid){const o=s.parent?{category:s.parent,service:s.name}:{category:s.name,service:s.sub||s.name};await FS.updateDoc(dref("providers",s.providerUid),{...o,updatedAt:ts()}).catch(()=>{})}
    clearCache();await done(id,{status:"approved",categoryId:cid.id,adminNote:""},"category approved")};
  ACT.smerge=async id=>{const s=DATA.sg[id];const t=prompt("Merge into which existing category? Type its exact name:\n\n"+catNames().slice(0,60).join(", ")+" …","");if(!t)return;if(!catNames().includes(t.trim())&&!(await all("categories")).some(c=>c.name===t.trim())){alert("No category with that exact name.");return}
    if(s.providerUid)await FS.updateDoc(dref("providers",s.providerUid),{category:t.trim(),service:s.name,updatedAt:ts()}).catch(()=>{});clearCache();await done(id,{status:"approved",adminNote:"Merged into "+t.trim()},"category merged")};
  ACT.smod=id=>{const n=prompt("What should the provider change?","");if(!n)return;return done(id,{status:"needs_modification",adminNote:n},"category needs modification")};
  ACT.srej=id=>{const n=prompt("Reason (optional):","");if(n===null)return;return done(id,{status:"rejected",adminNote:n},"category rejected")};
};
/* ---------- categories ---------- */
V.categories=async p=>{
  const cs=(await all("categories")).filter(x=>!x.deleted);DATA.cs=Object.fromEntries(cs.map(x=>[x.id,x]));
  p.innerHTML=`<h2>Categories</h2><p class="m">The built-in catalogue (${window.CC?window.CC.CATS.length:0} categories) is part of the site code. Categories and subcategories you add here are stored in the database and appear on the site automatically.</p>
  <form class="c" id="cf"><div class="row"><input id="cn" placeholder="New category or subcategory name" maxlength="80" style="flex:1"><select id="cp"><option value="">Top-level category</option>${catNames().map(n=>`<option>${esc(n)}</option>`).join("")}</select><button class="btn">Add</button></div></form>
  <h3 style="margin-top:18px">Added categories (${cs.length})</h3>${cs.map(x=>rowc(`<b>${esc(x.name)}</b> ${x.active===false?'<span class="tag">disabled</span>':'<span class="tag">active</span>'}<span class="m"> ${x.parent?"subcategory of "+esc(x.parent):"top-level"}</span><div class="row" style="margin-top:8px">${btn("cedit",x.id,"Rename")} ${btn("ctog",x.id,x.active===false?"Enable":"Disable")} ${btn("cmerge",x.id,"Merge into…")} ${btn("cdel",x.id,"Delete","bad")}</div>`)).join("")||'<p class="m">None added yet.</p>'}`;
  p.querySelector("#cf").onsubmit=async e=>{e.preventDefault();const n=p.querySelector("#cn").value.trim();if(!n)return;await FS.addDoc(col("categories"),{name:n.slice(0,80),parent:p.querySelector("#cp").value,active:true,createdAt:ts()});await log("category created","-",n);render()};
  ACT.cedit=async id=>{const n=prompt("New name:",DATA.cs[id].name);if(!n||!n.trim())return;await FS.updateDoc(dref("categories",id),{name:n.trim().slice(0,80)});await log("category renamed",id,n);render()};
  ACT.ctog=async id=>{const a=DATA.cs[id].active===false;await FS.updateDoc(dref("categories",id),{active:a});await log(a?"category enabled":"category disabled",id,DATA.cs[id].name);render()};
  ACT.cdel=async id=>{if(!confirm("Delete this category? Providers keep their saved category text, nothing else is lost."))return;await FS.updateDoc(dref("categories",id),{deleted:true,active:false});await log("category deleted",id,DATA.cs[id].name);render()};
  ACT.cmerge=async id=>{const t=prompt("Merge into which category? Type its exact name:","");if(!t||!t.trim())return;const s=await FS.getDocs(FS.query(col("providers"),FS.where("category","==",DATA.cs[id].name)));await Promise.all(s.docs.map(d=>FS.updateDoc(d.ref,{category:t.trim(),updatedAt:ts()})));await FS.updateDoc(dref("categories",id),{deleted:true,active:false,mergedInto:t.trim()});clearCache();await log("category merged",id,DATA.cs[id].name+" -> "+t);render()};
};
/* ---------- customers ---------- */
V.customers=async p=>{const us=await all("users");list(p,us,{keys:x=>[x.name,x.email,x.phone],cardFn:x=>rowc(`<b>${esc(x.name)}</b> <span class="m">${esc(x.email)} ${esc(x.phone||"")} · joined ${fmt(x.createdAt)}</span>`)})};
/* ---------- requests ---------- */
V.requests=async p=>{
  const rs=await all("requests");DATA.rq=Object.fromEntries(rs.map(x=>[x.id,x]));
  list(p,rs,{keys:x=>[x.id,x.customerName,x.customerEmail,x.providerName,x.service],filters:{opts:[["","All statuses"],...Object.entries(STATUS)],fn:(x,f)=>x.status===f},
   cardFn:x=>rowc(`<b>${esc(x.id)}</b> <span class="tag">${esc(STATUS[x.status]||x.status)}</span><div class="m">${esc(x.service)} · ${fmt(x.createdAt)}</div><div>${esc(x.customerName)} (${esc(x.customerEmail)}, ${esc(x.customerPhone)}) → <b>${esc(x.providerName)}</b></div><p class="m">${esc(x.message)}</p><div class="m">Provider notified: ${x.providerNotified?"yes":"no"} · Customer notified: ${x.customerNotified?"yes":"no"}</div>${x.status!=="cancelled"&&x.status!=="completed"?`<div class="row">${btn("rcan",x.id,"Cancel request","bad")}</div>`:""}`)});
  ACT.rcan=async id=>{if(!confirm("Cancel this request?"))return;await FS.updateDoc(dref("requests",id),{status:"cancelled",history:FS.arrayUnion({status:"cancelled",at:new Date().toISOString(),by:"admin"}),updatedAt:ts()});await log("request cancelled",id,"");ping({t:"requestStatus",id});render()};
};
/* ---------- reviews ---------- */
V.reviews=async p=>{
  const rv=await all("reviews");
  list(p,rv,{keys:x=>[x.providerName,x.customerName,x.text],filters:{opts:[["","All"],["visible","Visible"],["hidden","Hidden"]],fn:(x,f)=>x.status===f},
   cardFn:x=>rowc(`<span style="color:#B36B00">${"★".repeat(x.rating)}</span> <b>${esc(x.customerName)}</b> → ${esc(x.providerName)} <span class="tag">${esc(x.status)}</span><p>${esc(x.text||"")}</p>${x.response?`<p class="m">Response: ${esc(x.response)}</p>`:""}<div class="row">${btn("rhide",x.id,x.status==="visible"?"Hide":"Restore",x.status==="visible"?"bad":"")} ${btn("rdel",x.id,"Delete","bad")}</div>`)});
  ACT.rhide=async id=>{const r=(await FS.getDoc(dref("reviews",id))).data();const s=r.status==="visible"?"hidden":"visible";await FS.updateDoc(dref("reviews",id),{status:s});await log("review "+s,id,"");ping({t:"review",id,pid:r.providerId});render()};
  ACT.rdel=async id=>{if(!confirm("Delete this review permanently?"))return;const pid=((await FS.getDoc(dref("reviews",id))).data()||{}).providerId;await FS.deleteDoc(dref("reviews",id));await log("review deleted",id,"");ping({t:"review",id,pid});render()};
};
/* ---------- complaints ---------- */
V.complaints=async p=>{
  const cp=await all("complaints");DATA.cp=Object.fromEntries(cp.map(x=>[x.id,x]));
  list(p,cp,{keys:x=>[x.providerName,x.reporterName,x.category,x.details],filters:{opts:[["","All"],["pending","Pending"],["under_review","Under review"],["resolved","Resolved"],["rejected","Rejected"]],fn:(x,f)=>x.status===f},
   cardFn:x=>rowc(`<b>${esc(x.category)}</b> <span class="tag">${esc(x.status)}</span><div class="m">against ${esc(x.providerName)} by ${esc(x.reporterName)} · ${fmt(x.createdAt)}</div><p>${esc(x.details)}</p>${x.adminNote?`<p class="m">Note: ${esc(x.adminNote)}</p>`:""}<div class="row">${["under_review","resolved","rejected"].filter(s=>s!==x.status).map(s=>btn("cs_"+s,x.id,{under_review:"Under review",resolved:"Resolved",rejected:"Reject"}[s])).join(" ")} ${btn("csus",x.providerId,"Suspend provider","bad")}</div>`)});
  for(const s of["under_review","resolved","rejected"])ACT["cs_"+s]=async id=>{const n=prompt("Note (optional):","");if(n===null)return;await FS.updateDoc(dref("complaints",id),{status:s,adminNote:n,updatedAt:ts()});await log("complaint "+s,id,n);render()};
  ACT.csus=async pid=>{const n=prompt("Reason for suspension:","");if(!n)return;await FS.updateDoc(dref("providers",pid),{status:"suspended",statusNote:n,updatedAt:ts(),statusAt:ts()});clearCache();await log("provider suspended (complaint)",pid,n);ping({t:"providerStatus",id:pid});render()};
};
/* ---------- reports and messages ---------- */
V.reports=async p=>{
  const [rp,ms]=await Promise.all([all("reports"),all("messages")]);const rows=[...rp.map(x=>({...x,_c:"reports"})),...ms.map(x=>({...x,_c:"messages"}))].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));DATA.rm=Object.fromEntries(rows.map(x=>[x.id,x]));
  list(p,rows,{keys:x=>[x.name,x.email,x.message],filters:{opts:[["","All"],["reports","Reports"],["messages","Messages"]],fn:(x,f)=>x._c===f},cardFn:x=>rowc(`<span class="tag">${x._c==="reports"?"Report":"Message"}</span> <b>${esc(x.name||"")}</b> <span class="m">${esc(x.email||"")} · ${fmt(x.createdAt)}</span><p>${esc(x.message)}</p>${btn("rmdel",x.id,"Delete","bad")}`)});
  ACT.rmdel=async id=>{if(!confirm("Delete?"))return;await FS.deleteDoc(dref(DATA.rm[id]._c,id));await log("deleted "+DATA.rm[id]._c,id,"");render()};
};
V.emaillogs=async p=>{const l=await all("emailLogs");list(p,l,{keys:x=>[x.type,x.to,x.status,x.relatedId,x.error],filters:{opts:[["","All"],["sent","Sent"],["failed","Failed"]],fn:(x,f)=>x.status===f},empty:"No emails logged yet. Logs appear after the mailer script runs.",cardFn:x=>rowc(`<span class="tag">${esc(x.status)}</span> <b>${esc(x.type)}</b> → ${esc(x.to)} <span class="m">· ${fmt(x.createdAt)} · ${esc(x.relatedId||"")}</span>${x.error?`<div class="m" style="color:#D13212">${esc(x.error)}</div>`:""}`)})};
V.activity=async p=>{const l=await all("adminLogs");list(p,l,{keys:x=>[x.admin,x.action,x.target,x.details],cardFn:x=>rowc(`<b>${esc(x.action)}</b> <span class="m">· ${esc(x.admin)} · ${fmt(x.createdAt)}</span><div class="m">${esc(x.target)} ${esc(x.details||"")}</div>`)})};
V.settings=async p=>{
  let s={};try{const d=await FS.getDoc(dref("settings","site"));if(d.exists())s=d.data()}catch(e){}
  p.innerHTML=`<h2>Website settings</h2><form class="c" id="sf" style="max-width:480px"><div class="f"><label for="sd">Availability confirmation (days)</label><input id="sd" type="number" min="1" max="60" value="${esc(s.availabilityDays||7)}"><span class="m">After this many days without a confirmation a provider is no longer shown as Available.</span></div><button class="btn">Save</button> <span class="m" id="sm" role="status"></span></form>`;
  p.querySelector("#sf").onsubmit=async e=>{e.preventDefault();const d=Math.max(1,Math.min(60,+p.querySelector("#sd").value||7));await FS.setDoc(dref("settings","site"),{availabilityDays:d,updatedAt:ts()},{merge:true});await log("settings changed","site","availabilityDays="+d);p.querySelector("#sm").textContent="Saved ✔"};
};
window.addEventListener("hashchange",()=>{if(!ADMIN)return;const h=location.hash.slice(1);if(TABS.some(t=>t[0]===h)&&h!==TAB){TAB=h;ST={q:"",f:"",n:20};shell()}});
start();
