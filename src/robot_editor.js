/* Robot editor: import a robot's CAD in the page, set its values, test-drive it and submit it for approval
   (docs/CAD_IMPORT.md). build.py injects this after the sim's script, so it uses the sim's globals (nav, swapRobot,
   startFromMenu, ROBOTS, RINFO, ROSTER, PV, GLL, prepRobotModel, netApi, ...). The CAD maths is in src/robot_cad.js
   (RobotCAD); drafts and community robot models are stored by src/robot_import.js (riGet / riPut). */
(function(){
'use strict';
const RC=window.RobotCAD,DEG=Math.PI/180;
const CDN='https://cdn.jsdelivr.net/npm/';
const LIB={draco:CDN+'three@0.128.0/examples/js/loaders/DRACOLoader.js',dracoPath:CDN+'three@0.128.0/examples/js/libs/draco/gltf/',
  exporter:CDN+'three@0.128.0/examples/js/exporters/GLTFExporter.js',simplifier:CDN+'meshoptimizer@0.22.0/meshopt_simplifier.js'};
const TRI_BUDGET=150000,ABS_ERR=0.0025,MAX_GLB=6e6;
// moving parts each robot type animates, in the comp_N order of the sim's robot-assembly code (animateComps)
const ROLES={turret:[['turret','Turret','turns about the vertical axis'],['hood','Hood','tilts on the turret (side-to-side hinge)'],['slide','Intake slide','slides forward']],
  dumper:[['hood','Hood','tilts (side-to-side hinge)'],['slap','Slapdown intake','swings down (side-to-side hinge)'],['hopper','Hopper slide','slides forward']],none:[]};
const TYPES=[['turret','Turret shooter','like 9995: aims with a turret, shoots on the move'],['dumper','Chassis-aimed shooter','like 5829: turns the robot to aim']];   // a drive base only (kind 'none') is always drawn as the sim's MK5n base, so it is not offered here
const BASE={turret:'9995',dumper:'5829',none:'mk5n'};
const STEPS=['CAD','Size','Parts','Values','Test'];
const clean=(s,n)=>String(s==null?'':s).replace(/[<>&"'`\\]/g,'').trim().slice(0,n||40);
const h=t=>esc(String(t==null?'':t));
const E={step:0,src:null,orient:{up:'y',yaw:0},shift:[0,0,0],M:null,over:{},kind:'turret',roles:{},vals:null,key:null,draft:null,prev:null,testing:false,busy:false,view:{yaw:0.8,pitch:0.45,zoom:1},sel:null,tryV:{}};
window.RI_EDITOR=E;

/* ---------------- libraries (loaded the first time the editor needs them) ---------------- */
const loaded={};
function script(u){return loaded[u]||(loaded[u]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>{delete loaded[u];no(new Error('could not load '+u.split('/').pop()));};document.head.appendChild(s);}));}
let EL=null;
async function loader(){if(EL)return EL;await script(LIB.draco);const d=new THREE.DRACOLoader();d.setDecoderPath(LIB.dracoPath);EL=new THREE.GLTFLoader();if(window.MeshoptDecoder)EL.setMeshoptDecoder(window.MeshoptDecoder);EL.setDRACOLoader(d);return EL;}
async function tools(){await Promise.all([script(LIB.exporter),script(LIB.simplifier)]);await MeshoptSimplifier.ready;}

/* ---------------- screen ---------------- */
const CSS=`#scr-rimport .ri-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(300px,1fr);gap:var(--sp-4);align-items:start}
#scr-rimport .ri-view{position:relative;background:var(--s-1);border:1px solid var(--stroke);border-radius:var(--r-2);overflow:hidden}
#scr-rimport .ri-view canvas{display:block;width:100%;aspect-ratio:4/3;touch-action:none;cursor:grab}
#scr-rimport .ri-view .ri-cap{position:absolute;left:10px;bottom:8px;color:var(--fg-3);font:500 12px var(--f-body)}
#scr-rimport .ri-panel{display:flex;flex-direction:column;gap:var(--sp-3)}
#scr-rimport .ri-panel .sx-row{flex-direction:column;align-items:stretch;gap:6px;padding:8px 0;min-height:0}#scr-rimport .ri-panel .sx-ctl,#scr-rimport .ri-panel .sx-box{width:100%}#scr-rimport .ri-panel .sx-box{box-sizing:border-box;height:40px}#scr-rimport .ri-panel .sx-lab small{max-width:none}#scr-rimport .ri-list{max-height:260px;overflow:auto;border:1px solid var(--stroke);border-radius:var(--r-1)}
#scr-rimport .ri-list button{all:unset;display:block;cursor:pointer;padding:6px 10px;font:500 14px var(--f-body);color:var(--fg-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#scr-rimport .ri-list button:hover,#scr-rimport .ri-list button[aria-pressed=true]{background:var(--s-2);color:var(--fg)}
#scr-rimport .ri-kv{display:grid;grid-template-columns:auto 1fr auto;gap:4px 10px;align-items:center;font:500 14px var(--f-body);color:var(--fg-2)}
#scr-rimport .ri-kv input{all:unset;width:84px;padding:4px 8px;border-radius:6px;background:var(--s-2);border:1px solid var(--stroke);color:var(--fg);font:600 14px var(--f-mono,monospace);text-align:right}
#scr-rimport .ri-kv input:focus{border-color:var(--gold-2)}#scr-rimport .ri-kv small{color:var(--fg-3)}
#scr-rimport .ri-role{border:1px solid var(--stroke);border-radius:var(--r-1);padding:10px;display:flex;flex-direction:column;gap:8px}
#scr-rimport .ri-role h4{margin:0;font:700 15px var(--f-body);color:var(--fg)}#scr-rimport .ri-role h4 small{color:var(--fg-3);font-weight:500}
#scr-rimport .ri-steps button{min-width:0}#scr-rimport .ri-warn{color:var(--gold-2);font:500 13px var(--f-body)}
#scr-rimport .ri-drafts{display:flex;flex-direction:column;gap:6px}#scr-rimport .ri-drafts .ri-d{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:8px 10px;border:1px solid var(--stroke);border-radius:var(--r-1);font:500 14px var(--f-body);color:var(--fg-2)}
#scr-rimport .ri-drafts .ri-d b{color:var(--fg)}
@media (max-width:860px){#scr-rimport .ri-grid{grid-template-columns:1fr}}
#riBar{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:calc(100vw - 24px);padding:8px 10px;border-radius:12px;background:rgba(8,12,10,.86);border:1px solid var(--stroke);z-index:30;pointer-events:auto}
#riBar[hidden]{display:none}#riBar span{color:var(--fg-2);font:600 14px var(--f-body);padding:0 6px}#riBar b{color:var(--gold-2)}
#riBar button{all:unset;cursor:pointer;padding:7px 11px;border-radius:7px;background:var(--s-2);border:1px solid var(--stroke);color:var(--fg);font:600 14px var(--f-body)}#riBar button:hover{border-color:var(--gold-2)}`;
function buildScreen(){if($('scr-rimport'))return;
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  const sec=document.createElement('section');sec.className='mscr';sec.id='scr-rimport';sec.hidden=true;
  sec.innerHTML=`<header class="mbar">Drive Trainer<span>2026 Rebuilt</span></header><h2 class="mh" id="riTitle">Import robot</h2>
    <div class="sx-tabs ri-steps" id="riSteps" role="tablist">${STEPS.map((s,i)=>`<button role="tab" data-i="${i}">${i+1} · ${s}</button>`).join('')}</div>
    <div class="ri-grid"><div class="ri-view"><canvas id="riCv" width="640" height="480" aria-label="Robot preview: drag to turn, wheel to zoom"></canvas><div class="ri-cap" id="riCap">Drag to turn · wheel to zoom · gold arrow = front</div></div>
    <div class="ri-panel" id="riPanel"></div></div>
    <div class="mhint" id="riStatus" role="status"></div>
    <footer class="mfoot2"><button class="mbig2" id="riBack">Back</button><span class="sp"></span><button class="mbig2" id="riPrev">Previous</button><button class="mbig2 go" id="riNext">Next</button></footer>
    <input type="file" id="riDirIn" webkitdirectory multiple hidden><input type="file" id="riFileIn" accept=".glb,.gltf,.json" multiple hidden>`;
  $('scr-robots').after(sec);
  $('riBack').onclick=()=>nav('back');$('riPrev').onclick=()=>go(E.step-1);$('riNext').onclick=()=>next();
  sec.querySelectorAll('#riSteps button').forEach(b=>b.onclick=()=>go(+b.dataset.i));
  $('riDirIn').onchange=e=>{const f=[...e.target.files];e.target.value='';readFiles(f);};
  $('riFileIn').onchange=e=>{const f=[...e.target.files];e.target.value='';readFiles(f);};
  orbit($('riCv'));
  // test-drive bar (like the replay bar): back to the editor, reset, load fuel
  const bar=document.createElement('div');bar.id='riBar';bar.className='hud';bar.hidden=true;bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Robot test controls');
  bar.innerHTML=`<span>Testing <b id="riBarName"></b></span><button id="riBarFuel">Load fuel</button><button id="riBarReset">Reset robot</button><button id="riBarEdit">Back to editor</button>`;
  document.body.appendChild(bar);
  $('riBarFuel').onclick=()=>{if(typeof preloadFuel==='function')preloadFuel(Math.min(RP.cap||8,40));};
  $('riBarReset').onclick=()=>{spawnPlayer();if(hasMech())resetMech();};
  $('riBarEdit').onclick=()=>endTest(true);
  // Esc while testing goes back to the editor (before the game's own Esc opens the home menu)
  window.addEventListener('keydown',e=>{if(E.testing&&!menuOpen&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();endTest(true);}},true);
  // the Robots screen gets an Import button
  const f=document.querySelector('#scr-robots .mfoot2');if(f&&!$('rImport')){const b=document.createElement('button');b.className='mbig2';b.id='rImport';b.textContent='Import robot';b.onclick=()=>nav('rimport');f.insertBefore(b,f.querySelector('.sp'));}}
function status(t,warn){const s=$('riStatus');if(!s)return;s.innerHTML=t||'';s.classList.toggle('warn',!!warn);}
function busy(on,t){E.busy=on;if(typeof UPD!=='undefined')UPD.saving=Math.max(0,(UPD.saving||0)+(on?1:-1));if(on)status(`<span class="netwait"><span class="spin"></span>${h(t)}</span>`);$('riNext').disabled=on;$('riPrev').disabled=on;}

/* ---------------- step 1: read the CAD ---------------- */
async function readFiles(files){
  if(E.busy)return;const by=n=>files.find(f=>f.name.toLowerCase()===n);
  const cfgF=by('config.json'),glbs=files.filter(f=>/\.glb$/i.test(f.name));
  if(!glbs.length){status('No .glb file found. Pick an AdvantageScope folder (config.json + model.glb) or one .glb of the whole robot.',true);return;}
  busy(true,'Reading the CAD…');
  try{const L=await loader(),parse=f=>f.arrayBuffer().then(b=>new Promise((ok,no)=>L.parse(b,'',ok,no)));
    let src;
    if(cfgF&&by('model.glb')){const cfg=JSON.parse(await cfgF.text());const base=await parse(by('model.glb'));const comps=[];
      for(let i=0;i<(cfg.components||[]).length;i++){const f=by('model_'+i+'.glb');comps.push(f?await parse(f):null);}
      src={type:'as',name:clean(cfg.name)||'Robot',cfg,base:base.scene,comps:comps.map(g=>g&&g.scene),bytes:files.reduce((a,f)=>a+f.size,0)};}
    else{const f=glbs.sort((a,b)=>b.size-a.size)[0];const g=await parse(f);src={type:'glb',name:clean(f.name.replace(/\.glb$/i,'')),base:g.scene,comps:[],bytes:f.size};}
    E.src=src;E.orient={up:'y',yaw:0};E.roles={};E.over={};E.key=null;E.draft=null;E.vals=null;E.sel=null;
    if(src.type==='glb'){const z=upGuess(src.base);E.orient.up=z;}
    partsList();place();defaultRoles();go(1);
    status(`Read <b>${h(src.name)}</b>: ${fmtTris(countTris(src.base)+src.comps.reduce((a,c)=>a+(c?countTris(c):0),0))} triangles, ${(src.bytes/1e6).toFixed(1)} MB.`);}
  catch(e){console.warn(e);status('Could not read that CAD: '+h(e.message||e),true);}
  finally{busy(false);if(E.step===0)render();}}
const countTris=o=>{let n=0;o.traverse(m=>{if(m.isMesh){const g=m.geometry;n+=(g.index?g.index.count:g.attributes.position.count)/3;}});return Math.round(n);};
const fmtTris=n=>n>=1e6?(n/1e6).toFixed(2)+' M':Math.round(n/1e3)+' k';
// Onshape and most CAD export Z-up; three.js / AdvantageScope GLBs are Y-up: the axis with the smallest extent is up
function upGuess(root){const b=new THREE.Box3().setFromObject(root),s=b.getSize(new THREE.Vector3());return s.z<s.y*0.8?'z':'y';}

/* the robot frame: AdvantageScope config, or the chosen up axis + front, then floor at y = 0 and centred on the wheels */
function frameMatrix(){const s=E.src;let m;
  if(s.type==='as'){m=new THREE.Matrix4().fromArray(RC.cfgMatrix(s.cfg.rotations,s.cfg.position));}
  else{m=new THREE.Matrix4();if(E.orient.up==='z')m.makeRotationX(-Math.PI/2);m.premultiply(new THREE.Matrix4().makeRotationY(E.orient.yaw*Math.PI/2));}
  return m.premultiply(new THREE.Matrix4().makeTranslation(E.shift[0],E.shift[1],E.shift[2]));}
// triangle records of the meshes under `root` (skipping `skip` nodes) in the robot frame
function records(root,M,skip){const out=[],v=new THREE.Vector3();root.updateMatrixWorld(true);
  root.traverse(o=>{if(!o.isMesh||!o.visible)return;for(let p=o;p&&p!==root;p=p.parent)if(skip&&skip.has(p))return;
    const g=o.geometry,P=g.attributes.position,W=new THREE.Matrix4().multiplyMatrices(M,o.matrixWorld),q=P.normalized?(P.array instanceof Int16Array?32767:P.array instanceof Uint16Array?65535:P.array instanceof Int8Array?127:255):1;
    const V=new Float32Array(P.count*3);for(let i=0;i<P.count;i++){v.set(P.getX(i)/q,P.getY(i)/q,P.getZ(i)/q).applyMatrix4(W);V[i*3]=v.x;V[i*3+1]=v.y;V[i*3+2]=v.z;}
    const mat=Array.isArray(o.material)?o.material[0]:o.material,c=mat&&mat.color?[mat.color.r,mat.color.g,mat.color.b,mat.transparent?mat.opacity:1]:[0.5,0.5,0.5,1];
    out.push({V,ix:g.index?Uint32Array.from(g.index.array):null,color:c,node:o});});
  return out;}
// what is fixed (chassis) and what each picked part is, as sets of nodes
// only the roles the chosen robot type animates; a part tagged for another type stays fixed geometry
function partNodes(){const map={},ok=ROLES[E.kind].map(x=>x[0]);for(const r of Object.keys(E.roles)){const p=ok.includes(r)&&E.roles[r]&&E.parts.find(x=>x.id===E.roles[r].part);if(p)map[r]=p.node;}return map;}
function fixedRoot(){return E.src.base;}
// measure the fixed robot, then shift so the floor is y = 0 and the wheels are centred
function place(){const s=E.src;E.shift=[0,0,0];
  const run=()=>{const M=frameMatrix(),skip=new Set(Object.values(partNodes())),fixed=records(fixedRoot(),M,skip),extra=[...s.comps.filter(Boolean).flatMap(c=>records(c,M)),...[...skip].flatMap(n=>records(n,M))];return {fixed,m:RC.measure(fixed,extra)};};
  let r=run();if(!r.m){E.M=null;view3d();return;}
  // a single GLB keeps its CAD origin: stand it on the floor and centre its box first (the wheels are sorted into
  // quadrants about the centre), then centre it on the four wheels
  if(s.type==='glb'){const b=r.m.bumper;let lo=1e9;for(const q of r.fixed)for(let i=1;i<q.V.length;i+=3)if(q.V[i]<lo)lo=q.V[i];
    E.shift=[-(b.x0+b.x1)/2,-lo,-(b.z0+b.z1)/2];r=run();
    const mc=Object.values(r.m.modules);if(mc.length===4){E.shift[0]-=mc.reduce((a,q)=>a+q.x,0)/4;E.shift[2]-=mc.reduce((a,q)=>a+q.z,0)/4;r=run();}}
  E.M=r.m;view3d();}

/* ---------------- parts: AdvantageScope components, or named nodes of the GLB ---------------- */
function partsList(){const s=E.src,L=[];
  if(s.type==='as')s.comps.forEach((c,i)=>{if(c){c.updateMatrixWorld(true);L.push({id:'c'+i,label:'Component '+i+' (model_'+i+'.glb)',node:c,depth:0,tris:countTris(c),comp:i});}});
  // a GLB: its named sub-assemblies and parts, without the wrapper that holds everything, unnamed primitives
  // ('mesh…') and Onshape's 'occurrence of' copies of the instance above them
  else{let n=0;const all=countTris(s.base);(function walk(o,d){for(const ch of o.children){const t=countTris(ch),nm=ch.name||'';if(t<40)continue;
    const show=nm&&t<all*0.9&&!/^mesh\d*([\s_]|$)/i.test(nm)&&!/^occurrence[\s_]of/i.test(nm);   // GLTFLoader turns spaces in node names into _
    if(show&&n<400)L.push({id:'n'+n++,label:nm.replace(/_/g,' '),node:ch,depth:d,tris:t});if(d<5)walk(ch,show?d+1:d);}})(s.base,0);}
  E.parts=L;}
function defaultRoles(){E.roles={};const R=ROLES[E.kind];
  if(E.src.type==='as')R.forEach(([r],i)=>{const want=E.kind==='turret'?{turret:0,slide:1}:{hood:0,slap:1,hopper:2};const c=want[r];if(c!=null&&E.parts.find(p=>p.comp===c))setRole(r,'c'+c);});}
function setRole(r,id){if(!id){delete E.roles[r];return;}const p=E.parts.find(x=>x.id===id);if(!p)return;
  for(const k of Object.keys(E.roles))if(E.roles[k].part===id&&k!==r)delete E.roles[k];
  E.roles[r]={part:id,pivot:defaultPivot(r,p),flip:false};E.tryV[r]=0;}
// AdvantageScope gives each component's pivot; otherwise the part's box: turret at its centre, hoods and slapdowns on
// their lowest edge toward the robot centre, slides where they are
function defaultPivot(r,p){if(E.src.type==='as'&&p.comp!=null)return RC.asPivot(E.src.cfg,E.src.cfg.components[p.comp]).map(v=>+v.toFixed(4));
  const b=boxOf(p.node),c=b.getCenter(new THREE.Vector3());
  if(r==='turret')return [c.x,b.min.y,c.z].map(v=>+v.toFixed(4));
  if(r==='hood'||r==='slap'){const x=Math.abs(b.min.x)<Math.abs(b.max.x)?b.min.x:b.max.x;return [x,b.min.y,0].map(v=>+v.toFixed(4));}
  return [c.x,c.y,c.z].map(v=>+v.toFixed(4));}
function boxOf(node){const M=frameMatrix(),b=new THREE.Box3(),v=new THREE.Vector3();for(const r of records(node,M))for(let i=0;i<r.V.length;i+=3)b.expandByPoint(v.set(r.V[i],r.V[i+1],r.V[i+2]));return b;}

/* ---------------- values (defaults from the CAD and the built-in robot of the same type) ---------------- */
function defaults(){const T=ROBOTS[BASE[E.kind]],M=E.M||{},sh=T.shot||{},L=2*(M.hx||0.42),W=2*(M.hy||0.42),mass=E.vals&&E.vals.mass||T.mass;
  return {name:E.src?E.src.name:'Robot',team:'',mass,moi:+(mass*(L*L+W*W)/12).toFixed(2),cgH:+(M.cgH||T.cgH||0.2).toFixed(3),finish:true,
    intakeRate:T.intake?T.intake.rate:40,cap:T.cap||48,belt:T.hop?T.hop.belt:1.8,fireRate:sh.rate||12,fwAccel:sh.fwAccel||8000,idle:sh.idle||1500,hoodRate:sh.hoodRate||60,
    hubMin:sh.hubMin||1,hubMax:sh.hubMax||8,hoodSpan:sh.hoodMax&&sh.hoodMin?+(sh.hoodMax-sh.hoodMin).toFixed(1):26,turretRate:T.turret?Math.round(T.turret.slew/DEG):570,
    slide:E.kind==='turret'?(T.intake&&T.intake.reach||0.3):(T.hopperSlide||0.28),slapDeg:T.intake&&T.intake.angle?Math.round(T.intake.angle/DEG):150};}
const VALS=[
  ['Robot',[['mass','Mass','kg',20,80,0.5,'With battery and bumpers'],['moi','Rotational inertia','kg·m²',2,12,0.1,'Estimated from the bumper box; use your PathPlanner robotMOI if you have it'],['cgH','Centre of mass height','m',0.08,0.5,0.005]]],
  ['Intake',[['intakeRate','Intake rate','fuel/s',5,60,1],['slide','Intake / hopper slide travel','m',0.05,0.5,0.005,'How far the slide moves out'],['slapDeg','Slapdown swing','°',30,180,1,'',k=>k==='dumper']],k=>k!=='none'],
  ['Hopper',[['cap','Capacity','fuel',8,80,1],['belt','Belt / roller speed','m/s',0.5,8,0.1]],k=>k!=='none'],
  ['Shooter',[['fireRate','Fire rate','fuel/s',1,25,0.5],['fwAccel','Flywheel spin-up','rpm/s',1000,20000,500],['idle','Flywheel idle','rpm',0,4000,50],['hoodRate','Hood speed','°/s',10,200,5],['hoodSpan','Hood travel','°',0,60,0.5],['hubMin','Closest hub shot','m',0.5,5,0.05],['hubMax','Farthest hub shot','m',2,12,0.1],['turretRate','Turret speed','°/s',60,1200,10,'',k=>k==='turret']],k=>k!=='none']];

/* ---------------- step panels ---------------- */
function go(i){i=clamp(i,0,STEPS.length-1);if(i>0&&!E.src&&!E.draft){status('Pick your CAD first.',true);i=0;}
  if(E.draft&&!E.src&&i>0&&i<3)i=3;E.step=i;render();}
function next(){if(E.step===3){saveDraft().then(ok=>{if(ok)go(4);});return;}if(E.step<4)go(E.step+1);}
function render(){buildScreen();const s=E.step;
  document.querySelectorAll('#riSteps button').forEach((b,i)=>{b.setAttribute('aria-selected',String(i===s));b.disabled=i>0&&!E.src&&!(E.draft&&i>=3);});
  $('riTitle').textContent=E.draft?'Robot · '+(E.vals&&E.vals.name||'draft'):'Import robot';
  $('riPrev').hidden=s===0;$('riNext').hidden=s===4;$('riNext').textContent=s===3?'Save draft':'Next';
  const P=$('riPanel');P.innerHTML=[step0,step1,step2,step3,step4][s]();wire(P);view3d();}
function step0(){const ds=draftIndex(),keys=Object.keys(ds);
  return `<div class="pcard"><h3>Your robot's CAD</h3><p>An <b>AdvantageScope folder</b> (config.json + model.glb + model_N.glb), or <b>one .glb</b> of the whole robot. In Onshape: right-click the top-level assembly → Export → GLB, tick "Export models oriented Y axis up". STEP: convert it to GLB first (CAD Assistant or Mayo).</p></div>
    <div class="row" style="display:flex;gap:8px;flex-wrap:wrap"><button class="mbtn" id="riPickDir">Choose folder</button><button class="mbtn" id="riPickFile">Choose .glb file</button></div>
    ${E.src?`<p class="mhint">Loaded: <b>${h(E.src.name)}</b></p>`:''}
    <div class="mlab">Your drafts</div><div class="ri-drafts">${keys.length?keys.map(k=>{const d=ds[k];return `<div class="ri-d"><span><b>${h(d.info&&d.info.num||'')}</b> ${h(d.info&&d.info.name||k)} · <small>${h(subText(d.sub))}</small></span><span><button class="mbtn" data-open="${k}">Open</button> <button class="mlink" data-del="${k}">Delete</button></span></div>`;}).join(''):'<div class="mhint">None yet.</div>'}</div>`;}
function subText(sub){return !sub?'draft, not submitted':sub.status==='approved'?'approved: everyone can drive it':sub.status==='rejected'?'not approved'+(sub.why?': '+sub.why:''):sub.status==='pending'?'waiting for approval':'submitting…';}
function step1(){const M=E.M,s=E.src;if(!M)return `<p class="mhint">Nothing measurable in this file.</p>`;
  const o=s.type==='glb'?`<div class="mlab">Orientation</div><div class="mseg2 small" id="riUp"><span class="lb">Up axis</span><button data-up="y" aria-pressed="${E.orient.up==='y'}">Y</button><button data-up="z" aria-pressed="${E.orient.up==='z'}">Z</button></div>
    <div class="mseg2 small" id="riYaw"><span class="lb">Front</span>${[0,1,2,3].map(k=>`<button data-yaw="${k}" aria-pressed="${E.orient.yaw===k}">${k*90}°</button>`).join('')}</div><div class="mhint">Turn until the gold arrow points out of the intake side: that is the front in the sim.</div>`
    :`<div class="mhint">Orientation comes from the AdvantageScope config.json (rotations and position).</div>`;
  const row=(k,l,u,v)=>`<label for="riM-${k}">${l}</label><input id="riM-${k}" data-m="${k}" value="${(E.over[k]!=null?E.over[k]:v)==null?'':(+(E.over[k]!=null?E.over[k]:v)).toFixed(3)}" inputmode="decimal"><small>${u}</small>`;
  return o+`<div class="mlab">Measured (edit if wrong)</div><div class="ri-kv">${row('hx','Bumper half length','m',M.hx)}${row('hy','Bumper half width','m',M.hy)}${row('modX','Module X (from centre)','m',M.modX)}${row('modY','Module Y (from centre)','m',M.modY)}${row('frameHX','Frame half length','m',M.frameHX)}${row('frameHY','Frame half width','m',M.frameHY)}${row('heightCAD','Height','m',M.heightCAD)}${row('belly','Ground clearance','m',M.belly)}${row('bumperBottom','Bumper bottom','m',M.bumperBottom)}</div>
    ${M.notes.map(n=>`<div class="ri-warn">${h(n)}</div>`).join('')}${val('heightCAD')>0.5652?`<div class="ri-warn">Taller than the trench opening (0.565 m): it will not drive under the trench.</div>`:''}`;}
function step2(){const R=ROLES[E.kind];
  const opts=r=>`<button data-role="${r}" data-part="" aria-pressed="${!E.roles[r]}">None</button>`+E.parts.map(p=>`<button data-role="${r}" data-part="${p.id}" aria-pressed="${!!(E.roles[r]&&E.roles[r].part===p.id)}" style="padding-left:${10+p.depth*14}px">${h(p.label)} <small>${fmtTris(p.tris)}</small></button>`).join('');
  return `<div class="mlab">Robot type</div><div class="mseg2" id="riKind">${TYPES.map(([k,l])=>`<button data-kind="${k}" aria-pressed="${E.kind===k}">${l}</button>`).join('')}</div><div class="mhint">${h(TYPES.find(t=>t[0]===E.kind)[2])}</div>`+
    (E.parts.length?R.map(([r,l,d])=>{const x=E.roles[r];return `<div class="ri-role"><h4>${l} <small>${d}</small></h4><div class="ri-list">${opts(r)}</div>`+(x?`<div class="ri-kv">${['x','y','z'].map((a,i)=>`<label>Pivot ${a}</label><input data-piv="${r}" data-a="${i}" value="${x.pivot[i].toFixed(3)}" inputmode="decimal"><small>m</small>`).join('')}</div>
      <div class="sx-row"><div class="sx-lab">Try it</div><div class="sx-ctl"><div class="sx-box"><input type="range" data-try="${r}" min="0" max="1" step="0.01" value="${E.tryV[r]||0}"></div></div></div>${r==='turret'?'':`<div class="mseg2 small"><span class="lb">Direction</span><button data-flip="${r}" aria-pressed="${!x.flip}">Normal</button><button data-flip="${r}" data-v="1" aria-pressed="${!!x.flip}">Reversed</button></div>`}`:'')+`</div>`;}).join(''):
      (R.length?`<div class="mhint">This file has no separate parts to pick, so nothing will move. Export the robot with its sub-assemblies (one GLB of the top-level assembly) or use an AdvantageScope folder.</div>`:''));}
function step3(){if(!E.vals)E.vals=defaults();const v=E.vals;
  const sl=(k,l,u,mn,mx,st,hint)=>{const x=+v[k];const p=Math.round(((x-mn)/(mx-mn))*100);return `<div class="sx-row"><div class="sx-lab">${l}${hint?`<small>${hint}</small>`:''}</div><div class="sx-ctl"><div class="sx-box"><input type="range" data-v="${k}" min="${mn}" max="${mx}" step="${st}" value="${x}" style="--p:${clamp(p,0,100)}%"><output id="riO-${k}">${fmtNum(x,st)} ${u}</output></div></div></div>`;};
  return `<div class="ri-kv"><label for="riName">Robot name</label><input id="riName" data-t="name" value="${h(v.name)}" maxlength="40" style="width:180px;text-align:left"><small></small><label for="riTeam">Team number</label><input id="riTeam" data-t="team" value="${h(v.team)}" maxlength="5" inputmode="numeric" style="width:80px"><small></small></div>
    <div class="mseg2 small"><span class="lb">Colours</span><button data-fin="1" aria-pressed="${v.finish}">Real finishes</button><button data-fin="0" aria-pressed="${!v.finish}">CAD colours</button></div>`+
    VALS.filter(([,,f])=>!f||f(E.kind)).map(([g,rows])=>`<div class="sx-gh">${g}</div>`+rows.filter(r=>!r[7]||r[7](E.kind)).map(r=>sl(...r.slice(0,7))).join('')).join('')+
    `<div class="mhint">Hopper shape, intake zone and fuel paths come from ${h(RINFO[BASE[E.kind]]?RINFO[BASE[E.kind]].num:BASE[E.kind])}, the built-in robot of this type.</div>`;}
function step4(){const d=E.draft;if(!d)return `<p class="mhint">Save the draft first.</p>`;const sub=d.sub,online=typeof netLive==='function'&&netLive();
  return `<div class="pcard"><h3>${h(d.info.num)} · ${h(d.info.name)}</h3><p>${fmtTris(d.tris)} triangles · ${(d.size/1e6).toFixed(2)} MB · ${h(subText(sub))}</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="mbig2 go" id="riTest" ${online?'disabled':''}>Test robot</button><button class="mbig2" id="riSubmit" ${sub&&sub.status!=='rejected'?'disabled':''}>Submit for approval</button>${sub&&sub.status!=='approved'?`<button class="mbtn" id="riWithdraw">Withdraw</button>`:''}</div>
    ${online?'<div class="ri-warn">Leave the online room to test a robot.</div>':''}
    <div class="mhint">Test robot drops you into free drive with it (Esc comes back here). Submitting sends the model and its values to the site owner; once approved, everyone can pick it on the Robots screen.</div>
    <div class="ri-kv"><label for="riBy">Your name</label><input id="riBy" value="${h(S.driverName||'')}" maxlength="20" style="width:180px;text-align:left"><small>shown to the owner</small></div>`;}
const fmtNum=(x,st)=>st>=1?String(Math.round(x)):st>=0.1?x.toFixed(1):st>=0.01?x.toFixed(2):x.toFixed(3);
const val=k=>E.over[k]!=null?E.over[k]:E.M&&E.M[k];
function wire(P){
  const q=(s,f)=>P.querySelectorAll(s).forEach(f);
  q('#riPickDir',b=>b.onclick=()=>$('riDirIn').click());q('#riPickFile',b=>b.onclick=()=>$('riFileIn').click());
  q('[data-open]',b=>b.onclick=()=>openDraft(b.dataset.open));q('[data-del]',b=>b.onclick=()=>delDraft(b.dataset.del));
  q('[data-up]',b=>b.onclick=()=>{E.orient.up=b.dataset.up;place();render();});
  q('[data-yaw]',b=>b.onclick=()=>{E.orient.yaw=+b.dataset.yaw;place();render();});
  q('[data-m]',i=>i.onchange=()=>{const x=parseFloat(i.value);if(isFinite(x))E.over[i.dataset.m]=x;else delete E.over[i.dataset.m];view3d();});
  q('[data-kind]',b=>b.onclick=()=>{if(E.kind===b.dataset.kind)return;E.kind=b.dataset.kind;E.vals=null;defaultRoles();place();render();});
  q('[data-role]',b=>b.onclick=()=>{setRole(b.dataset.role,b.dataset.part);E.sel=b.dataset.part||null;place();render();});
  q('[data-piv]',i=>i.onchange=()=>{const x=parseFloat(i.value),r=E.roles[i.dataset.piv];if(r&&isFinite(x)){r.pivot[+i.dataset.a]=x;view3d();}});
  q('[data-try]',i=>i.oninput=()=>{E.tryV[i.dataset.try]=+i.value;view3d();});
  q('[data-flip]',b=>b.onclick=()=>{const r=E.roles[b.dataset.flip];if(r){r.flip=!!b.dataset.v;render();}});
  q('[data-v]',i=>{if(i.tagName!=='INPUT')return;i.oninput=()=>{const k=i.dataset.v,st=+i.step;E.vals[k]=+i.value;i.style.setProperty('--p',((+i.value-i.min)/(i.max-i.min)*100)+'%');const o=$('riO-'+k);if(o)o.textContent=fmtNum(+i.value,st)+' '+o.textContent.split(' ').slice(1).join(' ');};});
  q('[data-t]',i=>i.oninput=()=>{E.vals[i.dataset.t]=i.dataset.t==='team'?i.value.replace(/\D/g,'').slice(0,5):clean(i.value);});
  q('[data-fin]',b=>b.onclick=()=>{E.vals.finish=b.dataset.fin==='1';render();});
  q('#riTest',b=>b.onclick=()=>startTest());q('#riSubmit',b=>b.onclick=()=>submit());q('#riWithdraw',b=>b.onclick=()=>withdraw());}

/* ---------------- 3D preview: the raw CAD in the robot frame (steps 1-2), the processed robot afterwards ---------------- */
let V3=null;
function view3d(){const cv=$('riCv');if(!cv||mScreen!=='rimport'||window.__noDraw)return;pvInit();
  if(E.step>=3&&E.draft&&ROBOTS[E.draft.key]&&PV.models[ROBOTS[E.draft.key].model]){$('riCap').textContent='As the sim draws it · drag to turn';pvDraw(E.draft.key,cv,E.view.yaw);return;}
  if(!E.src){const g=cv.getContext('2d');g.fillStyle='#1b1d21';g.fillRect(0,0,cv.width,cv.height);g.fillStyle='#737d76';g.font='600 22px Barlow,Segoe UI,Arial,sans-serif';g.textAlign='center';g.fillText('Pick your robot CAD',cv.width/2,cv.height/2);return;}
  if(!V3){V3={scene:new THREE.Scene(),root:new THREE.Group(),marks:new THREE.Group()};V3.scene.background=new THREE.Color(0x1b1d21);V3.scene.add(new THREE.HemisphereLight(0xffffff,0x3a3a3a,1.6));const d=new THREE.DirectionalLight(0xffffff,1.6);d.position.set(2,4,3);V3.scene.add(d);const d2=new THREE.DirectionalLight(0xa8bcff,0.7);d2.position.set(-3,2,-2);V3.scene.add(d2);
    const grid=new THREE.GridHelper(2,20,0x44474e,0x2c2f34);V3.scene.add(grid);V3.scene.add(V3.root);V3.scene.add(V3.marks);V3.cam=new THREE.PerspectiveCamera(30,4/3,0.05,30);}
  // shallow clones of the raw scenes (geometry shared) under one group that applies the robot frame; the originals stay
  // parentless so records() measures them in their own scene frame
  if(V3.src!==E.src){V3.root.clear();const map=new Map(),pair=(a,b)=>{map.set(a,b);a.children.forEach((c,i)=>pair(c,b.children[i]));};
    const mats=new Map(),matte=m=>{if(!mats.has(m)){const c=m&&m.color?m.color:new THREE.Color(0.6,0.6,0.6),t=m&&m.transparent;mats.set(m,new THREE.MeshLambertMaterial({color:c,transparent:!!t,opacity:t?Math.max(0.25,m.opacity):1,side:THREE.DoubleSide}));}return mats.get(m);};
    for(const s of [E.src.base,...E.src.comps])if(s){const c=s.clone();pair(s,c);c.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(matte):matte(o.material);});V3.root.add(c);}
    V3.src=E.src;for(const p of E.parts){p.view=map.get(p.node);p.rest=p.view.matrix.clone();}}
  V3.root.matrixAutoUpdate=false;V3.root.matrix.copy(frameMatrix());
  // moving parts at their "try it" positions
  for(const p of E.parts){p.view.matrixAutoUpdate=false;p.view.matrix.copy(p.rest);}
  V3.root.updateMatrixWorld(true);
  for(const r of Object.keys(E.roles)){const x=E.roles[r],p=E.parts.find(q=>q.id===x.part),u=E.tryV[r]||0;if(!p||!u)continue;const v=E.vals||defaults();
    const piv=new THREE.Vector3(...x.pivot),R=new THREE.Matrix4(),s=x.flip?-1:1;
    if(r==='turret')R.makeRotationY(u*Math.PI);else if(r==='hood')R.makeRotationZ(s*u*v.hoodSpan*DEG);else if(r==='slap')R.makeRotationZ(-s*u*v.slapDeg*DEG);else R.makeTranslation(s*u*v.slide,0,0);
    const Mr=new THREE.Matrix4().makeTranslation(piv.x,piv.y,piv.z).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-piv.x,-piv.y,-piv.z));
    const parentW=p.view.parent.matrixWorld,local=new THREE.Matrix4().copy(parentW).invert().multiply(Mr).multiply(p.view.matrixWorld);p.view.matrix.copy(local);p.view.updateMatrixWorld(true);}
  // markers: front arrow, wheel contacts, bumper box, pivots
  V3.marks.clear();const M=E.M;
  if(M){const hx=val('hx')||M.hx,hy=val('hy')||M.hy;V3.marks.add(new THREE.ArrowHelper(new THREE.Vector3(1,0,0),new THREE.Vector3(hx,0.03,0),0.35,0xffd21f,0.1,0.06));
    const bx=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2*hx,0.1,2*hy)),new THREE.LineBasicMaterial({color:0xffd21f}));bx.position.y=0.05+((val('bumperBottom')||0.03));V3.marks.add(bx);
    const mx=val('modX'),my=val('modY');if(mx&&my)for(const [a,b] of [[1,1],[1,-1],[-1,1],[-1,-1]]){const c=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.01,24),new THREE.MeshBasicMaterial({color:0x4ade80}));c.position.set(a*mx,0.005,b*my);V3.marks.add(c);}}
  for(const r of Object.keys(E.roles)){const s=new THREE.Mesh(new THREE.SphereGeometry(0.02,12,8),new THREE.MeshBasicMaterial({color:0xff5a5a,depthTest:false}));s.position.set(...E.roles[r].pivot);s.renderOrder=9;V3.marks.add(s);}
  const W=cv.width,H=cv.height,cam=V3.cam,ht=(M&&M.heightCAD)||0.5,rad=M?Math.hypot((val('hx')||M.hx)+0.4,val('hy')||M.hy,ht/2):0.8,d=rad/Math.sin(cam.fov*DEG/2)/E.view.zoom,cy=ht/2;
  cam.aspect=W/H;cam.position.set(Math.cos(E.view.yaw)*Math.cos(E.view.pitch)*d,cy+Math.sin(E.view.pitch)*d,Math.sin(E.view.yaw)*Math.cos(E.view.pitch)*d);cam.lookAt(0,cy,0);cam.updateProjectionMatrix();
  if(PV.r.domElement.width!==W||PV.r.domElement.height!==H)PV.r.setSize(W,H,false);PV.r.render(V3.scene,cam);const g=cv.getContext('2d');g.clearRect(0,0,W,H);g.drawImage(PV.r.domElement,0,0,W,H);}
function orbit(cv){let d=null;cv.addEventListener('pointerdown',e=>{d={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId);});
  cv.addEventListener('pointermove',e=>{if(!d)return;E.view.yaw+=(e.clientX-d.x)*0.01;E.view.pitch=clamp(E.view.pitch+(e.clientY-d.y)*0.01,-0.2,1.4);d={x:e.clientX,y:e.clientY};view3d();});
  const up=()=>{d=null;};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{e.preventDefault();E.view.zoom=clamp(E.view.zoom*(e.deltaY<0?1.1:1/1.1),0.4,4);view3d();},{passive:false});}

/* ---------------- processing: robot-frame triangles -> sim model (GLB) + profile ---------------- */
// the comp_N order of the sim's robot assembly for each type, and how each part moves (axis, sign)
const SLOT={turret:{turret:'comp_0',slide:'comp_1',hood:'hood'},dumper:{hood:'comp_0',slap:'comp_1',hopper:'comp_2'},none:{}};
async function buildModel(){
  await tools();const M=frameMatrix(),nodes=partNodes(),roleOf=new Map();for(const r of Object.keys(nodes))roleOf.set(nodes[r],r);
  const skip=new Set(Object.values(nodes)),fixed=records(fixedRoot(),M,skip);
  // AdvantageScope components without a role stay fixed
  if(E.src.type==='as')E.src.comps.forEach(c=>{if(c&&!skip.has(c))fixed.push(...records(c,M));});
  const extra=[...skip].flatMap(n=>records(n,M,new Set([...skip].filter(x=>x!==n))));
  const meas=RC.measure(fixed,extra)||E.M,sorted=RC.sortChassis(fixed,meas);
  // triangles per (part, colour): collected as references first, then copied once into one typed array per bucket
  const buckets=new Map(),add=(group,key,color,V,idx)=>{if(!idx.length)return;let b=buckets.get(group+'|'+key);if(!b){b={group,key,color,src:[],n:0};buckets.set(group+'|'+key,b);}b.src.push([V,idx]);b.n+=idx.length;};
  const ck=c=>(c[3]<0.99?'t_':'c_')+c.slice(0,3).map(v=>Math.round(v*100)).join('_');
  fixed.forEach((r,i)=>{const s=sorted.parts[i];add('chassis',ck(r.color),r.color,r.V,s.keep);add('chassis','bumper',[...(sorted.bumperColor||[0.1,0.1,0.1]),1],r.V,s.bumper);});
  for(const n of skip){const r=roleOf.get(n),inner=new Set([...skip].filter(x=>x!==n));for(const q of records(n,M,inner)){const idx=q.ix||Uint32Array.from({length:q.V.length/3},(_,i)=>i);add(r,ck(q.color),q.color,q.V,idx);}}
  // weld, simplify to the triangle budget, creased normals
  const welded=[];
  for(const b of buckets.values()){const P=new Float32Array(b.n*3);let o=0;for(const [V,idx] of b.src)for(let i=0;i<idx.length;i++){const k=idx[i]*3;P[o++]=V[k];P[o++]=V[k+1];P[o++]=V[k+2];}
    b.src=null;const w=RC.weld(P,Uint32Array.from({length:b.n},(_,i)=>i),1e-4);if(w.ix.length)welded.push({b,w,scale:MeshoptSimplifier.getScale(w.V,3)||1});}
  let err=ABS_ERR,geo=null;
  for(let pass=0;pass<5;pass++){let total=0;geo=[];
    for(const {b,w,scale} of welded){let I=w.ix;
      if(I.length>300){const r=MeshoptSimplifier.simplify(w.ix,w.V,3,Math.max(36,Math.floor(w.ix.length*0.02/3)*3),Math.min(1,err/scale));I=r[0];}
      if(!I.length)continue;total+=I.length/3;geo.push({b,w,I});}
    if(total<=TRI_BUDGET)break;err*=1.8;}
  geo=geo.map(({b,w,I})=>({b,cn:RC.creaseNormals(w.V,I,38)}));
  // the scene the sim expects: chassis + comp_N at their pivots (+ the hood inside the turret)
  const root=new THREE.Group();root.name='robot';const groups={chassis:new THREE.Group()};groups.chassis.name='chassis';root.add(groups.chassis);
  const slot=SLOT[E.kind],piv=r=>new THREE.Vector3(...E.roles[r].pivot);
  for(const r of Object.keys(E.roles)){if(!slot[r]||!nodes[r])continue;const g=new THREE.Group();g.name=slot[r];const flip=E.roles[r].flip&&r!=='turret'&&!(r==='hood'&&E.kind==='turret');
    let parent=root,at=piv(r);if(r==='hood'&&E.kind==='turret'&&E.roles.turret){parent=null;at=piv(r).sub(piv('turret'));g.userData.sign=E.roles[r].flip?-1:1;}
    // reversed parts: a mirrored wrapper turns the sim's rotation (or slide) the other way, the inner mirror undoes it for the geometry
    let outer=g;if(flip){outer=new THREE.Group();outer.name=slot[r]+'_rev';outer.scale.set(-1,1,1);outer.add(g);}
    outer.position.copy(at);const inner=new THREE.Group();inner.name=slot[r]+'_geo';if(flip)inner.scale.set(-1,1,1);inner.position.copy(piv(r).negate());if(flip)inner.position.x*=-1;g.add(inner);groups[r]={node:g,inner,outer,parent};}
  for(const r of Object.keys(groups)){if(r==='chassis')continue;const x=groups[r];(x.parent||(groups.turret&&groups.turret.node)||root).add(x.outer);}
  const mats=new Map();
  for(const {b,cn} of geo){const target=b.group==='chassis'?groups.chassis:groups[b.group]&&groups[b.group].inner;if(!target)continue;
    const g=new THREE.BufferGeometry(),nv=cn.V.length/3;g.setAttribute('position',new THREE.BufferAttribute(cn.V,3));g.setAttribute('normal',new THREE.BufferAttribute(cn.N,3));g.setIndex(new THREE.BufferAttribute(nv<65536?Uint16Array.from(cn.ix):cn.ix,1));
    let m=mats.get(b.key);if(!m){const tr=b.color[3]<0.99;m=new THREE.MeshStandardMaterial({color:new THREE.Color(b.color[0],b.color[1],b.color[2]),metalness:0,roughness:tr?0.15:0.6});m.name=b.key;if(tr){m.transparent=true;m.opacity=0.32;m.side=THREE.DoubleSide;}mats.set(b.key,m);}
    const mesh=new THREE.Mesh(g,m);mesh.name=b.key;target.add(mesh);}
  let tris=0;root.traverse(o=>{if(o.isMesh)tris+=o.geometry.index.count/3;});
  const glb=await new Promise((ok,no)=>{try{new THREE.GLTFExporter().parse(root,ok,{binary:true});}catch(e){no(e);}});
  return {glb,tris,meas};}
// the sim profile: the built-in robot of the same type, with the measured size, the picked pivots and the person's values
function makeProfile(key,meas){const base=BASE[E.kind],T=JSON.parse(JSON.stringify(ROBOTS[base])),v=E.vals,m=Object.assign({},meas,E.over);
  for(const k of ['recolor','_hoodProf','_slapF','_slots','_base','_from']) delete T[k];if(T.hop){delete T.hop.ramp;delete T.hop.blocks;}
  const P=Object.assign(T,{key,name:v.name||'Robot',team:v.team||null,model:'draft:'+key,kind:E.kind,mass:v.mass,moi:v.moi,cgH:v.cgH,
    height:m.heightCAD,heightCAD:m.heightCAD,belly:m.belly||0.03,bumperBottom:m.bumperBottom||0.03});
  if(v.finish)P.finish='real';else delete P.finish;
  if(E.kind==='none')return P;
  Object.assign(P,{modX:m.modX,modY:m.modY,hx:m.hx,hy:m.hy,frameHX:m.frameHX,frameHY:m.frameHY});
  const dx=m.hx-ROBOTS[base].hx;   // the intake sits at the bumper front: move the intake zone and outline with it
  if(P.intake){P.intake.rate=v.intakeRate;P.intake.zoneX0+=dx;P.intake.zoneX1+=dx;}if(P.app){if(P.app.front0!=null)P.app.front0+=dx;if(P.app.front!=null)P.app.front+=dx;}
  P.cap=Math.round(v.cap);if(P.hop)P.hop.belt=v.belt;
  const sh=P.shot;sh.rate=v.fireRate;sh.fwAccel=v.fwAccel;sh.idle=v.idle;sh.hoodRate=v.hoodRate;sh.hubMin=v.hubMin;sh.hubMax=Math.max(v.hubMax,v.hubMin+0.5);sh.hoodMax=+(sh.hoodMin+v.hoodSpan).toFixed(2);
  const pv=r=>E.roles[r]&&E.roles[r].pivot;
  if(E.kind==='turret'){const t=pv('turret'),T0=ROBOTS[base].turret;P.turret.slew=v.turretRate*DEG;
    if(t){P.turret.x=t[0];P.turret.y=-t[2];P.turret.z=t[1];sh.z=+(t[1]+(ROBOTS[base].shot.z-T0.z)).toFixed(4);if(P.hop&&P.hop.feed){P.hop.feed.x+=t[0]-T0.x;P.hop.feed.y+=-t[2]-T0.y;}}
    P.intake.reach=v.slide;if(P.push)P.push.ext=v.slide;if(P.hop&&P.hop.ext)P.hop.ext.len=v.slide;if(P.netZone&&P.netZone.slide!=null)P.netZone.slide=v.slide;}
  else{const hp=pv('hood');P.intake.angle=v.slapDeg*DEG;P.hopperSlide=v.slide;if(P.hop&&P.hop.ext)P.hop.ext.len=v.slide;
    // 5829's hood pivot is (-0.2245, 0.4578) and its shot leaves 7.6 cm behind and 6.2 cm above it
    if(hp){sh.x=+(hp[0]-0.0755).toFixed(4);sh.z=+(hp[1]+0.0622).toFixed(4);if(P.dump){P.dump.x=sh.x;P.dump.z=sh.z;}}}
  return P;}

/* ---------------- drafts ---------------- */
function draftIndex(){try{return JSON.parse(localStorage.getItem(RI_KEYS.drafts)||'{}')||{};}catch(e){return {};}}
function saveIndex(ix){try{localStorage.setItem(RI_KEYS.drafts,JSON.stringify(ix));return true;}catch(e){status('Browser storage is full: delete a draft first.',true);return false;}}
async function saveDraft(){if(E.busy)return false;const v=E.vals||(E.vals=defaults());
  if(!/^\d{1,5}$/.test(v.team||'')){status('Enter your team number (digits only) before saving.',true);return false;}
  if(!E.src){if(E.draft){await updateDraftValues();return true;}return false;}
  busy(true,'Building the robot model… (large CAD can take a minute)');
  try{const key=E.key||('d'+Date.now().toString(36).slice(-6)+Math.floor(Math.random()*1296).toString(36));E.key=key;
    const {glb,tris,meas}=await buildModel();if(glb.byteLength>MAX_GLB)throw new Error('the model is '+(glb.byteLength/1e6).toFixed(1)+' MB after simplifying (limit 6 MB)');
    const profile=makeProfile(key,meas),base=BASE[E.kind],info={num:v.team,name:v.name,loc:'Draft · not published',tags:tagsFor()};
    const d={key,profile,info,base:{key:base,mass:ROBOTS[base].mass,moi:ROBOTS[base].moi},tris,size:glb.byteLength,at:Date.now(),sub:E.draft&&E.draft.sub||null,vals:Object.assign({},v),kind:E.kind};
    await riPut('glb','draft:'+key,glb);await riPut('drafts',key,d);
    const ix=draftIndex();ix[key]={profile,info,base:d.base,sub:d.sub,vals:d.vals,kind:d.kind,tris,size:d.size};if(!saveIndex(ix))return false;
    E.draft=d;await register(key,glb);status(`Saved <b>${h(v.name)}</b>: ${fmtTris(tris)} triangles, ${(glb.byteLength/1e6).toFixed(2)} MB. Test it, then submit it.`);return true;}
  catch(e){console.warn(e);status('Could not build the robot: '+h(e.message||e),true);return false;}
  finally{busy(false);}}
function tagsFor(){return ['Imported',...(E.kind==='turret'?['Turret']:E.kind==='dumper'?['Aims with the chassis']:['Drive base only'])];}
// values-only edit of a reopened draft (its CAD is not kept): rebuild the profile around the stored model
async function updateDraftValues(){const d=E.draft,v=E.vals;const P=d.profile;
  Object.assign(P,{name:v.name,team:v.team,mass:v.mass,moi:v.moi,cgH:v.cgH});if(v.finish)P.finish='real';else delete P.finish;
  if(P.kind!=='none'){if(P.intake)P.intake.rate=v.intakeRate;P.cap=Math.round(v.cap);if(P.hop)P.hop.belt=v.belt;const sh=P.shot;Object.assign(sh,{rate:v.fireRate,fwAccel:v.fwAccel,idle:v.idle,hoodRate:v.hoodRate,hubMin:v.hubMin,hubMax:Math.max(v.hubMax,v.hubMin+0.5),hoodMax:+(sh.hoodMin+v.hoodSpan).toFixed(2)});
    if(P.kind==='turret'){P.turret.slew=v.turretRate*DEG;P.intake.reach=v.slide;if(P.push)P.push.ext=v.slide;if(P.hop&&P.hop.ext)P.hop.ext.len=v.slide;}else{P.intake.angle=v.slapDeg*DEG;P.hopperSlide=v.slide;if(P.hop&&P.hop.ext)P.hop.ext.len=v.slide;}}
  d.info.num=v.team;d.info.name=v.name;d.vals=Object.assign({},v);d.at=Date.now();await riPut('drafts',d.key,d);
  const ix=draftIndex();ix[d.key]=Object.assign(ix[d.key]||{},{profile:P,info:d.info,vals:d.vals});saveIndex(ix);
  const buf=await riGet('glb','draft:'+d.key);await register(d.key,buf);status('Saved.');}
async function openDraft(key){const d=await riGet('drafts',key).catch(()=>null);if(!d){status('That draft is not in this browser any more.',true);return;}
  E.src=null;E.draft=d;E.key=key;E.kind=d.kind;E.vals=Object.assign(defaults(),d.vals);const buf=await riGet('glb','draft:'+key);await register(key,buf);if(d.sub&&d.sub.id)refreshStatus();go(3);}
async function delDraft(key){const ix=draftIndex(),d=ix[key];if(d&&d.sub&&d.sub.id&&d.sub.status!=='approved')await fetch(netApi('robots?id='+d.sub.id+'&key='+encodeURIComponent(d.sub.upKey)),{method:'DELETE'}).catch(()=>{});
  delete ix[key];saveIndex(ix);await riDel('drafts',key).catch(()=>{});await riDel('glb','draft:'+key).catch(()=>{});
  if(rkey()===key)swapRobot((ROBOTS[key]&&ROBOTS[key]._from&&ROBOTS[key]._from.key)||'5829');unregister(key);if(E.key===key){E.draft=null;E.key=null;}render();}
// make a draft (or community robot) drivable: ROBOTS / RINFO entry, model in the preview cache, tile on the Robots screen
async function register(key,glb,extra){const d=E.draft&&E.draft.key===key?E.draft:null,P=JSON.parse(JSON.stringify(extra?extra.profile:d.profile));   // a copy: the sim adds its own caches to RP
  Object.assign(P,extra?{key,model:'comm:'+key,_community:true}:{key,model:'draft:'+key,_draft:true,_from:d.base});ROBOTS[key]=P;
  const I=extra?extra.info:d.info;RINFO[key]={num:clean(I.num,8),name:clean(I.name),loc:clean(I.loc||(extra?'Community robot':'Draft · not published'),60),tags:(I.tags||['Imported']).map(t=>clean(t,24))};
  if(!ROSTER.includes(key))ROSTER.splice(Math.max(0,ROSTER.indexOf('mk5n')),0,key);
  if(glb){const g=await new Promise((ok,no)=>GLL.parse(glb.slice?glb.slice(0):glb,'',ok,no));PV.models[P.model]=prepRobotModel(g.scene,P.model);}
  delete PV.objs[key];const gr=$('rGrid');if(gr)gr.innerHTML='';}
function unregister(key){delete ROBOTS[key];delete RINFO[key];const i=ROSTER.indexOf(key);if(i>=0)ROSTER.splice(i,1);delete PV.objs[key];const gr=$('rGrid');if(gr)gr.innerHTML='';}

/* ---------------- test drive ---------------- */
function startTest(){const d=E.draft;if(!d||E.busy)return;if(typeof netLive==='function'&&netLive()){status('Leave the online room to test a robot.',true);return;}
  if(!E.prev&&!(RP._draft||RP._community))E.prev=rkey();
  status(`<span class="netwait"><span class="spin"></span>Loading ${h(d.info.name)}…</span>`);
  swapRobot(d.key,()=>{E.testing=true;startFromMenu('free');$('riBarName').textContent=d.info.num+' · '+d.info.name;$('riBar').hidden=false;});}
// back from a test drive to the editor (the draft stays the robot until you leave the editor)
function endTest(toEditor){E.testing=false;$('riBar').hidden=true;if(toEditor){lastScr='test';openMenu();nav('rimport');go(E.draft?4:E.step);}}
// leaving the editor puts the robot you had back (a draft is only driven while testing it)
function restore(){if(E.testing)return;if(RP&&RP._draft&&E.prev&&ROBOTS[E.prev]){const k=E.prev;E.prev=null;swapRobot(k);}}

/* ---------------- submit ---------------- */
function pubProfile(P){const o=JSON.parse(JSON.stringify(P));for(const k of Object.keys(o))if(k[0]==='_'||k==='model'||k==='key'||k==='recolor')delete o[k];return o;}
async function submit(){const d=E.draft;if(!d||E.busy)return;const by=clean(($('riBy')||{}).value||S.driverName||'',20);
  if(!by){status('Enter your name so the owner knows who sent it.',true);return;}
  busy(true,'Uploading…');
  try{const r=await fetch(netApi('robots'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({team:d.info.num,name:d.info.name,by,kind:d.kind,profile:pubProfile(d.profile),info:{num:d.info.num,name:d.info.name,loc:'Team '+d.info.num,tags:d.info.tags},size:d.size,tris:d.tris})});
    const j=await r.json().catch(()=>({}));if(!r.ok||!j.id)throw new Error(j.error||('HTTP '+r.status));
    const glb=await riGet('glb','draft:'+d.key),r2=await fetch(netApi('robots?id='+j.id+'&key='+encodeURIComponent(j.upKey)),{method:'PUT',headers:{'Content-Type':'application/octet-stream'},body:glb});
    const j2=await r2.json().catch(()=>({}));if(!r2.ok)throw new Error(j2.error||('HTTP '+r2.status));
    d.sub={id:j.id,upKey:j.upKey,status:'pending'};await saveSub(d);status('Sent. The owner will test and approve it; this page shows the answer.');}
  catch(e){status('Could not submit: '+h(e.message||e),true);}finally{busy(false);render();}}
async function saveSub(d){await riPut('drafts',d.key,d);const ix=draftIndex();if(ix[d.key]){ix[d.key].sub=d.sub;saveIndex(ix);}}
async function refreshStatus(){const d=E.draft;if(!d||!d.sub||!d.sub.id)return;
  try{const r=await fetch(netApi('robots?status='+d.sub.id+'&key='+encodeURIComponent(d.sub.upKey)));if(!r.ok)return;const j=await r.json();d.sub.status=j.status;d.sub.why=j.why||'';await saveSub(d);if(mScreen==='rimport')render();}catch(e){}}
async function withdraw(){const d=E.draft;if(!d||!d.sub)return;await fetch(netApi('robots?id='+d.sub.id+'&key='+encodeURIComponent(d.sub.upKey)),{method:'DELETE'}).catch(()=>{});d.sub=null;await saveSub(d);render();}

/* ---------------- community robots (approved) ---------------- */
// numbers, short strings and small nested objects/arrays only (the server cleans them too)
function sane(o,d){if(d>5)return undefined;if(typeof o==='number')return isFinite(o)&&Math.abs(o)<=1e5?o:undefined;if(typeof o==='boolean')return o;if(typeof o==='string')return clean(o,24);
  if(Array.isArray(o))return o.slice(0,64).map(x=>sane(x,d+1)).filter(x=>x!==undefined);
  if(o&&typeof o==='object'){const r={};for(const k of Object.keys(o).slice(0,80)){if(!/^[A-Za-z][\w]{0,23}$/.test(k))continue;const v=sane(o[k],d+1);if(v!==undefined)r[k]=v;}return r;}return undefined;}
let commAt=0;
async function community(){if(Date.now()-commAt<60000)return;commAt=Date.now();
  try{const ac=new AbortController(),t=setTimeout(()=>ac.abort(),5000);const r=await fetch(netApi('robots'),{signal:ac.signal});clearTimeout(t);if(!r.ok)return;const j=await r.json();
    const list=(j.robots||[]).filter(x=>x&&/^c[0-9a-f]{8}$/.test(x.id)&&['turret','dumper','none'].includes(x.kind)&&x.profile).slice(0,60)
      .map(x=>({id:x.id,team:clean(x.team,5),name:clean(x.name),kind:x.kind,profile:sane(x.profile,0),info:sane(x.info||{},0)}));
    const old=JSON.parse(localStorage.getItem(RI_KEYS.community)||'{}')||{};try{localStorage.setItem(RI_KEYS.community,JSON.stringify({robots:list,at:Date.now(),cached:(old.cached||[]).filter(id=>list.some(x=>x.id===id))}));}catch(e){}
    for(const x of list)if(!ROBOTS[x.id]||ROBOTS[x.id]._community){await register(x.id,null,{profile:Object.assign(x.profile,{team:x.team,name:x.name,kind:x.kind}),info:{num:x.info.num||x.team,name:x.info.name||x.name,loc:'Community robot · team '+x.team,tags:x.info.tags||['Community']}});
      loadRobotGLB('comm:'+x.id,g=>{PV.models['comm:'+x.id]=prepRobotModel(g.scene,'comm:'+x.id);});}
    for(const k of Object.keys(ROBOTS))if(ROBOTS[k]._community&&!list.some(x=>x.id===k)&&k!==rkey()&&!(window.RI_REVIEW&&RI_REVIEW.id===k))unregister(k);
    if(mScreen==='robots')syncMenu();}catch(e){}}
// drafts already in this browser join the Robots screen (models from IndexedDB)
async function drafts(){const ix=draftIndex();for(const k of Object.keys(ix)){if(ROSTER.includes(k)&&PV.models['draft:'+k])continue;const d=ix[k];
  ROBOTS[k]=Object.assign(JSON.parse(JSON.stringify(d.profile)),{key:k,model:'draft:'+k,_draft:true,_from:d.base});RINFO[k]={num:clean(d.info.num,8),name:clean(d.info.name),loc:'Draft · not published',tags:(d.info.tags||['Imported']).map(t=>clean(t,24))};
  if(!ROSTER.includes(k))ROSTER.splice(Math.max(0,ROSTER.indexOf('mk5n')),0,k);loadRobotGLB('draft:'+k,g=>{PV.models['draft:'+k]=prepRobotModel(g.scene,'draft:'+k);if(mScreen==='robots'){delete PV.objs[k];}});}
  const gr=$('rGrid');if(gr)gr.innerHTML='';}

/* ---------------- hooks from the sim ---------------- */
let lastScr='home';
window.riNav=function(scr){buildScreen();
  if(lastScr==='rimport'&&scr!=='rimport'&&!E.testing)restore();
  if(scr==='robots'){drafts();community();const k=document.querySelector('#scr-robots .mlab kbd');if(k)k.textContent=ROSTER.length;}
  if(scr==='rimport'){render();if(E.draft&&E.draft.sub)refreshStatus();}
  // imported robots are singleplayer only: other players would not have the model
  if((scr==='online'||scr==='multi')&&RP&&(RP._draft||RP._community)){const b=(RP._from&&RP._from.key)||'5829';swapRobot(b);}
  lastScr=scr;};
// the test bar only shows while the draft is being driven
setInterval(()=>{if(E.testing&&(!RP||!(RP._draft||RP._community))){E.testing=false;const b=$('riBar');if(b)b.hidden=true;}},500);
// boot: a draft (or uncached community robot) is never the boot robot; robot_import.js swapped it, put the mass back
if(S._riReset){delete S._riReset;S.mass=RP.mass;S.moi=RP.moi;saveS();sizeBot(player);}
// the editor screen and the Robots screen's Import button exist from the start (the sim's first nav ran before this script)
buildScreen();
// the owner's review link: ?robotReview=<id>&t=<token> loads that robot (even pending) straight into a test drive
{const q=new URLSearchParams(location.search),id=q.get('robotReview'),t=q.get('t');
  if(id&&/^c[0-9a-f]{8}$/.test(id)&&t){window.RI_REVIEW={id,t};(async()=>{try{const r=await fetch(netApi('robots?review='+id+'&t='+encodeURIComponent(t)));if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
    buildScreen();await register(id,null,{profile:Object.assign(sane(j.profile,0),{team:clean(j.team,5),name:clean(j.name),kind:j.kind}),info:Object.assign({num:j.team,name:j.name},sane(j.info||{},0),{loc:'Review · '+(j.status||'')})});
    loadRobotGLB('comm:'+id,g=>{PV.models['comm:'+id]=prepRobotModel(g.scene,'comm:'+id);E.draft={key:id,info:{num:clean(j.team,5),name:clean(j.name)}};startTest();});}catch(e){console.warn('robot review',e);}})();}}
window.__ri={E,buildModel,makeProfile,saveDraft,startTest,endTest,register,readFiles,go};
})();
