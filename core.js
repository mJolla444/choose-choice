import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import * as FS from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import * as AU from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
export const NOTIFY_URL="https://script.google.com/macros/s/AKfycbxzP__aGHhOIpTaZhuSkYB5auD5uac-LRQH8uFTlGXgSqkFv0BRPKJgm_0enQZAb1LyJA/exec";
const app=initializeApp({apiKey:"AIzaSyD-1h4HVNYn2P4RywEmMqSC8Wg2ExjkRZ8",authDomain:"choose-choice-33524.firebaseapp.com",projectId:"choose-choice-33524",storageBucket:"choose-choice-33524.firebasestorage.app",messagingSenderId:"940315521482",appId:"1:940315521482:web:dfecd961f4c64c285f5f33"});
export const db=FS.getFirestore(app),auth=AU.getAuth(app);
export {FS,AU};
export const col=n=>FS.collection(db,n);
export const dref=(...a)=>FS.doc(db,...a);
export const ts=()=>FS.serverTimestamp();
export const norm=d=>{const o={id:d.id,...d.data()};for(const k in o){const v=o[k];if(v&&typeof v.toMillis==="function")o[k]=v.toMillis()}return o};
/* tell the server-side mailer (Apps Script) that something happened. It only receives an id, never content. */
export const ping=p=>{if(!NOTIFY_URL)return;try{fetch(NOTIFY_URL,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(p)}).catch(()=>{})}catch(e){}};
const _eu={};
/* creates users/{uid} once. Safe to call many times at the same time (sign-in + auth listener) */
export function ensureUser(u){if(_eu[u.uid])return _eu[u.uid];return _eu[u.uid]=(async()=>{try{const r=dref("users",u.uid);const s=await FS.getDoc(r);if(!s.exists())await FS.setDoc(r,{name:((u.displayName||"").slice(0,100))||"User",email:u.email||"",createdAt:ts()})}catch(e){console.warn("ensureUser",e)}})()}
export async function signIn(){const r=await AU.signInWithPopup(auth,new AU.GoogleAuthProvider());await ensureUser(r.user);return r.user}
export const whenUser=()=>new Promise(res=>{const un=AU.onAuthStateChanged(auth,u=>{un();res(u)})});
export const newId=()=>"CC-"+Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b%32]).join("");
export const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const fmt=ms=>ms?new Date(ms).toLocaleString():"";
export const STATUS={submitted:"Submitted",contacted:"Contacted",in_discussion:"In discussion",completed:"Completed",cancelled:"Cancelled"};
export const AVDAYS=7;
export const avState=(p,days)=>{if(p.availability!=="available")return p.availability||"unavailable";const d=((days||AVDAYS)*864e5);return(p.availabilityAt&&Date.now()-p.availabilityAt>d)?"stale":"available"};
export const AVLBL={available:["Available","#067D62"],busy:["Busy","#B36B00"],unavailable:["Unavailable","#D13212"],stale:["Confirmation needed","#6B7280"]};
