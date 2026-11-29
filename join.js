import {FS,col,dref,ts,ping,signIn,whenUser,esc} from "./core.js";
import {validPhone,cleanPhone,catOptions,servicesFor,geoHTML,bindGeo,suggestHTML,bindSuggest,readSuggest} from "./common.js";
const root=document.getElementById("flow-root");
const card=h=>root.innerHTML=`<section style="max-width:640px"><h1>Become a Provider</h1>${h}</section>`;
const OTHER="Other (suggested below)";
async function start(){
  try{await (window.CC&&window.CC.ready)}catch(e){}
  card('<div class="c">Loading…</div>');
  const u=await whenUser();
  if(!u)return card(`<p class="m">Joining is free. Sign in with your Google account so you can manage your profile, receive requests and change your availability later.</p><button class="btn" id="si">Continue with Google</button><p class="err" id="e"></p>`),root.querySelector("#si").onclick=async()=>{try{await signIn();start()}catch(e){root.querySelector("#e").textContent="Sign-in was cancelled or failed. Please try again."}};
  let s=null;try{s=await FS.getDoc(dref("providers",u.uid))}catch(e){}
  if(s&&s.exists()){const d=s.data();return card(`<div class="c"><h3>You already have a provider profile</h3><p class="m">Status: <b>${esc(d.status)}</b>. ${d.status==="pending"?"We are reviewing it. You will get an email when it is decided.":""}</p><a class="btn" href="account.html#p-overview">Open provider dashboard</a></div>`)}
  form(u);
}
function form(u){
  card(`<p class="m">Joining is free. We review every profile before it is published. Signed in as <b>${esc(u.email)}</b>. Your email is kept private and used only for notifications.</p>
  <form id="jf" novalidate>
  <div class="f"><label for="j_name">Your name or business name</label><input id="j_name" maxlength="100" value="${esc(u.displayName||"")}"><span class="err" data-for="j_name"></span></div>
  <div class="f"><label for="j_phone">Phone / WhatsApp number</label><input id="j_phone" type="tel" placeholder="+94771234567"><span class="err" data-for="j_phone"></span></div>
  <div class="f"><label for="j_cat">Main category</label><select id="j_cat"><option value="">Select category</option>${catOptions("",'')}<option>${OTHER}</option></select><span class="err" data-for="j_cat"></span></div>
  <div class="f"><label for="j_svc">Main service / subcategory</label><input id="j_svc" list="j_sl" maxlength="120" placeholder="e.g. House wiring"><datalist id="j_sl"></datalist><span class="err" data-for="j_svc"></span></div>
  <div class="f"><label for="j_extra">Additional services <span class="m">(optional, comma separated)</span></label><input id="j_extra" maxlength="200"></div>
  ${suggestHTML("s_")}
  ${geoHTML("","","")}
  <div class="f"><label for="j_areas">Service areas <span class="m">(optional, comma separated)</span></label><input id="j_areas" maxlength="200" placeholder="e.g. Colombo, Gampaha, Kalutara"></div>
  <div class="f"><label for="j_exp">Years of experience <span class="m">(optional)</span></label><input id="j_exp" type="number" min="0" max="60"></div>
  <div class="f"><label for="j_about">Service description</label><textarea id="j_about" rows="4" maxlength="1500"></textarea><span class="err" data-for="j_about"></span></div>
  <div class="f"><label><input type="checkbox" id="j_ok"> I agree my name, service, location and phone number will be shown publicly after approval</label><span class="err" data-for="j_ok"></span></div>
  <button class="btn" id="j_btn">Submit for review</button><p class="m" id="j_msg" role="status"></p></form>`);
  bindGeo(root);
  const cat=root.querySelector("#j_cat"),dl=root.querySelector("#j_sl");
  cat.onchange=()=>{dl.innerHTML=servicesFor(cat.value).slice(0,120).map(x=>`<option value="${esc(x)}">`).join("")};
  bindSuggest(root,"s_",x=>{if(x.kind==="Category"){cat.value=x.name}else{cat.value=x.cat;cat.onchange();root.querySelector("#j_svc").value=x.name}root.querySelector("#s_sg").open=false});
  root.querySelector("#jf").onsubmit=async e=>{e.preventDefault();
    const v=i=>root.querySelector("#"+i),err={};
    const name=v("j_name").value.trim(),phone=cleanPhone(v("j_phone").value),cat_=v("j_cat").value,svc=v("j_svc").value.trim(),co=v("g_co").value,rg=v("g_rg").value,about=v("j_about").value.trim();
    if(!name)err.j_name="Required";if(!validPhone(phone))err.j_phone="Enter a valid phone number";if(!cat_)err.j_cat="Select a category";if(!svc)err.j_svc="Required";
    if(!co)err.g_co="Select a country";if(co&&!rg)err.g_rg="Required";if(about.length<10)err.j_about="Please describe your work (at least 10 characters)";if(!v("j_ok").checked)err.j_ok="Please tick to continue";
    const sg=readSuggest(root,"s_");if(sg&&sg.error){root.querySelector("#s_err").textContent=sg.error;root.querySelector("#s_sg").open=true;return}
    root.querySelectorAll(".err[data-for]").forEach(s=>s.textContent=err[s.dataset.for]||"");
    if(Object.keys(err).length)return;
    const exp=v("j_exp").value.trim();
    const d={name,phone,category:cat_,service:svc,country:co,district:rg,experience:exp===""?"0":String(Math.max(0,Math.min(60,+exp||0))),about:about.slice(0,1500),status:"pending",availability:"available",availabilityAt:ts(),verification:"unverified",ratingAvg:0,ratingCount:0,createdAt:ts(),updatedAt:ts()};
    const ex=v("j_extra").value.trim(),ct=v("g_ct").value.trim(),ar=v("j_areas").value.trim();if(ex)d.extra=ex.slice(0,200);if(ct)d.city=ct.slice(0,80);if(ar)d.areas=ar.slice(0,200);
    const b=v("j_btn"),msg=v("j_msg");b.disabled=true;msg.textContent="Sending…";
    try{
      await FS.setDoc(dref("providers",u.uid),d);
      await FS.setDoc(dref("providersPrivate",u.uid),{email:u.email,createdAt:ts(),updatedAt:ts()});
      ping({t:"providerApplied",id:u.uid});
      let sid=null;
      if(sg&&sg.data){try{const r=await FS.addDoc(col("categorySuggestions"),{...sg.data,providerUid:u.uid,providerName:name,status:"pending",createdAt:ts()});sid=r.id;ping({t:"categorySuggested",id:sid})}catch(x){}}
      card(`<div class="c"><h3>Thank you! Your profile was submitted.</h3><p class="m">We will review it and email you at <b>${esc(u.email)}</b>. It will appear on the site after approval.${sid?" Your category suggestion was sent to the admin too.":""}</p><a class="btn" href="account.html#p-overview">Open provider dashboard</a></div>`);
    }catch(x){console.error(x);b.disabled=false;msg.textContent="Sorry, it could not be saved. Please try again in a moment."}
  };
}
start();
