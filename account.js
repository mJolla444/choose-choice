import {FS,AU,auth,db,col,dref,norm,ts,ping,signIn,whenUser,esc,fmt,STATUS,avState,AVLBL} from "./core.js";
import {validPhone,cleanPhone,catOptions,servicesFor,geoHTML,bindGeo,suggestHTML,bindSuggest,readSuggest} from "./common.js";
const root=document.getElementById("flow-root");
let U=null,ME={},PR=null,TAB="overview";
const CTABS=[["overview","Overview"],["requests","My requests"],["favorites","Saved providers"],["reviews","My reviews"],["notifications","Notifications"],["settings","Account settings"]];
const PTABS=[["p-overview","Provider overview"],["p-profile","Profile"],["p-availability","Availability"],["p-requests","Requests received"],["p-categories","Categories"],["p-reviews","Reviews received"],["p-verification","Verification"]];
const badge=(s)=>`<span class="tag">${esc(STATUS[s]||s)}</span>`;
const PST={pending:"Pending approval",approved:"Approved",rejected:"Rejected",suspended:"Suspended"};
const q=(c,f,v)=>FS.getDocs(FS.query(col(c),FS.where(f,"==",v))).then(s=>s.docs.map(norm));
const by=(a,b)=>(b.createdAt||0)-(a.createdAt||0);
async function start(){
  try{await (window.CC&&window.CC.ready)}catch(e){}
  root.innerHTML='<div class="c">Loading…</div>';
  U=await whenUser();
  if(!U){root.innerHTML=`<section style="max-width:560px"><h1>Sign in</h1><p class="m">Sign in to manage your service requests, saved providers and provider profile.</p><button class="btn" id="si">Continue with Google</button><p class="err" id="e"></p></section>`;root.querySelector("#si").onclick=async()=>{try{U=await signIn();start()}catch(e){root.querySelector("#e").textContent="Sign-in was cancelled or failed."}};return}
  try{const s=await FS.getDoc(dref("users",U.uid));ME=s.exists()?s.data():{}}catch(e){ME={}}
  PR=null;try{const s=await FS.getDoc(dref("providers",U.uid));if(s.exists())PR={id:s.id,...norm(s)}}catch(e){}
  const h=(location.hash||"").slice(1);TAB=[...CTABS,...PTABS].some(t=>t[0]===h)?h:(PR&&h.startsWith("p-")?h:"overview");
  shell();
}
function shell(){
  const tabs=(a)=>a.map(t=>`<a href="#${t[0]}" data-t="${t[0]}" class="l${t[0]===TAB?" on":""}" style="display:block;padding:9px 12px;border-radius:8px;text-decoration:none;color:inherit${t[0]===TAB?";background:#F0F7FA;color:#007185;font-weight:600":""}">${t[1]}</a>`).join("");
  root.innerHTML=`<section><h1>My account</h1><p class="m">${esc(ME.name||U.displayName||"")} · ${esc(U.email)} ${PR?`· <span class="tag">Provider: ${esc(PST[PR.status]||PR.status)}</span>`:""}</p>
  <div style="display:grid;grid-template-columns:220px 1fr;gap:24px;align-items:start" id="dg"><nav aria-label="Dashboard" style="display:block;padding:0"><div class="m" style="margin:6px 12px">CUSTOMER</div>${tabs(CTABS)}<div class="m" style="margin:14px 12px 6px">PROVIDER</div>${PR?tabs(PTABS):'<a href="join.html" class="btn s" style="margin:4px 8px">Become a provider</a>'}</nav><div id="pane"></div></div></section>
  <style>@media(max-width:760px){#dg{grid-template-columns:1fr!important}#dg nav{display:flex!important;flex-wrap:wrap;gap:4px}#dg nav .m{width:100%}#dg nav a{display:inline-block!important}}</style>`;
  render();
}
window.addEventListener("hashchange",()=>{if(!U)return;const h=location.hash.slice(1);if([...CTABS,...PTABS].some(t=>t[0]===h)){TAB=h;shell()}});
const pane=()=>root.querySelector("#pane");
const VIEWS={};
async function render(){const p=pane();p.innerHTML='<div class="c">Loading…</div>';try{await VIEWS[TAB](p)}catch(e){console.error(e);p.innerHTML='<div class="c">Something went wrong. Please refresh and try again.</div>'}}
/* ---------- customer ---------- */
VIEWS.overview=async p=>{
  const rs=await q("requests","customerUid",U.uid);const c=k=>rs.filter(r=>r.status===k).length;
  p.innerHTML=`<h2>Overview</h2><div class="stats"><div><b>${rs.length}</b><span>requests</span></div><div><b>${c("submitted")+c("contacted")+c("in_discussion")}</b><span>active</span></div><div><b>${c("completed")}</b><span>completed</span></div></div>
  <div class="row" style="margin-top:18px"><a class="btn" href="providers.html">Find a professional</a><a class="btn s" href="#requests">My requests</a><a class="btn s" href="#favorites">Saved providers</a></div>${PR?"":'<div class="c" style="margin-top:18px"><h3>Offer a service?</h3><p class="m">Create a free provider profile and receive requests from customers.</p><a class="btn s" href="join.html">Become a provider</a></div>'}`;
};
function historyHTML(r){return `<ul style="padding-left:18px;margin:6px 0">${(r.history||[]).map(h=>`<li>${esc(STATUS[h.status]||h.status)} <span class="m">· ${esc(new Date(h.at).toLocaleString())} · ${esc(h.by||"")}</span></li>`).join("")}</ul>`}
VIEWS.requests=async p=>{
  const rs=(await q("requests","customerUid",U.uid)).sort(by);
  p.innerHTML=`<h2>My service requests</h2>${rs.length?`<div id="rl">${rs.map(r=>`<div class="c" style="margin-bottom:10px"><div class="row between"><div><b>${esc(r.id)}</b> ${badge(r.status)}<div class="m">${esc(r.service)} · ${esc(r.providerName)} · ${fmt(r.createdAt)}</div></div><button class="btn s" data-id="${esc(r.id)}">Details</button></div><div id="d_${esc(r.id)}"></div></div>`).join("")}</div>`:'<div class="c">No requests yet. <a href="providers.html">Find a professional</a>.</div>'}`;
  const revs=await q("reviews","customerUid",U.uid);const rv=new Set(revs.map(x=>x.id));
  p.querySelectorAll("button[data-id]").forEach(b=>b.onclick=()=>{
    const r=rs.find(x=>x.id===b.dataset.id),d=p.querySelector("#d_"+CSS.escape(r.id));if(d.innerHTML){d.innerHTML="";return}
    const canCancel=["submitted","contacted","in_discussion"].includes(r.status);
    d.innerHTML=`<hr style="border:0;border-top:1px solid #E5E7EB;margin:10px 0"><p><b>Message:</b> ${esc(r.message)}</p><p class="m">Location: ${esc([r.city,r.district,r.country].filter(Boolean).join(", "))}</p><b>History</b>${historyHTML(r)}
    <div class="row"><a class="btn s" href="profile-link" data-pv="${esc(r.providerId)}">View provider</a>${canCancel?'<button class="btn s" data-act="cancel">Cancel request</button>':""}${r.status==="completed"&&!rv.has(r.id)?'<button class="btn" data-act="review">Write a review</button>':""}${rv.has(r.id)?'<span class="m">Reviewed ✔</span>':""}</div><div class="m" data-m></div><div data-f></div>`;
    d.querySelector("[data-pv]").href="provider.html?id="+encodeURIComponent(r.providerId);
    const cb=d.querySelector('[data-act="cancel"]');if(cb)cb.onclick=async()=>{if(!confirm("Cancel this request?"))return;try{await FS.updateDoc(dref("requests",r.id),{status:"cancelled",history:FS.arrayUnion({status:"cancelled",at:new Date().toISOString(),by:"customer"}),updatedAt:ts()});ping({t:"requestStatus",id:r.id});render()}catch(e){d.querySelector("[data-m]").textContent="Could not cancel."}};
    const rb=d.querySelector('[data-act="review"]');if(rb)rb.onclick=()=>{d.querySelector("[data-f]").innerHTML=`<div class="c" style="margin-top:10px"><div class="f"><label>Rating</label><select id="rt"><option value="5">★★★★★ Excellent</option><option value="4">★★★★ Good</option><option value="3">★★★ Average</option><option value="2">★★ Poor</option><option value="1">★ Very poor</option></select></div><div class="f"><label>Your review</label><textarea id="rx" rows="3" maxlength="1000"></textarea></div><button class="btn" id="rsub">Submit review</button></div>`;
      d.querySelector("#rsub").onclick=async()=>{try{const o={requestId:r.id,providerId:r.providerId,providerName:String(r.providerName).slice(0,100),customerUid:U.uid,customerName:String(ME.name||U.displayName||"Customer").slice(0,100),rating:+d.querySelector("#rt").value,status:"visible",createdAt:ts()};const tx=d.querySelector("#rx").value.trim();if(tx)o.text=tx.slice(0,1000);await FS.setDoc(dref("reviews",r.id),o);ping({t:"review",id:r.id});render()}catch(e){d.querySelector("[data-m]").textContent="Could not submit the review."}}};
  });
};
VIEWS.favorites=async p=>{
  const s=await FS.getDocs(FS.collection(db,"users",U.uid,"favorites"));const fs=s.docs.map(norm);
  p.innerHTML=`<h2>Saved providers</h2>${fs.length?fs.map(f=>`<div class="c row between" style="margin-bottom:10px"><div><b>${esc(f.name)}</b><div class="m">${esc(f.service)}</div></div><div class="row"><a class="btn s" href="provider.html?id=${encodeURIComponent(f.providerId)}">View</a><button class="btn s" data-rm="${esc(f.id)}">Remove</button></div></div>`).join(""):'<div class="c">You have not saved any providers yet.</div>'}`;
  p.querySelectorAll("[data-rm]").forEach(b=>b.onclick=async()=>{await FS.deleteDoc(dref("users",U.uid,"favorites",b.dataset.rm));render()});
};
VIEWS.reviews=async p=>{
  const rs=(await q("reviews","customerUid",U.uid)).sort(by);
  p.innerHTML=`<h2>My reviews</h2>${rs.length?rs.map(r=>`<div class="c" style="margin-bottom:10px"><b>${esc(r.providerName)}</b> <span style="color:#B36B00">${"★".repeat(r.rating)}</span><p style="margin:6px 0">${esc(r.text||"")}</p>${r.response?`<p class="m"><b>Provider response:</b> ${esc(r.response)}</p>`:""}<span class="m">${fmt(r.createdAt)}${r.status!=="visible"?" · hidden by moderators":""}</span></div>`).join(""):'<div class="c">You have not written any reviews. You can review a provider after a request is marked completed.</div>'}`;
};
VIEWS.notifications=async p=>{
  const ns=(await q("notifications","toUid",U.uid)).sort(by);
  p.innerHTML=`<h2>Notifications</h2>${ns.length?ns.map(n=>`<div class="c" style="margin-bottom:10px${n.isRead?"":";border-color:#FF9900"}"><b>${esc(n.title||"")}</b><p style="margin:4px 0">${esc(n.text||"")}</p><span class="m">${fmt(n.createdAt)}</span>${n.link?` · <a href="${esc(n.link)}">Open</a>`:""}</div>`).join(""):'<div class="c">No notifications yet.</div>'}`;
  ns.filter(n=>!n.isRead).forEach(n=>FS.updateDoc(dref("notifications",n.id),{isRead:true}).catch(()=>{}));
};
VIEWS.settings=async p=>{
  p.innerHTML=`<h2>Account settings</h2><form class="c" id="sf" style="max-width:480px"><div class="f"><label for="sn">Name</label><input id="sn" maxlength="100" value="${esc(ME.name||"")}"></div><div class="f"><label for="sp">Phone</label><input id="sp" type="tel" value="${esc(ME.phone||"")}"></div><p class="m">Email: ${esc(U.email)} (from your Google account)</p><button class="btn">Save</button> <span class="m" id="sm" role="status"></span></form>
  <p style="margin-top:18px"><button class="btn s" id="so">Sign out</button></p><p class="m">To delete your data, use the <a href="contact.html">Contact</a> page and we will remove it.</p>`;
  p.querySelector("#sf").onsubmit=async e=>{e.preventDefault();const n=p.querySelector("#sn").value.trim(),ph=cleanPhone(p.querySelector("#sp").value),m=p.querySelector("#sm");if(!n){m.textContent="Name is required.";return}if(ph&&!validPhone(ph)){m.textContent="Enter a valid phone number.";return}
    try{const o={name:n.slice(0,100),updatedAt:ts()};if(ph)o.phone=ph;await FS.updateDoc(dref("users",U.uid),o);ME={...ME,...o};m.textContent="Saved ✔"}catch(x){m.textContent="Could not save."}};
  p.querySelector("#so").onclick=async()=>{await AU.signOut(auth);location.href="index.html"};
};
/* ---------- provider ---------- */
const needPR=()=>{if(!PR)throw new Error("no provider")};
const pct=()=>{const k=["name","phone","category","service","country","district","about","city","areas","experience"];return Math.round(k.filter(x=>PR[x]&&PR[x]!=="0").length/k.length*100)};
VIEWS["p-overview"]=async p=>{
  needPR();const rs=await q("requests","providerId",U.uid);const rv=await q("reviews","providerId",U.uid);const vis=rv.filter(r=>r.status==="visible");const avg=vis.length?vis.reduce((a,r)=>a+r.rating,0)/vis.length:0;
  const st=PR.status,msg={pending:"Your profile is waiting for admin approval. You will get an email.",approved:"Your profile is public.",rejected:"Your application was rejected. See the note below and contact us if needed.",suspended:"Your profile is suspended and hidden from public listings."}[st]||"";
  const av=AVLBL[avState(PR)];
  p.innerHTML=`<h2>Provider overview</h2><div class="c"><b>Status: ${esc(PST[st]||st)}</b><p class="m">${msg}</p>${PR.statusNote?`<p><b>Note from admin:</b> ${esc(PR.statusNote)}</p>`:""}</div>
  <div class="stats" style="margin-top:14px"><div><b>${pct()}%</b><span>profile complete</span></div><div><b>${rs.length}</b><span>requests</span></div><div><b>${rs.filter(r=>r.status==="submitted").length}</b><span>new</span></div><div><b>${vis.length?avg.toFixed(1):"–"}</b><span>rating (${vis.length})</span></div></div>
  <p style="margin-top:14px">Availability: <b style="color:${av[1]}">● ${av[0]}</b> · Verification: <b>${esc(PR.verification||"unverified")}</b></p><div class="row"><a class="btn" href="#p-availability">Update availability</a><a class="btn s" href="#p-requests">View requests</a><a class="btn s" href="#p-profile">Edit profile</a>${st==="approved"?`<a class="btn s" href="provider.html?id=${encodeURIComponent(U.uid)}">View public profile</a>`:""}</div>`;
};
VIEWS["p-profile"]=async p=>{
  needPR();
  p.innerHTML=`<h2>Edit profile</h2><form class="c" id="pf" style="max-width:600px" novalidate>
  <div class="f"><label for="e_name">Name or business name</label><input id="e_name" maxlength="100" value="${esc(PR.name)}"></div>
  <div class="f"><label for="e_phone">Phone / WhatsApp</label><input id="e_phone" type="tel" value="${esc(PR.phone)}"></div>
  <div class="f"><label for="e_cat">Main category</label><select id="e_cat">${catOptions(PR.category,"")}${catOptions("","").includes(PR.category)?"":`<option selected>${esc(PR.category)}</option>`}</select></div>
  <div class="f"><label for="e_svc">Main service</label><input id="e_svc" list="e_sl" maxlength="120" value="${esc(PR.service)}"><datalist id="e_sl">${servicesFor(PR.category).slice(0,120).map(x=>`<option value="${esc(x)}">`).join("")}</datalist></div>
  <div class="f"><label for="e_extra">Additional services</label><input id="e_extra" maxlength="200" value="${esc(PR.extra||"")}"></div>
  ${geoHTML(PR.country,PR.district,PR.city)}
  <div class="f"><label for="e_areas">Service areas</label><input id="e_areas" maxlength="200" value="${esc(PR.areas||"")}"></div>
  <div class="f"><label for="e_exp">Years of experience</label><input id="e_exp" type="number" min="0" max="60" value="${esc(PR.experience||"0")}"></div>
  <div class="f"><label for="e_about">Service description</label><textarea id="e_about" rows="4" maxlength="1500">${esc(PR.about||"")}</textarea></div>
  <button class="btn">Save changes</button> <span class="m" id="em" role="status"></span></form>`;
  bindGeo(p);const c=p.querySelector("#e_cat"),dl=p.querySelector("#e_sl");c.onchange=()=>{dl.innerHTML=servicesFor(c.value).slice(0,120).map(x=>`<option value="${esc(x)}">`).join("")};
  p.querySelector("#pf").onsubmit=async e=>{e.preventDefault();const v=i=>p.querySelector("#"+i).value.trim(),m=p.querySelector("#em");
    if(!v("e_name")||!validPhone(cleanPhone(v("e_phone")))||!v("e_svc")||!v("g_co")||!v("g_rg")||v("e_about").length<10){m.textContent="Please complete the required fields (name, phone, service, location, description).";return}
    const o={name:v("e_name").slice(0,100),phone:cleanPhone(v("e_phone")),category:v("e_cat"),service:v("e_svc").slice(0,120),country:v("g_co"),district:v("g_rg"),experience:String(Math.max(0,Math.min(60,+v("e_exp")||0))),about:v("e_about").slice(0,1500),updatedAt:ts()};
    for(const [k,i] of [["extra","e_extra"],["city","g_ct"],["areas","e_areas"]])o[k]=v(i).slice(0,200);
    for(const k of ["extra","city","areas"])if(!o[k])delete o[k];
    try{await FS.updateDoc(dref("providers",U.uid),o);PR={...PR,...o};try{sessionStorage.removeItem("cc_prov_v3")}catch(x){}m.textContent="Saved ✔"}catch(x){console.error(x);m.textContent="Could not save. Please try again."}};
};
VIEWS["p-availability"]=async p=>{
  needPR();const av=avState(PR),a=AVLBL[av];
  p.innerHTML=`<h2>Availability</h2><div class="c"><p>Current status: <b style="color:${a[1]}">● ${a[0]}</b>${PR.availabilityAt?` <span class="m">· last confirmed ${fmt(PR.availabilityAt)}</span>`:""}</p>${av==="stale"?'<p class="m">You are not shown as Available until you confirm again.</p>':""}
  <p class="m">Customers see your status on your profile and in search. Please confirm at least once a week. Availability does not mean you accepted a specific request.</p>
  <div class="row"><button class="btn" data-s="available">● Available</button><button class="btn s" data-s="busy">● Busy</button><button class="btn s" data-s="unavailable">● Unavailable</button></div><p class="m" id="am" role="status"></p></div>`;
  p.querySelectorAll("button[data-s]").forEach(b=>b.onclick=async()=>{try{await FS.updateDoc(dref("providers",U.uid),{availability:b.dataset.s,availabilityAt:ts(),updatedAt:ts()});try{sessionStorage.removeItem("cc_prov_v3")}catch(x){}PR.availability=b.dataset.s;PR.availabilityAt=Date.now();render()}catch(e){p.querySelector("#am").textContent="Could not update."}});
};
const NEXT={submitted:["contacted","cancelled"],contacted:["in_discussion","completed","cancelled"],in_discussion:["completed","cancelled"]};
VIEWS["p-requests"]=async p=>{
  needPR();const rs=(await q("requests","providerId",U.uid)).sort(by);
  p.innerHTML=`<h2>Requests received</h2>${rs.length?rs.map(r=>`<div class="c" style="margin-bottom:10px"><div class="row between"><div><b>${esc(r.id)}</b> ${badge(r.status)}<div class="m">${esc(r.service)} · ${fmt(r.createdAt)}</div></div><button class="btn s" data-id="${esc(r.id)}">Details</button></div><div id="d_${esc(r.id)}"></div></div>`).join(""):'<div class="c">No requests yet.</div>'}`;
  p.querySelectorAll("button[data-id]").forEach(b=>b.onclick=()=>{
    const r=rs.find(x=>x.id===b.dataset.id),d=p.querySelector("#d_"+CSS.escape(r.id));if(d.innerHTML){d.innerHTML="";return}
    const nx=NEXT[r.status]||[];
    d.innerHTML=`<hr style="border:0;border-top:1px solid #E5E7EB;margin:10px 0"><p><b>${esc(r.customerName)}</b> · <a href="tel:${esc(r.customerPhone)}">${esc(r.customerPhone)}</a> · <a href="mailto:${esc(r.customerEmail)}">${esc(r.customerEmail)}</a></p><p class="m">Location: ${esc([r.city,r.district,r.country].filter(Boolean).join(", "))}</p><p>${esc(r.message)}</p><b>History</b>${historyHTML(r)}<div class="row">${nx.map(s=>`<button class="btn ${s==="cancelled"?"s":""}" data-n="${s}">Mark ${esc(STATUS[s])}</button>`).join("")}</div><p class="m" data-m></p>`;
    d.querySelectorAll("button[data-n]").forEach(x=>x.onclick=async()=>{if(x.dataset.n==="completed"&&!confirm("Mark this request as completed?"))return;try{await FS.updateDoc(dref("requests",r.id),{status:x.dataset.n,history:FS.arrayUnion({status:x.dataset.n,at:new Date().toISOString(),by:"provider"}),updatedAt:ts()});ping({t:"requestStatus",id:r.id});render()}catch(e){d.querySelector("[data-m]").textContent="Could not update the status."}});
  });
};
VIEWS["p-categories"]=async p=>{
  needPR();const ss=(await q("categorySuggestions","providerUid",U.uid)).sort(by);
  p.innerHTML=`<h2>Categories</h2><div class="c"><p><b>Main category:</b> ${esc(PR.category)}<br><b>Main service:</b> ${esc(PR.service)}${PR.extra?`<br><b>Also:</b> ${esc(PR.extra)}`:""}</p><a class="btn s" href="#p-profile">Change in profile</a></div>
  <h3 style="margin-top:18px">Category suggestions</h3>${ss.length?ss.map(s=>`<div class="c" style="margin-bottom:10px"><b>${esc(s.name)}</b> <span class="tag">${esc({pending:"Pending",approved:"Approved",rejected:"Rejected",needs_modification:"Needs modification"}[s.status]||s.status)}</span>${s.sub?`<div class="m">Subcategory: ${esc(s.sub)}</div>`:""}${s.adminNote?`<p><b>Admin note:</b> ${esc(s.adminNote)}</p>`:""}</div>`).join(""):'<p class="m">No suggestions yet.</p>'}
  <form id="sgf" class="c" style="margin-top:14px">${suggestHTML("s_").replace('<details class="c" id="s_sg" style="margin:14px 0">','<details class="c" id="s_sg" open style="margin:0;border:0;padding:0">')}<button class="btn" style="margin-top:10px">Submit suggestion</button> <span class="m" id="sgm" role="status"></span></form>`;
  bindSuggest(p,"s_");
  p.querySelector("#sgf").onsubmit=async e=>{e.preventDefault();const g=readSuggest(p,"s_"),m=p.querySelector("#sgm");if(!g){m.textContent="Enter a proposed category name.";return}if(g.error){p.querySelector("#s_err").textContent=g.error;return}
    try{const r=await FS.addDoc(col("categorySuggestions"),{...g.data,providerUid:U.uid,providerName:String(PR.name).slice(0,100),status:"pending",createdAt:ts()});ping({t:"categorySuggested",id:r.id});render()}catch(x){m.textContent="Could not submit."}};
};
VIEWS["p-reviews"]=async p=>{
  needPR();const rs=(await q("reviews","providerId",U.uid)).sort(by);
  p.innerHTML=`<h2>Reviews received</h2>${rs.length?rs.map(r=>`<div class="c" style="margin-bottom:10px"><span style="color:#B36B00">${"★".repeat(r.rating)}</span> <b>${esc(r.customerName)}</b> <span class="m">· ${fmt(r.createdAt)}${r.status!=="visible"?" · hidden":""}</span><p style="margin:6px 0">${esc(r.text||"")}</p>${r.response?`<p class="m"><b>Your response:</b> ${esc(r.response)}</p>`:`<div class="row"><input data-r="${esc(r.id)}" placeholder="Write a public response" maxlength="500" style="flex:1"><button class="btn s" data-s="${esc(r.id)}">Respond</button></div>`}</div>`).join(""):'<div class="c">No reviews yet.</div>'}`;
  p.querySelectorAll("button[data-s]").forEach(b=>b.onclick=async()=>{const v=p.querySelector(`input[data-r="${CSS.escape(b.dataset.s)}"]`).value.trim();if(!v)return;try{await FS.updateDoc(dref("reviews",b.dataset.s),{response:v.slice(0,500),responseAt:ts()});render()}catch(e){alert("Could not save your response.")}});
};
VIEWS["p-verification"]=async p=>{
  needPR();let pv={};try{const s=await FS.getDoc(dref("providersPrivate",U.uid));if(s.exists())pv=s.data()}catch(e){}
  const v=PR.verification||"unverified",can=v==="unverified"||v==="rejected";
  p.innerHTML=`<h2>Verification</h2><div class="c"><p>Status: <b>${esc({unverified:"Unverified",pending:"Verification pending",verified:"Verified",rejected:"Verification rejected"}[v]||v)}</b></p><p class="m">A Verified badge shows that an admin reviewed information you submitted. It does not guarantee the quality, reliability or completion of your services. Verification details are private and are never shown publicly.</p>
  ${can?`<form id="vf"><div class="f"><label for="vi">Verification information</label><textarea id="vi" rows="4" maxlength="1500" placeholder="e.g. business registration number, professional licence number, website or social page links">${esc(pv.verificationInfo||"")}</textarea></div><button class="btn">Submit for verification</button> <span class="m" id="vm" role="status"></span></form><p class="m">Document uploads are not available yet. Please describe how an admin can check your details.</p>`:v==="pending"?'<p class="m">An admin is reviewing your information.</p>':""}</div>`;
  const f=p.querySelector("#vf");if(f)f.onsubmit=async e=>{e.preventDefault();const t=p.querySelector("#vi").value.trim(),m=p.querySelector("#vm");if(t.length<10){m.textContent="Please add some details.";return}
    try{await FS.setDoc(dref("providersPrivate",U.uid),{email:U.email,verificationInfo:t.slice(0,1500),updatedAt:ts()},{merge:true});await FS.updateDoc(dref("providers",U.uid),{verification:"pending",updatedAt:ts()});ping({t:"verification",id:U.uid});PR.verification="pending";render()}catch(x){console.error(x);m.textContent="Could not submit."}};
};
start();
