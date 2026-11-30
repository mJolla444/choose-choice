import {FS,col,dref,norm,ts,ping,signIn,whenUser,esc,newId,avState,AVLBL} from "./core.js";
import {validPhone,cleanPhone,geoHTML,bindGeo} from "./common.js";
const root=document.getElementById("flow-root");
const card=h=>root.innerHTML=`<section style="max-width:640px"><h1>Send a service request</h1>${h}</section>`;
const pid=(new URLSearchParams(location.search).get("ids")||"").split(",")[0];
async function start(){
  try{await (window.CC&&window.CC.ready)}catch(e){}
  if(!pid)return card('<div class="c"><p>Please choose a provider first.</p><a class="btn" href="providers.html">Find professionals</a></div>');
  card('<div class="c">Loading…</div>');
  let p=null;try{const s=await FS.getDoc(dref("providers",pid));if(s.exists())p=norm(s)}catch(e){}
  if(!p||p.status!=="approved")return card('<div class="c"><p>This provider is not available.</p><a class="btn" href="providers.html">Find professionals</a></div>');
  const u=await whenUser();
  if(!u)return card(`<p class="m">Sign in so you can track this request and see the provider's updates.</p><button class="btn" id="si">Continue with Google</button><p class="err" id="e"></p>`),root.querySelector("#si").onclick=async()=>{try{await signIn();start()}catch(e){root.querySelector("#e").textContent="Sign-in was cancelled or failed."}};
  if(u.uid===pid)return card('<div class="c"><p>You cannot send a request to your own profile.</p></div>');
  let me={};try{const s=await FS.getDoc(dref("users",u.uid));if(s.exists())me=s.data()}catch(e){}
  form(u,p,me);
}
function form(u,p,me){
  const av=AVLBL[avState(p)];
  card(`<div class="c"><div class="row"><div class="av">${esc((p.name||"?").split(/\s+/).map(w=>w[0]).slice(0,2).join("").toUpperCase())}</div><div><h3 style="margin:0">${esc(p.name)}</h3><div class="m">${esc(p.service)} · ${esc([p.city,p.district,p.country].filter(Boolean).join(", "))}</div><div class="m" style="color:${av[1]}">● ${av[0]}</div></div></div></div>
  <p class="m">Availability does not mean the provider accepts your request. They will contact you directly.</p>
  <form id="rf" novalidate style="margin-top:12px">
  <div class="f"><label for="r_svc">What do you need?</label><input id="r_svc" maxlength="120" value="${esc(p.service)}"><span class="err" data-for="r_svc"></span></div>
  <div class="f"><label for="r_name">Your name</label><input id="r_name" maxlength="100" value="${esc(me.name||u.displayName||"")}"><span class="err" data-for="r_name"></span></div>
  <div class="f"><label for="r_phone">Your phone number</label><input id="r_phone" type="tel" value="${esc(me.phone||"")}"><span class="err" data-for="r_phone"></span></div>
  <p class="m">Your email (<b>${esc(u.email)}</b>) is shared with this provider so they can reply.</p>
  ${geoHTML(p.country,"","")}
  <div class="f"><label for="r_msg">Describe the job</label><textarea id="r_msg" rows="4" maxlength="1500"></textarea><span class="err" data-for="r_msg"></span></div>
  <div class="f"><label><input type="checkbox" id="r_ok"> I agree to share my name, phone number and email with this provider</label><span class="err" data-for="r_ok"></span></div>
  <button class="btn" id="r_rev">Review request</button></form>`);
  bindGeo(root);
  root.querySelector("#rf").onsubmit=e=>{e.preventDefault();
    const v=i=>root.querySelector("#"+i),err={};
    const d={svc:v("r_svc").value.trim(),name:v("r_name").value.trim(),phone:cleanPhone(v("r_phone").value),co:v("g_co").value,rg:v("g_rg").value,city:v("g_ct").value.trim(),msg:v("r_msg").value.trim()};
    if(!d.svc)err.r_svc="Required";if(!d.name)err.r_name="Required";if(!validPhone(d.phone))err.r_phone="Enter a valid phone number";if(!d.co)err.g_co="Select a country";if(d.co&&!d.rg)err.g_rg="Required";if(d.msg.length<10)err.r_msg="Please describe the job (at least 10 characters)";if(!v("r_ok").checked)err.r_ok="Please tick to continue";
    root.querySelectorAll(".err[data-for]").forEach(s=>s.textContent=err[s.dataset.for]||"");
    if(Object.keys(err).length)return;
    review(u,p,d);
  };
}
function review(u,p,d){
  card(`<div class="c"><h3>Please review your request</h3><p><b>To:</b> ${esc(p.name)} (${esc(p.service)})</p><p><b>Service:</b> ${esc(d.svc)}</p><p><b>Your contact:</b> ${esc(d.name)} · ${esc(d.phone)} · ${esc(u.email)}</p><p><b>Location:</b> ${esc([d.city,d.rg,d.co].filter(Boolean).join(", "))}</p><p><b>Message:</b><br>${esc(d.msg).replace(/\n/g,"<br>")}</p>
  <div class="row"><button class="btn" id="go">Confirm and send</button><button class="btn s" id="back">Edit</button></div><p class="m" id="m" role="status"></p></div>`);
  root.querySelector("#back").onclick=()=>form(u,p,{name:d.name,phone:d.phone});
  root.querySelector("#go").onclick=async()=>{
    const b=root.querySelector("#go"),m=root.querySelector("#m");
    try{if(Date.now()-(+localStorage.getItem("cc_lastreq")||0)<30000){m.textContent="Please wait a few seconds before sending another request.";return}}catch(e){}
    b.disabled=true;m.textContent="Sending…";
    const id=newId(),now=new Date().toISOString();
    const doc={customerUid:u.uid,customerName:d.name.slice(0,100),customerEmail:u.email,customerPhone:d.phone,providerId:pid,providerName:String(p.name).slice(0,100),service:d.svc.slice(0,120),country:d.co,district:d.rg,message:d.msg.slice(0,1500),status:"submitted",history:[{status:"submitted",at:now,by:"customer"}],providerNotified:false,customerNotified:false,createdAt:ts(),updatedAt:ts()};
    if(d.city)doc.city=d.city.slice(0,80);
    try{
      await FS.setDoc(dref("requests",id),doc);
      try{localStorage.setItem("cc_lastreq",String(Date.now()));FS.setDoc(dref("users",u.uid),{name:d.name,email:u.email,phone:d.phone,updatedAt:ts()},{merge:true}).catch(()=>{})}catch(e){}
      ping({t:"request",id});
      card(`<div class="c"><h3>Request sent</h3><p>Your Request ID is <b>${id}</b>. We emailed a confirmation to <b>${esc(u.email)}</b> and notified the provider.</p><div class="row"><a class="btn" href="account.html#requests">Track my requests</a><a class="btn s" href="providers.html">Find more professionals</a></div></div>`);
    }catch(e){console.error(e);b.disabled=false;m.textContent="Sorry, your request could not be sent. Please try again."}
  };
}
start();
