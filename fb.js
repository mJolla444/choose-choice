import {FS,AU,auth,col,dref,norm,ts,ping,signIn,NOTIFY_URL,ensureUser} from "./core.js";
const CK="cc_prov_v3";
async function approvedProviders(force){
  try{const c=JSON.parse(sessionStorage.getItem(CK)||"null");if(!force&&c&&Date.now()-c.t<3e5)return c.rows}catch(e){}
  const s=await FS.getDocs(FS.query(col("providers"),FS.where("status","==","approved")));
  const rows=s.docs.map(norm);
  try{sessionStorage.setItem(CK,JSON.stringify({t:Date.now(),rows}))}catch(e){}
  return rows;
}
const api={
  user:()=>auth.currentUser,signIn,signOut:()=>AU.signOut(auth),approvedProviders,
  async extraCats(){try{const s=await FS.getDocs(col("categories"));return s.docs.map(norm).filter(c=>c.active!==false&&!c.deleted)}catch(e){return[]}},
  async settings(){try{const s=await FS.getDoc(dref("settings","site"));return s.exists()?s.data():{}}catch(e){return{}}},
  /* anonymous contact / report forms (admin is e-mailed from the posted copy, as before) */
  async save(c,data){await FS.addDoc(col(c),{...data,createdAt:ts()});if(NOTIFY_URL){try{fetch(NOTIFY_URL,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({col:c,...data})}).catch(()=>{})}catch(e){}}}
};
window.__fbr(api);
/* header link: Sign in / My account */
AU.onAuthStateChanged(auth,u=>{const a=document.getElementById("acct");if(a)a.textContent=u?"My account":"Sign in";if(u)ensureUser(u).catch(()=>{})});
/* page-specific modules */
const M={join:"./join.js",request:"./request.js",account:"./account.js",provider:"./profile.js",admin:"./admin.js"};
const pg=document.body.dataset.page;
if(M[pg])import(M[pg]).catch(e=>{const r=document.getElementById("flow-root")||document.getElementById("pp");if(r)r.innerHTML='<div class="c">Could not load this page. Please refresh and try again.</div>';console.error(e)});
