
/* Robots that are not in the ROBOTS table. This runs before the sim, which merges window.ROBOTS_EXTRA into ROBOTS and
   then calls robotImportMenu() once RINFO and ROSTER exist. Three sources:
   - build time: robots/<key>/profile.json (pipeline/import_robot.mjs), injected by build.py as ROBOTS_EXTRA. These are
     real assets: they join the roster and the player 1 / player 2 / online robot buttons.
   - drafts made in the robot editor (src/robot_editor.js): profile in localStorage, model in IndexedDB.
   - community robots the owner approved: the list cached in localStorage, models from /api/robots (kept in IndexedDB).
   Drafts and community robots stay out of ROSTER at boot (the loading screen waits for every roster model); the editor
   adds them when the Robots screen opens. They can also be selected for splitscreen and shared privately in a room. */
(function(){
const X=window.ROBOTS_EXTRA=window.ROBOTS_EXTRA||{};
const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch(e){return null;}};
const clean=(s,n)=>String(s==null?'':s).replace(/[<>&"'`\\]/g,'').slice(0,n||40);
window.RI_KEYS={drafts:'drivetrainer5829drafts',community:'drivetrainer5829community'};
const drafts=read(RI_KEYS.drafts)||{},comm=read(RI_KEYS.community)||{};
// a draft already published (its submission is in the community list) is the community robot from now on
const pubIds=(Array.isArray(comm.robots)?comm.robots:[]).map(r=>r&&r.id);
for(const k of Object.keys(drafts)){const d=drafts[k];if(!d||!d.profile||X[k]||!/^d[0-9a-z]{4,12}$/.test(k)||(d.sub&&pubIds.includes(d.sub.id)))continue;
  X[k]=Object.assign({},d.profile,{key:k,model:'draft:'+k,_draft:true,_info:d.info,_from:d.base});}
for(const r of Array.isArray(comm.robots)?comm.robots:[]){if(!r||!/^c[0-9a-f]{8}$/.test(r.id)||X[r.id]||!r.profile)continue;
  X[r.id]=Object.assign({},r.profile,{key:r.id,team:clean(r.team,5),name:clean(r.name),kind:r.kind,model:'comm:'+r.id,_community:true,_info:r.info});}
// a draft is tested from the editor and is never the robot at boot; a community robot is, once its model is kept in this
// browser. Otherwise start on the built-in robot (the editor puts its mass and inertia back, S._riReset)
try{const s=read('drivetrainer5829'),P=s&&X[s.robot];
  if(P&&!s._riMultiplayer&&(P._draft||(P._community&&!(comm.cached||[]).includes(s.robot)))){s.robot=P._from&&P._from.key||'5829';s._riReset=1;localStorage.setItem('drivetrainer5829',JSON.stringify(s));}}catch(e){}

window.robotImportMenu=function(RINFO,ROSTER){
  for(const k of Object.keys(X)){const P=X[k],I=P._info||{};
    RINFO[k]={num:clean(I.num||P.team||k,8),name:clean(I.name||P.name||k),loc:clean(I.loc||(P._draft?'Draft · not published':P._community?'Community robot':'Imported robot'),60),
      tags:(Array.isArray(I.tags)&&I.tags.length?I.tags:['Imported']).slice(0,6).map(t=>clean(t,24)),about:I.about?clean(I.about,240):'',generic:!!I.generic};   // a generic robot (pipeline/build_archetypes.mjs): its own description
    if(P._draft||P._community)continue;
    if(!ROSTER.includes(k))ROSTER.splice(Math.max(0,ROSTER.indexOf('mk5n')),0,k);
    for(const id of ['p1Rob','p2Rob','onRob','lbyRobs']){const g=document.getElementById(id);if(!g||g.querySelector('[data-k="'+k+'"]'))continue;
      const b=document.createElement('button');b.dataset.k=k;b.textContent=RINFO[k].num+'*';b.title=RINFO[k].name+(RINFO[k].generic?' (generic robot)':' (imported)');g.insertBefore(b,g.querySelector('[data-k="mk5n"]'));}}};

/* models of drafts ('draft:<key>') and community robots ('comm:<id>'), called first by loadGLB(): returns true when it
   takes the key. Draft and community GLBs live in IndexedDB 'drivetrainer5829-robots' (store 'glb'); community models
   are fetched from the robots API the first time. */
let dbp=null;
let dracoPromise=null;
/* the Draco decoder (compressed community and draft models): the site's own copy first (assets draco_*), the CDN only if that
   fails. It came from the CDN alone, when the first compressed model loaded: on a slow or filtered network those models and
   their previews never appeared (2026-11-14). */
const DRACO_CDN='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/',dracoAsset=k=>typeof assetURL==='function'?assetURL(k):null;
const addScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no(new Error('could not load the Draco decoder'));};document.head.appendChild(s);});
window.riDracoReady=function(){return dracoPromise||(dracoPromise=(async()=>{
  if(!THREE.DRACOLoader){const own=dracoAsset('draco_loader');try{await addScript(own||DRACO_CDN+'loaders/DRACOLoader.js');}catch(e){if(!own)throw e;await addScript(DRACO_CDN+'loaders/DRACOLoader.js');}}
  const d=new THREE.DRACOLoader();d.setDecoderPath(DRACO_CDN+'libs/draco/gltf/');
  const mine={'draco_wasm_wrapper.js':'draco_wrapper','draco_decoder.wasm':'draco_wasm'},cdn=d._loadLibrary.bind(d);
  d._loadLibrary=(name,type)=>{const u=mine[name]&&dracoAsset(mine[name]);if(!u)return cdn(name,type);
    return fetch(u).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return type==='arraybuffer'?r.arrayBuffer():r.text();}).catch(()=>cdn(name,type));};
  d.setWorkerLimit(Math.max(1,Math.min(8,(navigator.hardwareConcurrency||4)-1)));GLL.setDRACOLoader(d);return d;
})().catch(e=>{dracoPromise=null;throw e;}));};
window.riParse=async function(buf){const b=ArrayBuffer.isView(buf)?buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength):buf;
  if(b.byteLength>=20){const v=new DataView(b),n=v.getUint32(12,true);if(n<=b.byteLength-20&&new TextDecoder().decode(new Uint8Array(b,20,n)).includes('KHR_draco_mesh_compression'))await riDracoReady();}
  const g=await new Promise((ok,no)=>GLL.parse(b,'',ok,no));
  const encoded=g.parser.json.extras&&g.parser.json.extras.riInterior;
  if(Array.isArray(encoded)){if(encoded.length>32||encoded.reduce((n,F)=>n+(Array.isArray(F.size)?F.size.reduce((a,b)=>a*b,1):Infinity),0)>8000000)throw new Error('Too many CAD contact cells');g.scene._riFields=await Promise.all(encoded.map(RobotInterior.unpack));}
  else g.scene._riFields=await riBuildInterior(g.scene);
  return g;};
// Upgrade previously built drafts/community models locally; no upload or source CAD is required.
async function riBuildInterior(root){root.updateMatrixWorld(true);const groups=new Map(),v=new THREE.Vector3();
  root.traverse(o=>{if(!o.isMesh||o.userData.shadowProxy||!o.geometry.attributes.position||o.material?.name==='bumper')return;let node=null;for(let p=o.parent;p&&p!==root;p=p.parent)if(/^(comp_\d+|hood|tur_\d+(_hood)?|mech_\d+)$/.test(p.name)){node=p;break;}const name=node?node.name:'chassis';let g=groups.get(name);if(!g)groups.set(name,g={name,rest:node?node.matrixWorld.toArray():new THREE.Matrix4().toArray(),parts:[]});
    const a=o.geometry.attributes.position,q=a.normalized?(a.array instanceof Int16Array?32767:a.array instanceof Uint16Array?65535:a.array instanceof Int8Array?127:255):1,V=new Float32Array(a.count*3);for(let i=0;i<a.count;i++){v.set(a.getX(i)/q,a.getY(i)/q,a.getZ(i)/q).applyMatrix4(o.matrixWorld).toArray(V,i*3);}g.parts.push({V,ix:o.geometry.index?Uint32Array.from(o.geometry.index.array):Uint32Array.from({length:a.count},(_,i)=>i)});});
  const url=URL.createObjectURL(new Blob(['importScripts('+JSON.stringify(new URL(assetURL('robot_processor'),location.href).href)+')'],{type:'application/javascript'}));let worker;
  try{return await new Promise((ok,no)=>{worker=new Worker(url);worker.onerror=e=>{e.preventDefault();no(new Error(e.message||'Could not build CAD contacts'));};worker.onmessage=({data:m})=>m.type==='error'?no(new Error(m.message)):m.type==='result'&&ok(m.fields);const data=[...groups.values()],transfer=data.flatMap(g=>g.parts.flatMap(p=>[p.V.buffer,p.ix.buffer]));worker.postMessage({type:'interior',groups:data},transfer);});}
  finally{if(worker)worker.terminate();URL.revokeObjectURL(url);}
}
window.riDB=function(){return dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open('drivetrainer5829-robots',1);
  r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('glb'))d.createObjectStore('glb');if(!d.objectStoreNames.contains('drafts'))d.createObjectStore('drafts');};
  /* the browser may close the database (site data cleared in another tab): opened again at the next use */
  r.onsuccess=()=>{const d=r.result;d.onclose=()=>{dbp=null;};d.onversionchange=()=>{d.close();dbp=null;};ok(d);};r.onerror=()=>{dbp=null;no(r.error);};}));};
/* a full disk ends a write with 'abort' alone: without it the save waited forever (a draft stuck on 'Building the robot model') */
const done=(t,ok,no)=>{t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error&&t.error.name==='QuotaExceededError'?new Error('this browser\'s storage is full: delete a draft or an old replay first'):t.error||new Error('this browser could not store it'));};
window.riGet=async function(store,k){const d=await riDB();return new Promise((ok,no)=>{const q=d.transaction(store).objectStore(store).get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});};
window.riPut=async function(store,k,v){const d=await riDB();return new Promise((ok,no)=>{const t=d.transaction(store,'readwrite');t.objectStore(store).put(v,k);done(t,ok,no);});};
window.riDel=async function(store,k){const d=await riDB();return new Promise((ok,no)=>{const t=d.transaction(store,'readwrite');t.objectStore(store).delete(k);done(t,ok,no);});};
window.riLoad=function(key,cb){const m=/^(draft|comm):(\w+)$/.exec(key);if(!m)return false;
  const fail=e=>{window.__assets[key]='error';console.warn('robot model failed',key,e);};
  (async()=>{let buf=await riGet('glb',key).catch(()=>null);
    if(!buf&&m[1]==='comm'){const r=await fetch(netApi('robots?model='+m[2]+(window.RI_REVIEW&&RI_REVIEW.id===m[2]?'&t='+encodeURIComponent(RI_REVIEW.t):'')));if(!r.ok)throw new Error('HTTP '+r.status);buf=await r.arrayBuffer();
      if(!(window.RI_REVIEW&&RI_REVIEW.id===m[2])){await riPut('glb',key,buf).catch(()=>{});const c=read(RI_KEYS.community)||{};c.cached=[...new Set([...(c.cached||[]),m[2]])];try{localStorage.setItem(RI_KEYS.community,JSON.stringify(c));}catch(e){}}}
    if(!buf)throw new Error('model not in this browser');
    const g=await riParse(buf);window.__assets[key]='ok';cb(g);})().catch(fail);
  return true;};
})();
