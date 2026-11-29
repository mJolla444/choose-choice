import {esc} from "./core.js";
const CC=()=>window.CC;
export const validPhone=v=>/^\+?\d{9,15}$/.test(String(v||"").replace(/[\s-]/g,""));
export const cleanPhone=v=>String(v||"").replace(/[\s-]/g,"");
export function catOptions(sel,extra){const C=CC();return (extra||"")+C.CATS.map(c=>`<option ${c.name==sel?"selected":""}>${esc(c.name)}</option>`).join("")}
export function servicesFor(catName){const C=CC();const c=C.CATS.find(x=>x.name==catName);return c?C.SVC.filter(s=>s.cat==c.id).map(s=>s.en):[]}
/* existing categories / services that look like what the user typed (duplicate prevention) */
export function similar(name){
  const C=CC();const q=String(name||"").toLowerCase().trim();if(q.length<3)return[];
  const words=q.split(/[^a-z0-9\u0d80-\u0dff\u0b80-\u0bff]+/).filter(w=>w.length>=3);
  const hit=n=>{n=String(n||"").toLowerCase();return n.includes(q)||words.some(w=>n.includes(w))};
  const out=[];
  C.CATS.forEach(c=>{if(hit(c.name))out.push({kind:"Category",name:c.name,cat:c.name})});
  C.SVC.forEach(s=>{if(out.length<8&&hit(s.en))out.push({kind:"Service",name:s.en,cat:(C.CATS.find(c=>c.id==s.cat)||{}).name||""})});
  return out.slice(0,8);
}
export const geoHTML=(co,rg,city)=>{const C=CC();return `<div class="f"><label for="g_co">Country</label><select id="g_co">${C.coOpts(co||"","Select country")}</select><span class="err" data-for="g_co"></span></div>
<div class="f"><label for="g_rg">State / province / district</label><select id="g_rg" ${co?"":"disabled"}>${C.rgOpts(co||"",rg||"",co?"Select "+C.REGLBL[co]:"Select country first")}</select><span class="err" data-for="g_rg"></span></div>
<div class="f"><label for="g_ct">City / town <span class="m">(optional)</span></label><input id="g_ct" maxlength="80" value="${esc(city||"")}"></div>`};
export function bindGeo(root){const C=CC();const co=root.querySelector("#g_co"),rg=root.querySelector("#g_rg");if(!co||!rg)return;co.onchange=()=>{rg.innerHTML=C.rgOpts(co.value,"",co.value?"Select "+C.REGLBL[co.value]:"Select country first");rg.disabled=!co.value}}
export const suggestHTML=(p)=>`<details class="c" id="${p}sg" style="margin:14px 0"><summary style="cursor:pointer;font-weight:600">Can't find your service? Suggest a new category</summary>
<p class="m">Tell us what is missing. An admin reviews every suggestion. It never becomes public automatically.</p>
<div class="f"><label for="${p}n">Proposed category name</label><input id="${p}n" maxlength="80"></div>
<div id="${p}sim"></div>
<div class="f"><label for="${p}p">Suggested parent category <span class="m">(optional)</span></label><select id="${p}p"><option value="">None (new top-level category)</option>${catOptions("")}</select></div>
<div class="f"><label for="${p}s">Proposed subcategory <span class="m">(optional)</span></label><input id="${p}s" maxlength="80"></div>
<div class="f"><label for="${p}d">Service description</label><textarea id="${p}d" rows="3" maxlength="800"></textarea></div>
<div class="f"><label for="${p}x">Additional details <span class="m">(optional)</span></label><textarea id="${p}x" rows="2" maxlength="800"></textarea></div>
<label class="m" id="${p}okw" style="display:none"><input type="checkbox" id="${p}ok"> None of these match. Submit my suggestion anyway.</label><span class="err" id="${p}err"></span></details>`;
/* live duplicate search while typing the proposed name */
export function bindSuggest(root,p,onPick){const n=root.querySelector("#"+p+"n"),sim=root.querySelector("#"+p+"sim"),okw=root.querySelector("#"+p+"okw");if(!n)return;
  n.oninput=()=>{const r=similar(n.value);okw.style.display=r.length?"":"none";sim.innerHTML=r.length?'<p class="m">Similar items already exist. Pick one if it fits:</p><div class="chips">'+r.map((x,i)=>`<button type="button" class="chip" data-i="${i}">${esc(x.kind)}: ${esc(x.name)}</button>`).join("")+"</div>":"";
    sim.querySelectorAll("button").forEach(b=>b.onclick=()=>{if(onPick)onPick(r[+b.dataset.i])})}}
/* read + validate the suggestion form. returns null if empty, {error} or {data} */
export function readSuggest(root,p){const g=i=>(root.querySelector("#"+p+i)||{}).value||"";const name=g("n").trim();if(!name)return null;
  const desc=g("d").trim();if(desc.length<5)return{error:"Please describe the service."};
  const sim=similar(name);const ok=root.querySelector("#"+p+"ok");if(sim.length&&!(ok&&ok.checked))return{error:"Similar categories exist. Pick one of them or tick the box to continue."};
  const o={name:name.slice(0,80),description:desc.slice(0,800)};const par=g("p").trim(),sub=g("s").trim(),det=g("x").trim();if(par)o.parent=par;if(sub)o.sub=sub.slice(0,80);if(det)o.details=det.slice(0,800);return{data:o}}
