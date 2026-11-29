import {FS,auth,col,dref,norm,ts,ping,signIn,whenUser,esc,fmt,avState,AVLBL} from "./core.js";
const box=document.getElementById("pp")||document.getElementById("flow-root");
const id=new URLSearchParams(location.search).get("id");
const intl=s=>{let d=String(s||"").replace(/\D/g,"");if(d.startsWith("0"))d="94"+d.slice(1);return d};
const stars=n=>"★".repeat(Math.round(n))+"☆".repeat(5-Math.round(n));
async function start(){
  box.innerHTML="Loading…";
  let p=null;
  try{const s=await FS.getDoc(dref("providers",id));if(s.exists())p={id:s.id,...norm(s)}}catch(e){}
  if(!p){box.innerHTML='<h1>Provider not found</h1><p class="m">This profile is not available.</p>';return}
  let revs=[];try{const s=await FS.getDocs(FS.query(col("reviews"),FS.where("providerId","==",id),FS.where("status","==","visible")));revs=s.docs.map(norm).sort((a,b)=>b.createdAt-a.createdAt)}catch(e){}
  const u=await whenUser();let fav=false;
  if(u){try{fav=(await FS.getDoc(dref("users",u.uid,"favorites",id))).exists()}catch(e){}}
  draw(p,revs,u,fav);
}
function draw(p,revs,u,fav){
  const av=AVLBL[avState(p)],w=intl(p.phone),loc=[p.city,p.district,p.country].filter(Boolean).join(", ");
  const avg=revs.length?revs.reduce((a,r)=>a+r.rating,0)/revs.length:0;
  const own=u&&u.uid===p.id;
  box.innerHTML=`<div class="row" style="margin-bottom:10px"><div class="av" style="width:64px;height:64px;font-size:22px">${esc((p.name||"?").split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase())}</div><div><h1 style="margin:0">${esc(p.name)} ${p.verification==="verified"?'<span class="tag" title="Verified by cHooSe cHoIce" style="color:#007185;background:#F0F7FA;border-color:#cfe5ec">✔ Verified</span>':""}</h1>
  <p class="m" style="margin:2px 0 0">${esc(p.service)} · ${esc(loc)}${p.experience&&p.experience!=="0"?` · ${esc(p.experience)} years experience`:""}</p>
  <p class="m" style="margin:2px 0 0"><b style="color:${av[1]}">● ${av[0]}</b>${revs.length?` · <span style="color:#B36B00">${stars(avg)}</span> ${avg.toFixed(1)} (${revs.length} review${revs.length>1?"s":""})`:" · No reviews yet"}</p></div></div>
  <p><b>Category:</b> ${esc(p.category)}${p.extra?` · <b>Also:</b> ${esc(p.extra)}`:""}</p>${p.areas?`<p><b>Service areas:</b> ${esc(p.areas)}</p>`:""}<p>${esc(p.about||"").replace(/\n/g,"<br>")}</p>
  <div class="row" style="margin-top:14px"><a class="btn" href="request.html?ids=${encodeURIComponent(p.id)}">Send a service request</a><a class="btn s" href="tel:+${w}">📞 Call</a><a class="btn s" target="_blank" rel="noopener" href="https://wa.me/${w}">💬 WhatsApp</a>${own?"":`<button class="btn s" id="fav">${fav?"♥ Saved":"♡ Save provider"}</button>`}</div>
  <p class="m" style="margin-top:12px">Availability shows what the provider last confirmed. It does not mean they accept your request. Please agree the price and details directly with the provider.</p>
  ${p.verification==="verified"?'<p class="m"><b>About the Verified badge:</b> an admin reviewed information this provider submitted. It does not guarantee the quality, reliability or completion of any service.</p>':""}
  <h2 style="margin-top:26px">Reviews</h2><div id="rv">${revs.length?revs.map(r=>`<div class="c" style="margin-bottom:10px"><div><span style="color:#B36B00">${stars(r.rating)}</span> <b>${esc(r.customerName||"Customer")}</b> <span class="m">· ${fmt(r.createdAt)}</span></div>${r.text?`<p style="margin:6px 0">${esc(r.text)}</p>`:""}${r.response?`<p class="m" style="margin:6px 0"><b>Provider response:</b> ${esc(r.response)}</p>`:""}</div>`).join(""):'<p class="m">No reviews yet. Customers can review a provider after a completed request.</p>'}</div>
  ${own?"":'<p style="margin-top:20px"><button class="btn s" id="rp">⚑ Report this provider</button></p><div id="rpf"></div>'}`;
  const f=box.querySelector("#fav");
  if(f)f.onclick=async()=>{
    let uu=u||auth.currentUser;if(!uu){try{uu=await signIn()}catch(e){return}}
    const r=dref("users",uu.uid,"favorites",p.id);
    try{if(fav){await FS.deleteDoc(r);fav=false}else{await FS.setDoc(r,{providerId:p.id,name:String(p.name).slice(0,100),service:String(p.service).slice(0,120),savedAt:ts()});fav=true}f.textContent=fav?"♥ Saved":"♡ Save provider"}catch(e){alert("Could not update your saved providers.")}
  };
  const rp=box.querySelector("#rp");
  if(rp)rp.onclick=async()=>{
    let uu=u||auth.currentUser;if(!uu){try{uu=await signIn()}catch(e){return}}
    const h=box.querySelector("#rpf");
    h.innerHTML=`<div class="c" style="margin-top:10px"><div class="f"><label for="rc">What is the problem?</label><select id="rc">${["Unresponsive provider","Incorrect information","Unprofessional behaviour","Suspected fraud","Service dispute","Other"].map(x=>`<option>${x}</option>`).join("")}</select></div><div class="f"><label for="rd">Details</label><textarea id="rd" rows="3" maxlength="1500"></textarea></div><button class="btn" id="rs">Submit report</button> <span class="m" id="rm" role="status"></span></div>`;
    h.querySelector("#rs").onclick=async()=>{
      const d=h.querySelector("#rd").value.trim(),m=h.querySelector("#rm");if(d.length<10){m.textContent="Please add a few details.";return}
      h.querySelector("#rs").disabled=true;m.textContent="Sending…";
      try{const r=await FS.addDoc(col("complaints"),{reporterUid:uu.uid,reporterName:String(uu.displayName||"User").slice(0,100),providerId:p.id,providerName:String(p.name).slice(0,100),category:h.querySelector("#rc").value,details:d,status:"pending",createdAt:ts()});ping({t:"complaint",id:r.id});h.innerHTML='<p class="ok" style="color:#067D62">Thank you. Your report was sent to our team.</p>'}catch(e){m.textContent="Could not send. Please try again."}
    };
  };
}
start();
