/* Robot editor: import a robot's CAD in the page, set its values, test-drive it and submit it for approval
   (docs/CAD_IMPORT.md). build.py injects this after the sim's script, so it uses the sim's globals (nav, swapRobot,
   startFromMenu, ROBOTS, RINFO, ROSTER, PV, GLL, prepRobotModel, netApi, ...). The CAD maths is in src/robot_cad.js
   (RobotCAD); drafts and community robot models are stored by src/robot_import.js (riGet / riPut). */
(function(){
'use strict';
const RC=window.RobotCAD,DEG=Math.PI/180;
const CDN='https://cdn.jsdelivr.net/npm/';
const LIB={draco:CDN+'three@0.128.0/examples/js/loaders/DRACOLoader.js',dracoPath:CDN+'three@0.128.0/examples/js/libs/draco/gltf/',
  exporter:CDN+'three@0.128.0/examples/js/exporters/GLTFExporter.js'};
const TRI_BUDGET=150000,MAX_TRIS=350000,ABS_ERR=0.0025,MAX_GLB=7e6;
// mechanism types: how each one moves (rot: about axis, lin: along it; robot frame x forward, y up, z right) and what
// moves it in the sim. The game types are parts the sim's game code uses (every turret, and the first hood, slapdown,
// linear intake and hopper slide); all others move with the intake, the shooting hood or not at all (riAnimate).
// sign: the sim's own direction for that part (the slapdown swings forward and down as its angle goes negative)
const MT={
  turret:{l:'Turret',move:'rot',axis:'y',game:1,d:'Aims and shoots. Add one for each turret: every turret fires.',re:/turret/i},
  hood:{l:'Hood',move:'rot',axis:'z',game:1,travel:26,drive:'shoot',d:'Tilts to set the shot angle.',re:/hood/i},
  slap:{l:'Slapdown intake',move:'rot',axis:'z',game:1,travel:150,drive:'intake',sign:-1,d:'Swings down to pick up fuel.',re:/slap|pivot.?intake|intake.?pivot|intake.?arm/i},
  slide:{l:'Linear intake',move:'lin',axis:'x',game:1,travel:0.305,drive:'intake',d:'Slides out to pick up fuel.',re:/intake|pushout/i},
  hopper:{l:'Hopper slide',move:'lin',axis:'x',game:1,travel:0.281,drive:'intake',d:'Slides out with the intake.',re:/hopper/i},
  elevator:{l:'Elevator',move:'lin',axis:'y',travel:0.5,drive:'shoot',d:'Goes up and down.',re:/elevator|\blift\b/i},
  arm:{l:'Arm',move:'rot',axis:'z',travel:90,drive:'intake',d:'Swings on a pivot.',re:/\barm\b/i},
  climber:{l:'Climber',move:'lin',axis:'y',travel:0.4,drive:'static',d:'Extends to climb.',re:/climb/i},
  linear:{l:'Other: slides',move:'lin',axis:'x',travel:0.2,drive:'static',d:'Any other part that slides.'},
  rotary:{l:'Other: turns',move:'rot',axis:'z',travel:90,drive:'static',d:'Any other part that turns on a hinge.'}};
const MT_ORDER=Object.keys(MT),DRIVES=[['intake','Intake'],['shoot','Shooting'],['block','Retract held (a blocker)'],['static','Nothing']];
const MCOL=[0xffb020,0x38bdf8,0xf472b6,0x4ade80,0xa78bfa,0xfb923c,0x22d3ee,0xfacc15,0xf87171,0x94a3b8];
const TYPES=[['turret','Turret shooter','aims with a turret and shoots on the move (like 9995)'],['dumper','Chassis-aimed shooter','turns the robot to aim (like 5829)']];   // a drive base only (kind 'none') is always drawn as the sim's MK5n base, so it is not offered
const BASE={turret:'9995',dumper:'5829'};
// an AdvantageScope folder's components in order, for each robot type (the comp_N order the sim's robot code animates)
const AS_ORDER={turret:['turret','slide'],dumper:['hood','slap','hopper']};
const STEPS=['CAD','Size','Mechanisms','Values','Test'];
const clean=(s,n)=>String(s==null?'':s).replace(/[<>&"'`\\]/g,'').trim().slice(0,n||40);
const h=t=>esc(String(t==null?'':t));
const E={step:0,src:null,orient:{up:'y',yaw:0},shift:[0,0,0],M:null,over:{},kindSet:'turret',mechs:[],act:null,nid:0,pick:{mode:'select',last:null},meshes:[],byMesh:new Map(),reg:0,
  vals:null,key:null,draft:null,prev:null,testing:false,busy:false,view:{yaw:0.8,pitch:0.45,zoom:1}};
// a turret makes it a turret shooter; otherwise the type the person picked
const kind=()=>E.mechs.some(m=>m.type==='turret')?'turret':E.kindSet;
window.RI_EDITOR=E;

/* ---------------- libraries (loaded the first time the editor needs them) ---------------- */
const loaded={};
function script(u){return loaded[u]||(loaded[u]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>{delete loaded[u];no(new Error('could not load '+u.split('/').pop()));};document.head.appendChild(s);}));}
let EL=null;
async function loader(){if(EL)return EL;const d=await riDracoReady();EL=new THREE.GLTFLoader();
  EL.register(parser=>{const next={};parser.createUniqueName=function(o){const s=THREE.PropertyBinding.sanitizeNodeName(o||'');let n=s;
    if(this.nodeNamesUsed[n]){let i=next[s]||1;for(;this.nodeNamesUsed[n=s+'_'+i];i++);next[s]=i+1;}this.nodeNamesUsed[n]=true;return n;};return {name:'ri_unique_names'};});if(window.MeshoptDecoder)EL.setMeshoptDecoder(window.MeshoptDecoder);EL.setDRACOLoader(d);return EL;}
const yieldUI=()=>globalThis.scheduler&&scheduler.yield?scheduler.yield():new Promise(ok=>setTimeout(ok,0));
// Transfer copies in short batches; live CAD buffers stay attached for picking, previewing and cancellation.
async function processCAD(action,lists,extra={}){
  const absolute=k=>new URL(assetURL(k),location.href).href,url=URL.createObjectURL(new Blob(['importScripts('+JSON.stringify(absolute('robot_processor'))+')'],{type:'application/javascript'}));
  let worker;try{worker=new Worker(url);}catch(e){URL.revokeObjectURL(url);throw e;}
  let error=null,resolve,reject,settled=false,lastProgress=0,lastStage='';
  const result=new Promise((ok,no)=>{resolve=ok;reject=no;});result.catch(()=>{});
  const fail=e=>{if(settled)return;settled=true;error=e;reject(e);};
  const cancel=()=>{const e=new Error('Processing cancelled. You can change settings and try again.');e.name='AbortError';fail(e);worker.terminate();};
  E.processorCancel=cancel;const button=$('riCancel');if(button)button.hidden=false;
  worker.onerror=e=>{e.preventDefault();fail(new Error(e.message||'Could not start the CAD processor. Reload the page and try again.'));};
  worker.onmessage=({data:m})=>{if(m.type==='progress'){const now=performance.now();if(now-lastProgress>80||m.stage!==lastStage){const el=$('riProgress');if(el)el.textContent=m.stage+(m.total>1?' · '+m.done+'/'+m.total:'')+'…';lastProgress=now;lastStage=m.stage;}}
    else if(m.type==='error')fail(new Error(m.message));else if(m.type==='result'&&!settled){settled=true;resolve(m.result);}};
  try{
    worker.postMessage({type:'start',options:{action,mechs:[],...extra,encoderJS:absolute('robot_encoder'),encoderWasm:absolute('robot_encoder_wasm')}});
    let records=[],transfer=[],started=performance.now();
    const send=()=>{if(records.length)worker.postMessage({type:'append',records},transfer);records=[];transfer=[];};
    for(const list of lists)for(const r of list.records){if(error)throw error;
      const V=new Float32Array(r.V),ix=r.ix?Uint32Array.from(r.ix):Uint32Array.from({length:V.length/3},(_,i)=>i);
      records.push({V,ix,color:r.color,twoSided:r.twoSided,list:list.name,owner:list.owner});transfer.push(V.buffer,ix.buffer);
      if(records.length>=96||performance.now()-started>8){send();await yieldUI();started=performance.now();}
    }
    send();if(error)throw error;worker.postMessage({type:'run'});return await result;
  }finally{worker.terminate();URL.revokeObjectURL(url);if(E.processorCancel===cancel)E.processorCancel=null;const b=$('riCancel');if(b)b.hidden=true;}
}

/* ---------------- screen ---------------- */
// the 3D view is sticky: it stays in sight while the mechanism list scrolls (beside it, or under it on a phone)
const CSS=`#scr-rimport .ri-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(300px,1fr);gap:var(--sp-4);align-items:start}
#scr-rimport .ri-left{position:sticky;top:12px;z-index:2;align-self:start;display:flex;flex-direction:column;gap:var(--sp-2)}
#scr-rimport .ri-view{position:relative;background:var(--s-1);border:1px solid var(--stroke);border-radius:var(--r-2);overflow:hidden}
#scr-rimport .ri-view canvas{display:block;width:100%;aspect-ratio:4/3;touch-action:none;cursor:grab}
#scr-rimport .ri-view .ri-cap{position:absolute;left:10px;bottom:8px;color:var(--fg-3);font:500 12px var(--f-body)}
#scr-rimport #riStatus{margin:0;min-height:1.6em}#scr-rimport #riStatus.warn{color:var(--warn)}
#scr-rimport .ri-panel{display:flex;flex-direction:column;gap:var(--sp-3)}
#scr-rimport .ri-panel .sx-row{flex-direction:column;align-items:stretch;gap:6px;padding:8px 0;min-height:0}#scr-rimport .ri-panel .sx-ctl,#scr-rimport .ri-panel .sx-box{width:100%}#scr-rimport .ri-panel .sx-box{box-sizing:border-box;height:40px}#scr-rimport .ri-panel .sx-lab small{max-width:none}#scr-rimport .ri-list{max-height:260px;overflow:auto;border:1px solid var(--stroke);border-radius:var(--r-1)}
#scr-rimport .ri-list button{all:unset;display:block;cursor:pointer;padding:6px 10px;font:500 14px var(--f-body);color:var(--fg-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#scr-rimport .ri-list button:hover,#scr-rimport .ri-list button[aria-pressed=true]{background:var(--s-2);color:var(--fg)}
#scr-rimport .ri-kv{display:grid;grid-template-columns:auto 1fr auto;gap:4px 10px;align-items:center;font:500 14px var(--f-body);color:var(--fg-2)}
#scr-rimport .ri-kv input{all:unset;width:84px;padding:4px 8px;border-radius:6px;background:var(--s-2);border:1px solid var(--stroke);color:var(--fg);font:600 14px var(--f-mono,monospace);text-align:right}
#scr-rimport .ri-kv input:focus{border-color:var(--gold-2)}#scr-rimport .ri-kv small{color:var(--fg-3)}
#scr-rimport .ri-role{border:1px solid var(--stroke);border-radius:var(--r-1);padding:10px;display:flex;flex-direction:column;gap:8px}
#scr-rimport .ri-role.on{background:var(--s-1)}#scr-rimport .ri-role h4{margin:0;font:700 15px var(--f-body);color:var(--fg)}#scr-rimport .ri-role h4 small{color:var(--fg-3);font-weight:500}
#scr-rimport .ri-steps button{min-width:0}#scr-rimport .ri-warn{color:var(--gold-2);font:500 13px var(--f-body)}
#scr-rimport .ri-drafts{display:flex;flex-direction:column;gap:6px}#scr-rimport .ri-drafts .ri-d{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:8px 10px;border:1px solid var(--stroke);border-radius:var(--r-1);font:500 14px var(--f-body);color:var(--fg-2)}
#scr-rimport .ri-drafts .ri-d b{color:var(--fg)}
@media (max-width:860px){#scr-rimport .ri-grid{display:block}#scr-rimport .ri-left{top:0;margin-bottom:var(--sp-3);background:var(--s-0,#101711)}#scr-rimport .ri-view{box-shadow:0 8px 16px rgba(0,0,0,.45)}#scr-rimport .ri-view canvas{max-height:38vh;object-fit:contain}}
#riBar{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:calc(100vw - 24px);padding:8px 10px;border-radius:12px;background:rgba(8,12,10,.86);border:1px solid var(--stroke);z-index:30;pointer-events:auto}
#riBar[hidden]{display:none}#riBar span{color:var(--fg-2);font:600 14px var(--f-body);padding:0 6px}#riBar b{color:var(--gold-2)}#riBar #riBarShot{color:var(--fg-3);font-weight:500}#riBar #riBarShot.warn{color:var(--gold-2)}
#riBar button{all:unset;cursor:pointer;padding:7px 11px;border-radius:7px;background:var(--s-2);border:1px solid var(--stroke);color:var(--fg);font:600 14px var(--f-body)}#riBar button:hover{border-color:var(--gold-2)}`;
function buildScreen(){if($('scr-rimport'))return;
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  const sec=document.createElement('section');sec.className='mscr';sec.id='scr-rimport';sec.hidden=true;
  sec.innerHTML=`<header class="mbar">Drive Trainer<span>2026 Rebuilt</span></header><h2 class="mh" id="riTitle">Import robot</h2>
    <div class="sx-tabs ri-steps" id="riSteps" role="tablist">${STEPS.map((s,i)=>`<button role="tab" data-i="${i}">${i+1} · ${s}</button>`).join('')}</div>
    <div class="ri-grid"><div class="ri-left"><div class="ri-view"><canvas id="riCv" width="640" height="480" aria-label="Robot preview: drag to turn, wheel to zoom"></canvas><div class="ri-cap" id="riCap">Drag to turn · wheel to zoom · gold arrow = front</div></div><div class="mhint" id="riStatus" role="status"></div></div>
    <div class="ri-panel" id="riPanel"></div></div>
    <footer class="mfoot2"><button class="mbig2" id="riBack">Back</button><span class="sp"></span><button class="mbig2" id="riPrev">Previous</button><button class="mbig2 go" id="riNext">Next</button></footer>
    <input type="file" id="riDirIn" webkitdirectory multiple hidden><input type="file" id="riPartIn" accept=".glb" hidden><input type="file" id="riPoseIn" accept=".glb" multiple hidden><input type="file" id="riFileIn" accept=".glb,.gltf,.json" multiple hidden>`;
  $('scr-robots').after(sec);
  $('riBack').onclick=()=>nav('back');$('riPrev').onclick=()=>go(E.step-1);$('riNext').onclick=()=>next();
  sec.querySelectorAll('#riSteps button').forEach(b=>b.onclick=()=>go(+b.dataset.i));
  $('riDirIn').onchange=e=>{const f=[...e.target.files];e.target.value='';readFiles(f);};
  $('riFileIn').onchange=e=>{const f=[...e.target.files];e.target.value='';readFiles(f);};
  $('riPoseIn').onchange=async e=>{const files=[...e.target.files];e.target.value='';for(const f of files)await addPose(f);};
  $('riPartIn').onchange=e=>{const f=e.target.files[0],m=mOf(E.fileFor);e.target.value='';if(f&&m)addPartFile(m,f);};
  orbit($('riCv'));
  // test-drive bar (like the replay bar): back to the editor, reset, load fuel
  const bar=document.createElement('div');bar.id='riBar';bar.className='hud';bar.hidden=true;bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Robot test controls');
  bar.innerHTML=`<span>Testing <b id="riBarName"></b></span><span id="riBarShot" aria-live="polite"></span><button id="riBarFuel">Load fuel</button><button id="riBarReset">Reset robot</button><button id="riBarEdit">Back to editor</button>`;
  document.body.appendChild(bar);
  $('riBarFuel').onclick=()=>{if(typeof preloadFuel==='function')preloadFuel(Math.min(RP.cap||8,40));};
  $('riBarReset').onclick=()=>{spawnPlayer();if(hasMech())resetMech();};
  $('riBarEdit').onclick=()=>endTest(true);
  // Esc while testing goes back to the editor (before the game's own Esc opens the home menu)
  window.addEventListener('keydown',e=>{if(E.testing&&!menuOpen&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();endTest(true);}},true);
  // the Robots screen gets an Import button
  const f=document.querySelector('#scr-robots .mfoot2');if(f&&!$('rImport')){const b=document.createElement('button');b.className='mbig2';b.id='rImport';b.textContent='Import robot';b.onclick=()=>nav('rimport');f.insertBefore(b,f.querySelector('.sp'));}}
function status(t,warn){const s=$('riStatus');if(!s)return;s.innerHTML=t||'';s.classList.toggle('warn',!!warn);}
function busy(on,t){if(E.busy!==on&&typeof UPD!=='undefined')UPD.saving=Math.max(0,(UPD.saving||0)+(on?1:-1));E.busy=on;
  if(on){status(`<span class="netwait"><span class="spin"></span><span id="riProgress">${h(t)}</span></span> <button class="mlink" id="riCancel" hidden>Cancel</button>`);$('riCancel').onclick=()=>{if(E.processorCancel)E.processorCancel();};}
  $('scr-rimport').setAttribute('aria-busy',String(on));$('riPanel').inert=on;$('riBack').disabled=on;$('riNext').disabled=on;$('riPrev').disabled=on;
  document.querySelectorAll('#riSteps button').forEach((b,i)=>b.disabled=on||(i>0&&!E.src&&!(E.draft&&i>=3)));}

/* ---------------- step 1: read the CAD ---------------- */
// A GLB, read as the sim reads it (Draco and meshopt included, so exports shrunk with OptimizeGLB.com load as they are).
// GPU instancing (OptimizeGLB's "Instance") is refused: this three.js draws one copy of each repeated part, so bolts and
// wheels would be missing. A file whose parts no longer sit in sub-assemblies (its "Flatten") is marked flat.
const parsed=new WeakMap();
function parseGLB(f){let p=parsed.get(f);if(!p){p=parseOne(f);parsed.set(f,p);p.catch(()=>parsed.delete(f));}return p;}
async function parseOne(f){const L=await loader(),b=await f.arrayBuffer(),g=await new Promise((ok,no)=>L.parse(b,'',ok,no)),j=g.parser&&g.parser.json||{};
  if((j.extensionsUsed||[]).includes('EXT_mesh_gpu_instancing'))throw new Error(f.name+' was compressed with Instance on (GPU instancing), which the sim cannot draw: repeated parts would be missing. Compress it again with Instance off.');
  const kid=new Set();(j.nodes||[]).forEach(n=>(n.children||[]).forEach(c=>kid.add(c)));const mn=(j.nodes||[]).map((n,i)=>n.mesh!=null?i:-1).filter(i=>i>=0);
  g.scene.userData.flat=mn.length>8&&mn.every(i=>!kid.has(i));g.scene.userData.packed=(j.extensionsUsed||[]).some(x=>/draco|meshopt/i.test(x));return g.scene;}
const OGB='<a href="https://optimizeglb.com/dashboard" target="_blank" rel="noopener">OptimizeGLB.com</a>';
async function readFiles(files){
  if(E.busy)return;const by=n=>files.find(f=>f.name.toLowerCase()===n);
  const cfgF=by('config.json'),glbs=files.filter(f=>/\.glb$/i.test(f.name));
  if(!glbs.length){status('No .glb file found. Pick an AdvantageScope folder (config.json + model.glb) or one .glb of the whole robot.',true);return;}
  busy(true,'Reading the CAD…');
  let poseF=null;
  try{let src;
    if(cfgF&&by('model.glb')){const cfg=JSON.parse(await cfgF.text()),comps=[];for(let i=0;i<(cfg.components||[]).length;i++){const f=by('model_'+i+'.glb');comps.push(f?await parseGLB(f):null);}
      src={type:'as',name:clean(cfg.name)||'Robot',cfg,base:await parseGLB(by('model.glb')),comps,files:[],bytes:files.reduce((a,f)=>a+f.size,0)};}
    else if(glbs.length>=2){   // both exports at once: the one named like a moved pose is the moved one
      // a word anywhere in the name ("Mirage really moved (1).glb"): moved / deployed / extended / out / open / up is the
      // moved pose, stowed / rest / home / start / retracted the rest pose; otherwise the second by name
      const nm=f=>f.name.replace(/\.glb$/i,''),mv=/(^|[^a-z0-9])(moved?|deploy[a-z]*|extend[a-z]*|out|open|up|pose.?2)(?=$|[^a-z0-9])/i,rs=/(^|[^a-z0-9])(stow[a-z]*|rest|home|start[a-z]*|retract[a-z]*|pose.?1)(?=$|[^a-z0-9])/i;
      const o=glbs.slice().sort((a,b)=>a.name.localeCompare(b.name)),movedF=o.find(f=>mv.test(nm(f))&&!rs.test(nm(f)))||o.find(f=>!rs.test(nm(f))&&o.some(g=>g!==f&&rs.test(nm(g))))||o[1],f=o.find(x=>rs.test(nm(x)))||o.find(x=>x!==movedF);
      src={type:'glb',name:clean(f.name.replace(/\.glb$/i,'')),base:await parseGLB(f),comps:[],files:[],bytes:f.size};poseF=o.filter(x=>x!==f);}
    else{const f=glbs.sort((a,b)=>b.size-a.size)[0];src={type:'glb',name:clean(f.name.replace(/\.glb$/i,'')),base:await parseGLB(f),comps:[],files:[],bytes:f.size};}
    Object.assign(E,{src,orient:{up:src.type==='glb'?upGuess(src.base):'y',yaw:0},over:{},mechs:[],act:null,pick:{mode:'select',last:null},key:null,draft:null,vals:null,pose:null,poseFiles:[],poseFile:null,built:null,kindUser:false,kindAuto:null});
    registry();suggest();place(true);
    /* up axis: the box-shape guess fails for a robot about as tall as it is long (9128 came in upside down). If the wheels
       are not on the floor (4 contact groups), try the other axis and keep it when it puts them there */
    if(src.type==='glb'){const wheels=()=>Object.keys((E.M&&E.M.modules)||{}).length;if(wheels()!==4){const was=E.orient.up;E.orient.up=was==='y'?'z':'y';place(true);if(wheels()!==4){E.orient.up=was;place(true);}}}
    go(1);
    const n=E.mechs.length,big=src.bytes>20e6&&!src.base.userData.packed;
    status((src.base.userData.flat?`Its parts are not in sub-assemblies (OptimizeGLB's Flatten or Join was on): parts are picked one piece at a time, and a moved export cannot be paired by assembly. For easier picking, compress it again with Flatten and Join off. `:'')+`Read <b>${h(src.name)}</b>: ${fmtTris(E.meshes.reduce((a,e)=>a+e.n,0))} triangles, ${src.bytes<1e5?Math.max(1,Math.round(src.bytes/1e3))+' kB':(src.bytes/1e6).toFixed(1)+' MB'}.`+(n?` Found ${n} mechanism${n>1?'s':''}${src.type==='as'?' (one per component)':' by name'}: check them under Mechanisms.`:'')+(big?` Large file: ${OGB} with Draco on makes it smaller and quicker to read (see the tip above).`:''),!!src.base.userData.flat);}
  catch(e){console.warn(e);status('Could not read that CAD: '+h(e.message||e),true);}
  finally{busy(false);if(E.step===0)render();}
  if(poseF&&E.src){go(2);for(const f of poseF)await addPose(f);}}
const countTris=o=>{let n=0;o.traverse(m=>{if(m.isMesh){const g=m.geometry;n+=(g.index?g.index.count:g.attributes.position.count)/3;}});return Math.round(n);};
const fmtTris=n=>n>=1e6?(n/1e6).toFixed(2)+' M':n>=1e3?Math.round(n/1e3)+' k':String(n);
const r4=v=>+(+v).toFixed(4);
// Onshape and most CAD export Z-up; three.js / AdvantageScope GLBs are Y-up: the axis with the smallest extent is up
function upGuess(root){const b=new THREE.Box3().setFromObject(root),s=b.getSize(new THREE.Vector3());return s.z<s.y*0.8?'z':'y';}

/* every mesh of the CAD (the full robot, AdvantageScope components, separately uploaded part files), with a cache of
   its triangles in the robot frame; the source scenes never get a parent, so their world matrices are their own */
const triN=o=>{const g=o.geometry;return Math.floor((g.index?g.index.count:g.attributes.position.count)/3);};
// modelling aids that are not robot: Onshape 'Origin Cube's (2910 has one in every sub-assembly, 5 cm below the wheels:
// the robot stood on them and measured 5 cm too tall) and datum geometry
function cadHelper(o){for(let n=o,k=0;n&&k<3;n=n.parent,k++)if(/(^|[^a-z])(origin[ _-]?cube|datum)([^a-z]|$)/i.test((n.name||'').replace(/_/g,' ')))return true;return false;}
function registry(){const s=E.src;E.meshes=[];E.byMesh=new Map();E.reg++;
  const add=(root,kind,extra)=>{root.updateMatrixWorld(true);root.traverse(o=>{if(!o.isMesh||!o.geometry||!o.geometry.attributes.position||cadHelper(o))return;const e=Object.assign({mesh:o,root,kind,n:triN(o)},extra);E.meshes.push(e);E.byMesh.set(o,e);});};
  add(s.base,'base');s.comps.forEach((c,i)=>c&&add(c,'comp',{comp:i}));s.files.forEach((f,i)=>add(f.root,'file',{file:i}));}
/* the robot frame: AdvantageScope config, or the chosen up axis + front, then floor at y = 0 and centred on the wheels */
function frameMatrix(){const s=E.src;let m;
  if(s.type==='as'){m=new THREE.Matrix4().fromArray(RC.cfgMatrix(s.cfg.rotations,s.cfg.position));}
  else{m=new THREE.Matrix4();if(E.orient.up==='z')m.makeRotationX(-Math.PI/2);m.premultiply(new THREE.Matrix4().makeRotationY(E.orient.yaw*Math.PI/2));}
  return m.premultiply(new THREE.Matrix4().makeTranslation(E.shift[0],E.shift[1],E.shift[2]));}
const frameKey=M=>M.elements.map(v=>v.toFixed(6)).join(',');
function trisOf(e,M,key){if(e.ck===key)return e.c;const o=e.mesh,g=o.geometry,P=g.attributes.position,W=new THREE.Matrix4().multiplyMatrices(M,o.matrixWorld),
    q=P.normalized?(P.array instanceof Int16Array?32767:P.array instanceof Uint16Array?65535:P.array instanceof Int8Array?127:255):1,v=new THREE.Vector3();
  const V=new Float32Array(P.count*3),m=W.elements;
  if(!P.isInterleavedBufferAttribute&&P.itemSize===3&&q===1){const S=P.array;for(let i=0;i<P.count*3;i+=3){const x=S[i],y=S[i+1],z=S[i+2],w=1/(m[3]*x+m[7]*y+m[11]*z+m[15]);
    V[i]=(m[0]*x+m[4]*y+m[8]*z+m[12])*w;V[i+1]=(m[1]*x+m[5]*y+m[9]*z+m[13])*w;V[i+2]=(m[2]*x+m[6]*y+m[10]*z+m[14])*w;}}
  else for(let i=0;i<P.count;i++){v.set(P.getX(i)/q,P.getY(i)/q,P.getZ(i)/q).applyMatrix4(W);V[i*3]=v.x;V[i*3+1]=v.y;V[i*3+2]=v.z;}
  const mat=Array.isArray(o.material)?o.material[0]:o.material,color=mat&&mat.color?[mat.color.r,mat.color.g,mat.color.b,mat.transparent?mat.opacity:1]:[0.5,0.5,0.5,1];
  e.c={V,ix:g.index?Uint32Array.from(g.index.array).subarray(0,e.n*3):Uint32Array.from({length:e.n*3},(_,i)=>i),color,twoSided:!!(mat&&mat.side===THREE.DoubleSide)};e.ck=key;return e.c;}
function piecesOf(e,M,key){if(e.pk===key)return e.p;const c=trisOf(e,M,key);e.p=RC.pieces(c.V,c.ix);e.p.tris=[];e.pk=key;return e.p;}
function pieceTris(P,k){if(!P.tris[k]){const L=[];for(let t=0;t<P.id.length;t++)if(P.id[t]===k)L.push(t);P.tris[k]=Uint32Array.from(L);}return P.tris[k];}
const selRoot=s=>s.k==='file'?E.src.files[s.file].root:s.node;
function meshesUnder(node){const L=[];node.traverse(o=>{const e=E.byMesh.get(o);if(e)L.push(e);});return L;}
// which mechanism owns each triangle: 0 the fixed robot, i+1 mechanism i, -1 left out (the copy of a separately
// uploaded part inside the full-robot file, or a part file no mechanism uses). The last mechanism to take a triangle has it.
function owners(){const key=E.reg+'|'+E.mechs.map(m=>m.id+':'+m.ver+':'+m.sel.length).join('|');if(E.ownerCache&&E.ownerCache.key===key)return E.ownerCache.O;
  const O=new Map();for(const e of E.meshes)O.set(e,new Int16Array(e.n).fill(e.kind==='file'?-1:0));
  for(const e of E.meshes)if(e.drop)for(const t of e.drop)O.get(e)[t]=-1;
  E.mechs.forEach((m,i)=>{for(const s of m.sel){
    if(s.k==='tris'){const a=O.get(s.e);if(a)for(const t of s.tris)if(a[t]!==-1)a[t]=i+1;continue;}
    for(const e of meshesUnder(selRoot(s))){const a=O.get(e);for(let t=0;t<a.length;t++)if(a[t]!==-1||e.kind==='file')a[t]=i+1;}}});
  E.ownerCache={key,O};return O;}
// triangle records per owner, in the robot frame: the fixed robot, and each mechanism
function groups(O,M){const key=frameKey(M);if(E.groupCache&&E.groupCache.O===O&&E.groupCache.key===key)return E.groupCache.result;const fixed=[],mech=E.mechs.map(()=>[]);
  for(const e of E.meshes){const a=O.get(e),c=trisOf(e,M,key);let one=a[0],same=true;for(let t=1;t<a.length;t++)if(a[t]!==one){same=false;break;}
    const put=(w,ix)=>{if(w<0||!ix.length)return;const r={V:c.V,ix,color:c.color,twoSided:c.twoSided,part:e.mesh.parent};if(w===0)fixed.push(r);else mech[w-1].push(r);};
    if(same){put(one,c.ix);continue;}
    const cnt=new Map();for(let t=0;t<a.length;t++)cnt.set(a[t],(cnt.get(a[t])||0)+1);const arr=new Map(),fill=new Map();for(const [w,n] of cnt){arr.set(w,new Uint32Array(n*3));fill.set(w,0);}
    for(let t=0;t<a.length;t++){const w=a[t],A=arr.get(w);let f=fill.get(w);A[f++]=c.ix[t*3];A[f++]=c.ix[t*3+1];A[f++]=c.ix[t*3+2];fill.set(w,f);}
    for(const [w,A] of arr)put(w,A);}
  const result={fixed,mech};E.groupCache={O,key,result};return result;}
// measure the fixed robot; recenter: stand a single GLB on the floor and centre it on its wheels (first box-centred:
// the wheels are sorted into quadrants about the centre). Later calls keep the frame so picked hinges stay put.
// a new shift only moves the robot: the cached triangles (and piece boxes) move with it instead of being made again from
// the CAD (centring a 1.1 M-vertex robot made them three times)
function setShift(ns){const k0=frameKey(frameMatrix()),d=ns.map((v,i)=>v-E.shift[i]);E.shift=ns;if(!d.some(x=>x))return;const k1=frameKey(frameMatrix());
  for(const e of E.meshes){if(e.ck===k0){const V=e.c.V;for(let i=0;i<V.length;i+=3){V[i]+=d[0];V[i+1]+=d[1];V[i+2]+=d[2];}e.ck=k1;}else e.ck=null;
    if(e.pk===k0&&e.ck===k1){for(const b of e.p.box)for(let q=0;q<3;q++){b[q]+=d[q];b[q+3]+=d[q];}e.pk=k1;}else e.pk=null;}}
function place(recenter){if(recenter)setShift([0,0,0]);
  const run=()=>{const M=frameMatrix(),g=groups(owners(),M);return {fixed:g.fixed,mech:g.mech,all:g.fixed.concat(g.mech.flat()),m:RC.measure(g.fixed,g.mech.flat())};};
  let r=run();if(!r.m){E.M=null;view3d();return;}
  if(recenter&&E.src.type!=='as'){const b=r.m.bumper;let lo=1e9;for(const q of r.fixed)for(let i=1;i<q.V.length;i+=3)if(q.V[i]<lo)lo=q.V[i];
    setShift([-(b.x0+b.x1)/2,-lo,-(b.z0+b.z1)/2]);r=run();
    const mc=Object.values(r.m.modules);if(mc.length===4){setShift([E.shift[0]-mc.reduce((a,q)=>a+q.x,0)/4,E.shift[1],E.shift[2]-mc.reduce((a,q)=>a+q.z,0)/4]);r=run();}
    for(const m of E.mechs)if(!m.pivotSet)m.pivot=defaultPivot(m);}
  E.M=r.m;E.lastFrame=frameMatrix().clone();
  const shooters=E.mechs.map((m,i)=>m.type==='turret'?r.mech[i]:null).filter(Boolean),hm=hopperMech(),hi=E.mechs.indexOf(hm);
  const clearKeys=new Set((E.vals&&E.vals.clear)||cadColors().filter(([,n,auto])=>auto&&n>0).map(([k])=>k));
  E.hopperRegion=RC.hopperRegion(r.all,r.m,{shooters,hopper:shooters.length&&hi>=0?r.mech[hi]:[],isClear:rec=>!!rec.color&&clearKeys.has(colorKey(rec.color))});E.topCover=E.hopperRegion?E.hopperRegion.cover:0;
  /* a hopper covered over the top mostly by clear plastic has a 'hopper flopper' (9128): a thin Lexan sheet resting on the
     fuel. It acts like a net (a trench bar pushes it down over a part-full hopper; a full one does not fit under), so it is
     not a closed roof, and the robot's own height for the trench is that of its solid parts */
  E.flopper=!!E.hopperRegion&&E.topCover>0.8&&E.hopperRegion.solidCover<0.5;E.flopTop=null;
  /* or by position (owner, 9128): what stands above the trench opening over the hopper folds down under the bar (9128's
     cage, its 'front_hopper_flopper' and 'Rear_Net_Holder'); the robot is only as tall as the rest of it */
  {const H=E.hopperRegion,T=0.565;if(H){let solid=0,flop=0;for(const q of r.all){const V=q.V;for(const i of q.ix){const x=V[i*3],y=V[i*3+1],yl=-V[i*3+2];
      if(y>T&&x>=H.x0-0.06&&x<=H.x1+0.06&&yl>=H.y0-0.06&&yl<=H.y1+0.06){if(y>flop)flop=y;}else if(y>solid)solid=y;}}
    E.flopSolid=flop>T?solid:null;   // the robot's height without what folds (also for a flopper the owner picks)
    if(flop>T&&solid<=T+0.005){E.flopper=true;E.flopTop=solid;}}}
  const hd=primaryHood(),hood=hd&&r.mech[E.mechs.indexOf(hd)];E.shooterEstimate=hood&&RC.shooterExit(r.all,hood,kind()==='dumper'?-1:1);
  {const gk=frameKey(frameMatrix())+'|'+E.reg+'|'+kind();if(E.shooterGapKey!==gk){E.shooterGapKey=gk;/* a turret's shooter is on the turret: search only its own parts and the hoods riding on it (over the whole robot, 1706's
      intake rollers at the front were taken for the shooter: 0.42 m out, 0.27 m up) */
    const tu=kind()==='turret'?E.mechs.find(m=>m.type==='turret'):null,ti=tu?E.mechs.indexOf(tu):-1,
      recs=ti>=0?r.mech[ti].concat(...E.mechs.map((m,i)=>m.parent===tu.id?r.mech[i]:[])):r.all;
    const pr=partRecords(recs),g=!pr.length?null:tu?turretGap(pr,tu.pivot):RC.shooterGap(pr,{direction:kind()==='dumper'?-1:1});E.shooterGap=g&&g.method?g:null;}}
  syncAutoValues();view3d();}
// Actual triangle coverage keeps roof openings open; triangle bounding boxes filled them accidentally.
function topCover(fixed,M){const r=RC.hopperRegion(fixed,M);return r?r.cover:0;}

/* ---------------- mechanisms ---------------- */
// a hood's travel defaults to the built-in robot's hood range (9995: 26 deg, 5829: 22.8 deg)
const travel0=type=>{if(type==='hood'){const sh=ROBOTS[BASE[kind()]].shot;return +(sh.hoodMax-sh.hoodMin).toFixed(1);}const t=MT[type];return t.travel!=null?t.travel:0;};
function addMech(type,sel,opts){const t=MT[type],m=Object.assign({id:'m'+(++E.nid),type,sel:sel||[],pivot:null,pivotSet:false,flip:false,travel:travel0(type),drive:t.drive||'static',parent:null,tryV:0,auto:false,sug:false,ver:0},opts||{});
  E.mechs.push(m);E.act=m.id;m.pivot=defaultPivot(m);return m;}
function setType(m,type){const t=MT[type];m.type=type;m.travel=travel0(type);m.drive=t.drive||'static';m.sug=false;m.auto=false;if(type!=='hood')m.parent=null;if(!m.pivotSet)m.pivot=defaultPivot(m);}
function mechName(m){const same=E.mechs.filter(x=>x.type===m.type);return MT[m.type].l+(same.length>1?' '+(same.indexOf(m)+1):'');}
const act=()=>E.mechs.find(m=>m.id===E.act)||null;
function selCount(m){let n=0;for(const s of m.sel)n+=s.k==='tris'?s.tris.length:meshesUnder(selRoot(s)).reduce((a,e)=>a+e.n-(e.drop?e.drop.length:0),0);return n;}
function selBox(m){const M=frameMatrix(),key=frameKey(M),b=new THREE.Box3(),v=new THREE.Vector3();let any=false;
  for(const s of m.sel){if(s.k==='tris'){const c=trisOf(s.e,M,key);for(const t of s.tris)for(let j=0;j<3;j++){const k=c.ix[t*3+j]*3;b.expandByPoint(v.set(c.V[k],c.V[k+1],c.V[k+2]));any=true;}}
    else for(const e of meshesUnder(selRoot(s))){const c=trisOf(e,M,key);for(let i=0;i<c.V.length;i+=3)b.expandByPoint(v.set(c.V[i],c.V[i+1],c.V[i+2]));any=true;}}
  return any?b:null;}
// AdvantageScope gives each component's pivot; otherwise the part's box: a turret at its centre, hinged parts on their
// lowest edge toward the robot centre, sliding parts where they are
function defaultPivot(m){const s0=m.sel[0];if(E.src&&E.src.type==='as'&&s0&&s0.k==='node'&&s0.comp!=null)return RC.asPivot(E.src.cfg,E.src.cfg.components[s0.comp]).map(r4);
  const b=selBox(m);if(!b)return [0,0.3,0];const c=b.getCenter(new THREE.Vector3());
  if(m.type==='turret')return [c.x,b.min.y,c.z].map(r4);
  if(MT[m.type].move==='rot'){const x=Math.abs(b.min.x)<Math.abs(b.max.x)?b.min.x:b.max.x;return [x,b.min.y,c.z].map(r4);}
  return [c.x,c.y,c.z].map(r4);}
// an AdvantageScope folder: one mechanism per component, in the order the robot type uses
function autoAS(){E.mechs=E.mechs.filter(m=>!m.auto);const order=AS_ORDER[E.kindSet];
  E.src.comps.forEach((c,i)=>{if(c)addMech(order[i]||'linear',[{k:'node',node:c,comp:i}],{auto:true});});E.act=E.mechs.length?E.mechs[0].id:null;}
// a GLB: the highest named sub-assemblies whose names say what they are; inside a turret only its hood counts
const realName=(n,root)=>n&&n!==root&&n.name&&!/^(mesh|merged|scene|node|object|group|primitive)\d*([\s_](mesh|primitive)?[\s_\d]*)?$/i.test(n.name)&&!/^occurrence[\s_]of/i.test(n.name);
function suggest(){E.mechs=[];E.act=null;const s=E.src;if(s.type==='as'){autoAS();return;}
  (function walk(o,inside){for(const ch of o.children){const nm=(ch.name||'').replace(/_/g,' ');let t=null;
      if(realName(ch,s.base))for(const k of ['hood',...MT_ORDER.filter(k=>k!=='hood')]){const re=MT[k].re;if(re&&re.test(nm)){t=k;break;}}
      if(t&&countTris(ch)>=200){if(inside&&t!=='hood'){walk(ch,inside);continue;}
        const m=addMech(t,[{k:'node',node:ch}],{sug:true});if(inside)m.parent=inside.id;if(t==='turret')walk(ch,m);continue;}
      walk(ch,inside);}})(s.base,null);
  E.act=E.mechs.length?E.mechs[0].id:null;}
// a separately exported part (from the full robot assembly with everything else hidden, so it keeps its place): it
// belongs to the mechanism, and its copy inside the full-robot file is left out
async function addPartFile(m,file){if(E.busy)return;busy(true,'Reading '+file.name+'…');
  try{const root=await parseGLB(file),i=E.src.files.length;E.src.files.push({root,name:clean(file.name,60)});registry();m.sel.push({k:'file',file:i});m.ver++;
    const n=dedupe(i),ok=lined(i);if(!m.pivotSet)m.pivot=defaultPivot(m);place(false);
    status(ok?`Added <b>${h(file.name)}</b> to ${h(mechName(m))}`+(n?`; its copy in the full robot (${n} pieces) is left out.`:'.'):
      `<b>${h(file.name)}</b> does not line up with the robot. Export it from the full robot assembly with everything else hidden (not from its own sub-assembly), so it keeps its place.`,!ok);}
  catch(e){console.warn(e);status('Could not read that part: '+h(e.message||e),true);}finally{busy(false);render();}}
/* moving parts from a second export with the mechanisms moved (RobotCAD.diffPoses): each group of parts that moved the
   same way becomes a mechanism, with its type from how it moved, its hinge or slide direction and its travel */
const fileMeshes=root=>{root.updateMatrixWorld(true);const L=[];root.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.attributes.position&&!cadHelper(o))L.push({mesh:o,root,n:triN(o)});});return L;};
// what a group is, from how it moved and where it is (robot frame: x forward, y up, z right)
function guessType(g,taken){const mo=g.motion,b=g.box,cy=(b[1]+b[4])/2,lowFront=b[3]>0.1&&b[1]<0.25;
  if(mo.move==='rot'){const ax=mo.axis.map(Math.abs);if(ax[1]>0.85)return 'turret';
    if(ax[2]>0.85){if(g.parent>=0)return 'hood';if(lowFront&&Math.abs(mo.angle)>40&&!taken.slap&&!taken.slide)return 'slap';if(cy>0.3&&Math.abs(mo.angle)<50&&!taken.hood)return 'hood';return 'arm';}
    return 'rotary';}
  const d=mo.dir.map(Math.abs);if(d[0]>0.85)return lowFront&&!taken.slap&&!taken.slide?'slide':!taken.hopper?'hopper':'linear';if(d[1]>0.85)return 'elevator';return 'linear';}
async function addPose(file,again){if(E.busy||!E.src)return;busy(true,'Comparing '+file.name+' with the robot…');let turn=0;
  try{const t0=performance.now(),root=await parseGLB(file),M=frameMatrix(),key=frameKey(M),base=E.meshes.filter(e=>e.kind==='base'),other=fileMeshes(root);
    const A=base.map(e=>{const c=trisOf(e,M,key);return {V:c.V,ix:c.ix};});
    // the same parts in the same order (two exports of one assembly, at any detail level): each part's motion comes from
    // its placement in the two files. Otherwise (or when the moved file has its points moved instead of its parts):
    // point for point, or by shape
    let r=null,B=null;
    const pathKey=(e)=>{const L=[];for(let n=e.mesh;n&&n!==e.root;n=n.parent)L.push(n.name||'');return L.join('/');};
    const keyed=L=>{const seen=new Map();return L.map(e=>{const k=pathKey(e),n=seen.get(k)||0;seen.set(k,n+1);return k+'#'+n;});};
    const kA=keyed(base),kB=keyed(other),at=new Map(kB.map((k,i)=>[k,i])),paired=kA.filter(k=>at.has(k)).length;
    if(paired>=0.9*base.length){
      const W=o=>new THREE.Matrix4().multiplyMatrices(M,o.mesh.matrixWorld).elements;
      r=await processCAD('motions',[{name:'A',records:A}],{motions:base.map((e,i)=>{const j=at.get(kA[i]);return j==null?null:RC.motionOf(W(e),W(other[j]));})});if(!r.groups.length)r=null;}
    if(!r){B=other.map(e=>{const c=trisOf(e,M,key+'|pose');return {V:c.V,ix:c.ix};});r=await processCAD('poses',[{name:'A',records:A},{name:'B',records:B}]);}
    E.poseB=B;
    if(r.error){E.pose={say:'Could not compare: '+r.error};status(h(E.pose.say),true);return;}
    if(!r.groups.length){E.pose={say:'Nothing moved between the two files.'};status(h(E.pose.say),true);return;}
    // the front: the side the moving parts reach furthest out past the bumpers in the moved pose (the intake side)
    if(!E.orient.userYaw&&!again&&!(E.poseFiles||[]).length&&E.M){const bm=E.M.bumper,ext=[0,0,0,0];   // +x, +z, -x, -z
      for(const g of r.groups){if(g.parent>=0)continue;const b=g.box;for(const x of [b[0],b[3]])for(const y of [b[1],b[4]])for(const z of [b[2],b[5]]){const m2=moveP(g.T,[x,y,z]);ext[0]=Math.max(ext[0],m2[0]-bm.x1);ext[1]=Math.max(ext[1],m2[2]-bm.z1);ext[2]=Math.max(ext[2],bm.x0-m2[0]);ext[3]=Math.max(ext[3],bm.z0-m2[2]);}}
      const best=ext.indexOf(Math.max(...ext));if(ext[best]>0.05&&best!==0)turn=best;}
    if(turn){E.orient.yaw=(E.orient.yaw+turn)%4;place(true);busy(false);render();return await addPose(file,true);}
    E.mechs=E.mechs.filter(m=>m.pose||m.edited||m.ver>0||m.pivotSet||!m.sug&&!m.auto);const kept=E.mechs.length,active=E.act,made=[],added=[],taken=Object.fromEntries(E.mechs.map(m=>[m.type,1])),warn=[];
    const O=owners(),masks=base.map(e=>new Int16Array(O.get(e))),counts=E.mechs.map(()=>0);for(const a of masks)for(const owner of a)if(owner>0)counts[owner-1]++;
    function assign(parts,index){for(const p of parts)for(const t of p.tris){const old=masks[p.mesh][t];if(old>0)counts[old-1]--;masks[p.mesh][t]=index+1;counts[index]=(counts[index]||0)+1;}}
    // parents first, so a hood can point at its turret
    const rank=g=>g.parent>=0?3:g.motion.move!=='rot'?2:Math.abs(g.motion.axis[1])>0.85?0:1,order=r.groups.map((g,i)=>i).sort((a,b)=>rank(r.groups[a])-rank(r.groups[b]));
    for(const gi of order){await yieldUI();const g=r.groups[gi],plan=RC.poseAddition(g,E.mechs.map((m,i)=>({count:counts[i],motion:m.poseMotion})),masks);
      const sel=[];for(const p of plan.parts){const e=base[p.mesh];let s=sel.find(x=>x.e===e);if(!s)sel.push(s={k:'tris',e,tris:[]});for(const t of p.tris)s.tris.push(t);}sel.forEach(x=>x.tris=Uint32Array.from(x.tris));
      if(plan.reuse!=null){const m=E.mechs[plan.reuse];if(sel.length){m.sel.push(...sel);m.ver++;assign(plan.parts,plan.reuse);}made[gi]=m;continue;}if(!sel.length)continue;
      let parent=plan.parent!=null?E.mechs[plan.parent]:g.parent>=0?made[g.parent]:null;const type=guessType(parent?{...g,parent:0}:g,taken),t=MT[type];let mo=g.motion;taken[type]=1;
      // only a hood rides on a turret (as the Mechanisms step shows it, and as changing a part's type keeps it): anything
      // else found on the turret keeps its own motion in the robot frame, so it does not swing around with the turret
      if(parent&&type!=='hood'){parent=null;if(g.own)mo=g.own.motion;}
      const m=addMech(type,sel,{pose:true,poseMotion:mo});let amount;
      if(mo.move==='rot'){const k='xyz'.indexOf(t.axis);amount=mo.angle;if(Math.abs(mo.axis[k])<0.85)warn.push(mechName(m)+' turns about a tilted axis: only its '+t.axis+' part is used');
        m.pivot=(type==='turret'?[mo.pivot[0],g.box[1],mo.pivot[2]]:mo.pivot).map(r4);}
      else{const k='xyz'.indexOf(t.axis);amount=mo.dir[k]*mo.dist;if(Math.abs(mo.dir[k])<0.85)warn.push(mechName(m)+' slides along a different axis than the sim moves it');
        m.pivot=[(g.box[0]+g.box[3])/2,(g.box[1]+g.box[4])/2,(g.box[2]+g.box[5])/2].map(r4);}
      m.pivotSet=true;
      if(type!=='turret'){m.travel=+(Math.abs(amount)).toFixed(t.move==='rot'?1:3);m.flip=Math.sign(amount||1)!==(t.sign||1);}
      if(parent)m.parent=parent.id;
      made[gi]=m;added.push(m);assign(plan.parts,E.mechs.length-1);m.ver++;}
    E.act=E.mechs.some(m=>m.id===active)?active:E.mechs[0]?.id||null;autoKind();place(false);
    const n=added.length,ms=Math.round(performance.now()-t0);E.poseFile=file;const files=E.poseFiles||(E.poseFiles=[]);if(!files.some(f=>f.name===file.name&&f.size===file.size&&f.lastModified===file.lastModified))files.push(file);
    E.pose={say:`Added ${n} mechanism${n===1?'':'s'}${n?': '+added.map(m=>mechName(m)).join(', '):''}. Kept ${kept} existing. ${E.mechs.length} total from ${files.length} comparison${files.length===1?'':'s'}.`};
    status(E.pose.say+` Check each one with its slider (${ms} ms).`+(warn.length?' '+h(warn.join('; '))+'.':'')+(r.byParts?' Read from each part\'s placement in the two files.':r.byShape?' The two files were not exported point for point alike, so parts were matched by shape.':'')+(r.notes&&r.notes.length&&r.byParts?' '+h(r.notes.join('; '))+'.':'')+(r.bent?` ${fmtTris(r.bent)} triangles had no match in the moved file and stay with the robot.`:''),!!warn.length);}
  catch(e){if(e.name!=='AbortError')console.warn(e);status(e.name==='AbortError'?h(e.message):'Could not read that file: '+h(e.message||e),e.name!=='AbortError');}finally{busy(false);render();}
}
/* the robot type from the moved exports: a part that turned about the vertical axis is a turret (kind() follows it);
   none, and no part named for one, is a chassis-aimed shooter. Until the user picks a type themselves */
function turretNamed(){for(const e of E.meshes||[]){if(e.kind==='file')continue;for(let n=e.mesh;n&&n!==e.root;n=n.parent)if(/turret/i.test(n.name||''))return true;}return false;}
function autoKind(){if(E.kindUser)return;const t=E.mechs.some(m=>m.type==='turret'),named=false,k=t?'turret':'dumper';   // not by name: 2910 (chassis-aimed) has a part called turret
  E.kindAuto=t?'a part turned about the vertical axis in the moved export':named?'the CAD has a part named turret (turn it in a moved export to find it)':'nothing turned about the vertical axis in the moved export';
  if(E.kindSet!==k){E.kindSet=k;E.vals=null;}}
// a point moved by a detected motion ({q, t})
function moveP(T,p){const [w,x,y,z]=T.q,tx=2*(y*p[2]-z*p[1]),ty=2*(z*p[0]-x*p[2]),tz=2*(x*p[1]-y*p[0]);return [p[0]+w*tx+(y*tz-z*ty)+T.t[0],p[1]+w*ty+(z*tx-x*tz)+T.t[1],p[2]+w*tz+(x*ty-y*tx)+T.t[2]];}
function dedupe(i){const M=frameMatrix(),key=frameKey(M),fb=[];let n=0;
  for(const e of E.meshes)if(e.kind==='file'&&e.file===i){const c=trisOf(e,M,key);fb.push(...RC.pieces(c.V,c.ix).box);}
  for(const e of E.meshes){if(e.kind==='file')continue;const P=piecesOf(e,M,key),hit=new Uint8Array(P.count);let any=false;
    P.box.forEach((b,k)=>{if(fb.some(f=>RC.sameBox(b,f))){hit[k]=1;any=true;n++;}});
    if(any){const d=new Set(e.drop||[]);for(let t=0;t<e.n;t++)if(hit[P.id[t]])d.add(t);e.drop=[...d];}}
  E.ownerCache=null;return n;}
function lined(i){const M=frameMatrix(),key=frameKey(M),b=new THREE.Box3(),v=new THREE.Vector3();for(const e of E.meshes)if(e.kind==='file'&&e.file===i){const c=trisOf(e,M,key);for(let k=0;k<c.V.length;k+=3)b.expandByPoint(v.set(c.V[k],c.V[k+1],c.V[k+2]));}
  const R=E.M;if(!R||b.isEmpty())return false;const c=b.getCenter(v);return c.x>R.bumper.x0-0.2&&c.x<R.bumper.x1+0.2&&c.z>R.bumper.z0-0.2&&c.z<R.bumper.z1+0.2&&c.y>-0.05&&c.y<(R.heightCAD||1)+0.3;}

/* ---------------- values (defaults from the CAD and the built-in robot of the same type) ---------------- */
// a CAD colour as a key, and the colours the CAD uses (most triangles first)
const colorKey=c=>c.slice(0,3).map(v=>(+v).toFixed(2)).join(',');
function cadColors(){if(!E.meshes||!E.src)return [];if(E.colors&&E.colors.reg===E.reg&&E.vals)return E.colors.data;
  const n=new Map();for(const e of E.meshes){if(e.kind==='file')continue;const mat=Array.isArray(e.mesh.material)?e.mesh.material[0]:e.mesh.material,c=mat&&mat.color?[mat.color.r,mat.color.g,mat.color.b]:[.6,.6,.6],k=colorKey(c);n.set(k,(n.get(k)||0)+e.n);}
  const auto=new Set();for(const e of E.meshes){if(e.kind==='file')continue;const mats=Array.isArray(e.mesh.material)?e.mesh.material:[e.mesh.material];for(const m of mats){if(!m||!m.color)continue;
    const k=colorKey([m.color.r,m.color.g,m.color.b,m.transparent?m.opacity:1]);if((m.transparent&&m.opacity<0.98)||/polycarbonate|lexan|transparent|clear/i.test(m.name||''))auto.add(k);}}
  const data=[...n].sort((a,b)=>b[1]-a[1]).map(([k,count])=>[k,count,auto.has(k)]);E.colors={reg:E.reg,data};return data;}
function primaryHood(){const tur=E.mechs.map((m,i)=>m.type==='turret'?i:-1).filter(i=>i>=0);return E.mechs.find(m=>m.type==='hood'&&(!tur.length||hoodTurret(m,tur)===tur[0]))||E.mechs.find(m=>m.type==='hood');}
function hopperMech(){return E.mechs.find(m=>m.type==='hopper')||E.mechs.find(m=>m.type==='slide');}
// a sliding hopper: from the mechanisms, or (a reopened robot, whose CAD is not kept) from its saved profile
function slidingHopper(){if(hopperMech())return true;const P=E.draft&&!E.src&&E.draft.profile;return !!(P&&P.hop&&P.hop.ext);}
function netTravel(){const m=hopperMech();return m?Math.max(0,m.travel):!E.src?(E.draft?.profile.netZone?.slide||E.draft?.profile.hop?.ext?.len||0):0;}
function autoNet(v){const C=E.src&&E.hopperRegion,O=C&&(C.opening||C),length=O?Math.max(.1,Math.min(v.hopLength,O.x1-O.x0)):v.hopLength,width=O?Math.max(.1,Math.min(v.hopWidth,O.y1-O.y0)):v.hopWidth;
  return {netLength:clamp(length+netTravel(),.1,1.4),netWidth:clamp(width,.1,1.4),netHeight:clamp(C?C.netHeight:v.netHeight||.24,.05,.6)};}
function syncAutoValues(){const v=E.vals,C=E.src&&E.hopperRegion;if(!v)return;
  if(v.hopAuto&&C)Object.assign(v,{hopLength:r4(C.x1-C.x0),hopWidth:r4(C.y1-C.y0),hopCX:r4((C.x0+C.x1)/2),hopCY:r4((C.y0+C.y1)/2),hopFloor:r4(C.floor),hopTop:r4(C.top)});
  if(v.netAuto)Object.assign(v,autoNet(v));}
function netLimits(){if(E.vals&&Number.isFinite(E.vals.hopLength)){const C=E.src&&E.hopperRegion,O=C&&C.opening,m=hopperMech();
    return {length:clamp(Math.min(E.vals.hopLength,O?O.x1-O.x0:E.vals.hopLength)+netTravel(),0.1,1.4),width:clamp(Math.min(E.vals.hopWidth,O?O.y1-O.y0:E.vals.hopWidth),0.1,1.4)};}
  const T=ROBOTS[BASE[kind()]],H=T.hop||{},N=T.netZone||{},m=hopperMech(),ext=m?m.travel:(H.ext&&H.ext.len)||0,
    x0=N.x0!=null?N.x0:H.x0,x1=N.x1!=null?N.x1+ext:H.x1+ext,y0=N.y0!=null?N.y0:H.y0,y1=N.y1!=null?N.y1:H.y1;
  return {length:clamp(x1-x0,0.1,1.4),width:clamp(y1-y0,0.1,1.4)};}
function refreshNetControls(){const limits=netLimits();for(const [k,max] of [['netLength',limits.length],['netWidth',limits.width],['netHeight',.6]]){const i=document.querySelector('#riPanel [data-v="'+k+'"]');if(!i)continue;i.max=max;i.value=E.vals[k];i.style.setProperty('--p',clamp((+i.value-i.min)/(i.max-i.min)*100,0,100)+'%');const o=$('riO-'+k);if(o)o.textContent=fmtNum(E.vals[k],+i.step)+' m';}}
function clampNetValues(v){const L=netLimits();v.netLength=clamp(+v.netLength||L.length,0.1,L.length);v.netWidth=clamp(+v.netWidth||L.width,0.1,L.width);}
function shooterExit(T){const M=E.src&&frameMatrix(),key=M&&frameKey(M),box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  if(M)for(const e of E.meshes){let names='';for(let n=e.mesh;n;n=n.parent)names+=' '+n.name;if(!/muzzle|(?:shooter|fuel|ball)[ _.\-]*(?:exit|outlet)/i.test(names))continue;
    const V=trisOf(e,M,key).V;for(let i=0;i<V.length;i+=3)for(let k=0;k<3;k++){box[k]=Math.min(box[k],V[i+k]);box[k+3]=Math.max(box[k+3],V[i+k]);}}
  if(Number.isFinite(box[0]))return {x:(box[0]+box[3])/2,z:(box[1]+box[4])/2,method:'named CAD outlet',...(E.shooterGap?{width:E.shooterGap.width,y:E.shooterGap.y}:{})};
  if(E.shooterGap)return E.shooterGap;
  if(E.shooterEstimate)return E.shooterEstimate;
  const hood=primaryHood(),turret=E.mechs.find(m=>m.type==='turret'),sh=T.shot||{};
  return kind()==='dumper'&&hood?{x:hood.pivot[0]-0.0755,z:hood.pivot[1]+0.0622}:turret&&T.turret?{x:sh.x||0,z:turret.pivot[1]+sh.z-T.turret.z}:{x:sh.x||0,z:sh.z||0.52};}
// the hub-range settings are measured from the hub's side to the bumpers; the shooter tables use robot centre to hub
// centre, so this is added (hub half-width 0.597 m + the robot's half-length). From the centre, small values put the
// shooter exit inside the hub and the import failed
// A turret's shooter, from its own parts. The roller fit needs axles across the robot, and a stowed turret can face
// sideways (1706): it is also tried turned a quarter turn about the turret axis. The result is in the turret's frame:
// offset = from the turret axis to the fuel at release along the shot, z = its height.
function turretGap(recs,pivot){let last=null;
  for(const q of [0,1]){const R=q?recs.map(r=>{const V=new Float32Array(r.V.length);for(let i=0;i<V.length;i+=3){V[i]=r.V[i+2];V[i+1]=r.V[i+1];V[i+2]=-r.V[i];}return {...r,V};}):recs;
    for(const dir of [1,-1]){const g=RC.shooterGap(R,{direction:dir});last=g;if(!g||!g.method)continue;const px=q?pivot[2]:pivot[0];
      return {...g,offset:(g.x-px)*(Math.abs(g.dirX)>0.2?Math.sign(g.dirX):1),turned:!!q,method:'turret roller gap'};}}
  return last;}
/* the CAD's parts as single records: some exports split every part into one mesh per face (9128: 72 000 meshes, most of
   them two triangles), and a roller's circle cannot be fitted to one face of it, so the shooter's rollers went unseen.
   Meshes under the same part node are joined (only the vertices their triangles use) */
function partRecords(recs){const by=new Map();for(const r of recs){const k=r.part||r;let L=by.get(k);if(!L)by.set(k,L=[]);L.push(r);}
  const out=[];for(const L of by.values()){if(L.length===1){out.push(L[0]);continue;}let n=0;for(const r of L)n+=r.ix.length;
    const V=new Float32Array(n*3),ix=new Uint32Array(n);let k=0;for(const r of L)for(const i of r.ix){V[k*3]=r.V[i*3];V[k*3+1]=r.V[i*3+1];V[k*3+2]=r.V[i*3+2];ix[k]=k;k++;}
    out.push({V,ix,color:L[0].color});}
  return out;}
// a turret's muzzle offset: from the turret axis to the fuel at release, along the shot (negative: behind the axis)
function turretOffset(exit,turret){if(Number.isFinite(exit.offset))return exit.offset;
  // no rollers found on the turret: the fuel is fed up through the turret and leaves over its axis (1706: owner-measured
  // -0.020 m; the hood's front edge gave 0.143)
  if(exit.method==='hood opening estimate')return 0;const d=exit.x-turret.pivot[0],s=Number.isFinite(exit.dirX)&&Math.abs(exit.dirX)>0.2?Math.sign(exit.dirX):1;return d*s;}
const HUB_HALF=0.597;function hubGap(){return HUB_HALF+((E.M&&E.M.hx)||(E.draft&&E.draft.profile&&E.draft.profile.hx)||0.43);}
// the robot has parts that move with the intake (a kicker bar, a hopper wall: 'Other' mechanisms): the CAD being edited, or a reopened draft's profile
function intakeParts(){if(E.src)return E.mechs.some(m=>!MT[m.type].game&&m.drive==='intake');const P=E.draft&&E.draft.profile;return !!(P&&(P.mechs||[]).some(m=>m.drive==='intake'));}
function defaults(){const T=E.draft&&!E.src?E.draft.profile:ROBOTS[BASE[kind()]],M=E.M||{},sh=T.shot||{},L=2*(M.hx||0.42),W=2*(M.hy||0.42),mass=E.vals&&E.vals.mass||T.mass,C=E.src&&E.hopperRegion,A=T.agitation||{};
  const H=T.hop||{},N=T.netZone||{},x0=N.x0!=null?N.x0:H.x0,x1=N.x1!=null?N.x1+(N.slide||0):H.x1,
    y0=N.y0!=null?N.y0:H.y0,y1=N.y1!=null?N.y1:H.y1,closed=E.src?(E.topCover||0)>0.8&&!E.flopper:!!T.noNet&&!T.openTop,topMode=closed?'closed':E.src?(E.flopper?'flopper':'open'):(T.flopper?'flopper':T.openTop?'open':'net'),
    exit=shooterExit(T),primary=E.mechs.find(m=>m.type==='turret'),shotX=(E.draft&&!E.src?E.draft.kind:kind())==='turret'?(exit.method&&primary?turretOffset(exit,primary):T.turret?.muzzle||.1):exit.x,shotZ=exit.z,
    clear=cadColors().filter(([,n,auto])=>auto&&n>0).map(([k])=>k);
  const length=C?C.x1-C.x0:H.x1-H.x0,width=C?C.y1-C.y0:H.y1-H.y0,floor=C?C.floor:H.floor,top=C?C.top:H.top,O=C&&C.opening;
  return {drive:driveSpec(T.drive),kickOut:!!T.intakeLatch,top:topMode,hopAuto:!!E.src,netAuto:!!E.src,exitMethod:exit.method||'hinge estimate',name:E.src?E.src.name:T.name||'Robot',team:T.team||'',mass,moi:+(mass*(L*L+W*W)/12).toFixed(2),cgH:+(M.cgH||T.cgH||0.2).toFixed(3),finish:true,
    intakeRate:T.intake?T.intake.rate:40,cap:T.cap||48,
    belt:T.hop?T.hop.belt:1.8,fireRate:E.src&&kind()==='dumper'&&exit.width?Math.round(lanesFor(exit.width,0).length*8.5):sh.rate||12,fwAccel:sh.fwAccel||8000,idle:sh.idle||1500,hoodRate:sh.hoodRate&&sh.hoodRate!==60?sh.hoodRate:120,
    hubMin:r4(Math.max(0,(sh.hubMin||1)-hubGap())),hubMax:r4(Math.max(1,(sh.hubMax||8)-hubGap())),turretRate:T.turret?Math.round(T.turret.slew/DEG):570,closed,clear,
    hopLength:r4(length),hopWidth:r4(width),hopCX:r4(C?(C.x0+C.x1)/2:(H.x0+H.x1)/2),hopCY:r4(C?(C.y0+C.y1)/2:(H.y0+H.y1)/2),hopFloor:r4(floor),hopTop:r4(top),
    agitate:A.enabled!==false,agitDelay:A.delay??(kind()==='turret'?0:1.5),agitSpeed:A.speed??1,agitStroke:Math.round((A.stroke??(kind()==='turret'?(1-((T.push&&T.push.agitIn)||0.2)/((T.push&&T.push.ext)||0.305)):1))*100),agitPause:A.pause??0.05,agitRepeat:kind()==='turret'?!A.once:!!A.repeat,agitHopper:!!A.hopper,flopNet:!!T.flopperNet,
    netLength:Math.max(0.1,C?((O?O.x1-O.x0:length)+(netTravel())):(x1||0)-(x0||0)),netWidth:Math.max(0.1,O?O.y1-O.y0:C?width:(y1||0)-(y0||0)),netHeight:C?(E.flopper?0.05:C.netHeight):T.netHeight||0.24,shotX:r4(shotX),shotZ:r4(shotZ),shotWidth:r4(exit.width||laneWidth(T.dump&&T.dump.lanes)),shotY:r4(exit.y||0)};}
// fuel side by side across a shooter of width w (one per 15 cm fuel diameter, 2 cm of squeeze allowed), and their centres
function laneWidth(L){if(!L||!L.length)return 0.3;const sp=L.length>1?(L[L.length-1]-L[0])/(L.length-1):0.15;return L[L.length-1]-L[0]+sp;}
function lanesFor(w,cy){const n=Math.max(1,Math.floor((w+0.02)/0.15)),sp=w/n;return Array.from({length:n},(_,i)=>r4((cy||0)+(i+0.5-n/2)*sp));}
const VALS=[
  ['Robot',[['mass','Mass','kg',20,80,0.5,'With battery and bumpers']]],
  ['Intake',[['intakeRate','Intake rate','fuel/s',5,60,1]]],
  ['Hopper',[['cap','Capacity','fuel',8,120,1],['hopLength','Interior length','m',0.16,1.4,0.005,'Estimated from the CAD; check the usable space'],['hopWidth','Interior width','m',0.16,1.4,0.005],['hopFloor','Interior floor','m',0.05,()=>Math.max(0.05,(E.vals.hopTop||0.5)-0.16),0.005],['hopTop','Roof / rim height','m',0.22,()=>Math.max(0.22,(E.M&&E.M.heightCAD)||(E.draft&&E.draft.profile.height)||1.2),0.005],['hopCX','Interior centre X','m',-0.4,0.4,0.005],['hopCY','Interior centre Y','m',-0.4,0.4,0.005],['netLength','Net length','m',0.1,()=>netLimits().length,0.01,'Across the hopper opening',k=>E.vals.top==='net'||E.vals.top==='flopper'],['netWidth','Net width','m',0.1,()=>netLimits().width,0.01,'Across the hopper opening',k=>E.vals.top==='net'||E.vals.top==='flopper'],['netHeight','Net height','m',0.05,0.6,0.01,'Maximum net bulge above the rim',k=>E.vals.top==='net'||E.vals.top==='flopper']]],
  ['Agitation',[['agitDelay','Delay after shooting starts','s',0,5,0.05,'',()=>E.vals.agitate],['agitSpeed','Movement speed','×',0.25,3,0.05,'',()=>E.vals.agitate],['agitStroke','Retraction stroke','%',0,100,1,'',()=>E.vals.agitate],['agitPause','Pause between strokes','s',0,1,0.01,'',()=>E.vals.agitate]]],
  ['Shooter',[['fireRate','Fire rate','fuel/s',1,60,0.5,'Chassis-aimed imports start at 8.5 fuel/s per lane measured across the shooter (2910: 4 lanes, 34; its binder: 30-34 sustained)'],['hoodRate','Hood speed','°/s',10,200,5,'How fast the hood moves to a new shot angle (5829: 90, 9995: 40; imports start at 120)',()=>!!primaryHood()],['hubMin','Closest hub shot','m',0,4,0.05,'From the side of the hub to your bumpers (0 = touching the hub); automatic tuning targets scoring from here'],['hubMax','Farthest hub shot','m',1,11,0.1,'From the side of the hub to your bumpers; automatic tuning targets scoring up to here (hood limits still apply)'],['shotX','Shooter exit X / turret offset','m',-0.6,0.6,0.005,'Cyan marker = fuel centre at release; arrow = shot direction'],['shotZ','Shooter exit height','m',0.1,1.2,0.005,'Estimated from CAD exit geometry or the mechanism height; check the actual muzzle'],['shotWidth','Shooter width','m',0.15,1.0,0.005,'Measured across the flywheel and the rollers facing it; it fires one fuel side by side per 15 cm (fuel diameter)',k=>k==='dumper'],['turretRate','Turret speed','°/s',60,1200,10,'',k=>k==='turret']]]];
/* ---------------- step panels ---------------- */
function go(i){i=clamp(i,0,STEPS.length-1);if(i>0&&!E.src&&!E.draft){status('Pick your CAD first.',true);i=0;}
  if(E.draft&&!E.src&&i>0&&i<3)i=3;E.step=i;render();}
function next(){if(E.step===3){saveDraft().then(ok=>{if(ok)go(4);});return;}if(E.step<4)go(E.step+1);}
function render(){buildScreen();const s=E.step;
  document.querySelectorAll('#riSteps button').forEach((b,i)=>{b.setAttribute('aria-selected',String(i===s));b.disabled=E.busy||(i>0&&!E.src&&!(E.draft&&i>=3));});
  $('riTitle').textContent=E.draft?'Robot · '+(E.vals&&E.vals.name||'draft'):'Import robot';
  $('riPrev').hidden=s===0;$('riNext').hidden=s===4;$('riNext').textContent=s===3?'Save draft':'Next';
  $('riCap').textContent=s>=3&&E.draft?'As the sim draws it · drag to turn':s===2&&act()?(E.pick.mode==='hinge'?'Click the hinge of '+mechName(act()):E.pick.out?(E.pick.mode==='box'?'Drag a box to take parts out of ':'Click parts to take them out of ')+mechName(act()):(E.pick.mode==='box'?'Drag a box around the parts of ':'Click the parts of ')+mechName(act())+' · right-drag or '+(window.IS_MAC?'Cmd':'Ctrl')+'-drag: box · click a coloured part to take it out')+' · drag to turn':'Drag to turn · wheel to zoom · gold arrow = front';
  const P=$('riPanel');P.innerHTML=[step0,step1,step2,step3,step4][s]();wire(P);view3d();}
function step0(){const ds=draftIndex(),keys=Object.keys(ds);
  return `<div class="pcard"><h3>Your robot's CAD</h3><p>Export <b>two .glb files</b> of the same top-level assembly: one with every mechanism <b>fully stowed</b> and one with every mechanism <b>fully extended</b>. The builder compares them to find what moves. In Onshape: right-click the top-level assembly → Export → GLB, tick "Export models oriented Y axis up". STEP: convert it to GLB first (CAD Assistant or Mayo). You can add separately exported moving parts later, under Mechanisms.</p>
    <p>The model builder includes local <b>Draco</b> compression and protects large plates and openings. Nothing is uploaded until you submit. For very large source exports, you can first use ${OGB}: <b>Weld</b>, <b>Prune</b> and <b>Deduplicate</b> on; <b>Flatten</b>, <b>Join</b>, <b>Instance</b> and <b>Simplify</b> off to keep the parts and thin panels intact. Shrink a moved export the same way.</p></div>
    <div class="row" style="display:flex;gap:8px;flex-wrap:wrap"><button class="mbtn" id="riPickDir">Choose folder</button><button class="mbtn" id="riPickFile">Choose .glb file</button></div>
    ${E.src?`<p class="mhint">Loaded: <b>${h(E.src.name)}</b></p>`:''}
    <div class="mlab">Your drafts</div><div class="ri-drafts">${keys.length?keys.map(k=>{const d=ds[k];return `<div class="ri-d"><span><b>${h(d.info&&d.info.num||'')}</b> ${h(d.info&&d.info.name||k)} · <small>${h(subText(d.sub))}</small></span><span><button class="mbtn" data-open="${k}">Open</button> <button class="mbtn" data-exp="${k}" title="Save this draft as one file (model and settings) to share or attach">Export</button> <button class="mlink" data-del="${k}">Delete</button></span></div>`;}).join(''):'<div class="mhint">None yet.</div>'}</div>
    <div style="display:flex;gap:8px;align-items:center;margin-top:6px"><button class="mbtn" id="riImpDraft">Import draft file</button><span class="mhint">a robot exported from this page in another browser</span><input type="file" id="riImpFile" accept=".json,application/json" hidden></div>`;}
function subText(sub){return !sub?'draft, not submitted':sub.status==='approved'?'approved: everyone can drive it':sub.status==='rejected'?'not approved'+(sub.why?': '+sub.why:''):sub.status==='pending'?'waiting for approval':sub.status==='removed'?'removed'+(sub.why?': '+sub.why:''):'upload not finished';}
function step1(){const M=E.M,s=E.src;if(!M)return `<p class="mhint">Nothing measurable in this file.</p>`;
  const o=s.type==='glb'?`<div class="mlab">Orientation</div><div class="mseg2 small" id="riUp"><span class="lb">Up axis</span><button data-up="y" aria-pressed="${E.orient.up==='y'}">Y</button><button data-up="z" aria-pressed="${E.orient.up==='z'}">Z</button></div>
    <div class="mseg2 small" id="riYaw"><span class="lb">Front</span>${[0,1,2,3].map(k=>`<button data-yaw="${k}" aria-pressed="${E.orient.yaw===k}">${k*90}°</button>`).join('')}</div><div class="mhint">Turn until the gold arrow points out of the intake side: that is the front in the sim.</div>`
    :`<div class="mhint">Orientation comes from the AdvantageScope config.json (rotations and position).</div>`;
  const row=(k,l,u,v)=>`<label for="riM-${k}">${l}</label><input id="riM-${k}" data-m="${k}" value="${(E.over[k]!=null?E.over[k]:v)==null?'':(+(E.over[k]!=null?E.over[k]:v)).toFixed(3)}" inputmode="decimal"><small>${u}</small>`;
  return o+`<div class="mlab">Measured (edit if wrong)</div><div class="ri-kv">${row('hx','Bumper half length','m',M.hx)}${row('hy','Bumper half width','m',M.hy)}${row('modX','Module X (from centre)','m',M.modX)}${row('modY','Module Y (from centre)','m',M.modY)}${row('frameHX','Frame half length','m',M.frameHX)}${row('frameHY','Frame half width','m',M.frameHY)}${row('heightCAD','Height','m',M.heightCAD)}${row('belly','Ground clearance','m',M.belly)}${row('bumperBottom','Bumper bottom','m',M.bumperBottom)}</div>${rulesHTML(rulesNow(),['R104'])}
    ${M.notes.map(n=>`<div class="ri-warn">${h(n)}</div>`).join('')}${((E.vals?E.vals.top==='flopper':E.flopper)&&E.flopSolid!=null?E.flopSolid:val('heightCAD'))>0.5652?`<div class="ri-warn">Taller than the trench opening (0.565 m): it will not drive under the trench.</div>`:''}`;}
function step2(){const k=kind(),hasT=E.mechs.some(m=>m.type==='turret'&&!m.auto);   // an AdvantageScope folder's automatic turret can still be switched
  return `<div class="mlab">Robot type</div><div class="mseg2" id="riKind">${TYPES.map(([x,l])=>`<button data-kind="${x}" aria-pressed="${k===x}" ${hasT&&x!=='turret'?'disabled':''}>${l}</button>`).join('')}</div>
    <div class="mhint">${h(TYPES.find(t=>t[0]===k)[2])}${hasT?' · set by its turret'+(E.mechs.filter(m=>m.type==='turret').length>1?'s':''):E.kindAuto?' · found automatically: '+h(E.kindAuto)+'. Pick the other if that is wrong.':''}</div>
    ${E.src&&E.src.type==='glb'?`<div class="mlab">Find moving parts automatically</div><div class="mhint">Keep the first CAD as the rest pose. Add one or more exports from the same assembly with different mechanisms moved. Each comparison adds newly found subsystems and keeps your earlier mechanisms, parts and settings. Move a hood separately to find it inside a turret; review each new hinge and travel with its slider.${E.pose?` <b>${h(E.pose.say)}</b>`:''}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px"><button class="mbtn" id="riPickPose">${E.poseFiles?.length?'Add more poses…':'Add moved exports…'}</button></div>`:''}
    <div class="mlab">Mechanisms</div><div class="mhint">Pick a mechanism, then click its parts in the view. <b>Bigger</b> / <b>Smaller</b> change how much of the CAD tree one click takes; click a coloured part again (or turn on <b>Take out</b>) to take it out, and <b>Undo</b> steps back; <b>Box</b> (or drag with the right mouse button, or ${window.IS_MAC?'Cmd':'Ctrl'} + drag) takes every part mostly inside the box, lit up as you drag; <b>Hinge</b> is the point it turns about. Or add a separately exported part file (export it from the full robot assembly with everything else hidden).</div>
    ${E.mechs.map(mechCard).join('')||'<div class="mhint">None yet: add one below.</div>'}
    <div class="mlab">Add a mechanism</div><div style="display:flex;gap:6px;flex-wrap:wrap">${MT_ORDER.map(t=>`<button class="mbtn" data-add="${t}">${MT[t].l}</button>`).join('')}</div>`;}
function mechCard(m,i){const t=MT[m.type],on=m.id===E.act,n=selCount(m),col='#'+MCOL[i%MCOL.length].toString(16).padStart(6,'0'),turrets=E.mechs.filter(x=>x.type==='turret');
  const seg=(lab,attr,opts,cur)=>`<div class="mseg2 small"><span class="lb">${lab}</span>${opts.map(([v,l])=>`<button ${attr}="${v}" data-m="${m.id}" aria-pressed="${cur===v}">${l}</button>`).join('')}</div>`;
  return `<div class="ri-role${on?' on':''}" style="border-left:4px solid ${col}"><h4>${h(mechName(m))} <small>${h(t.d)}${t.game?'':' Moves only: it does not change the game.'}${m.sug?' Found by its name in the CAD.':''}</small></h4>
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><button class="mbtn" data-act="${m.id}" aria-pressed="${on}">${on?'Selecting':'Select parts'}</button><span class="mhint">${n?fmtTris(n)+' triangles':'nothing selected yet'}</span>
      <button class="mbtn" data-tp="-1" data-m="${m.id}" aria-label="Previous type">‹</button><span class="mhint">${h(t.l)}</span><button class="mbtn" data-tp="1" data-m="${m.id}" aria-label="Next type">›</button></div>
    ${on?`<div style="display:flex;gap:6px;flex-wrap:wrap">${[['select','Click parts'],['box','Box'],['hinge','Hinge']].map(([v,l])=>`<button class="mbtn" data-mode="${v}" aria-pressed="${E.pick.mode===v}">${l}</button>`).join('')}<button class="mbtn" data-out="1" aria-pressed="${!!E.pick.out}" title="Clicks and boxes take parts out instead of adding them">Take out</button><button class="mbtn" data-undo="${m.id}">Undo</button><button class="mbtn" data-grow="1">Bigger</button><button class="mbtn" data-grow="-1">Smaller</button><button class="mbtn" data-clear-mech="${m.id}">Clear</button><button class="mbtn" data-file="${m.id}">Part file…</button></div>`:''}
    <div class="ri-kv">${['x','y','z'].map((a,j)=>`<label>${m.type==='turret'?'Turret axis':t.move==='rot'?'Hinge':'Origin'} ${a}</label><input data-piv="${m.id}" data-a="${j}" value="${(+m.pivot[j]).toFixed(3)}" inputmode="decimal"><small>m</small>`).join('')}
      ${m.type!=='turret'?`<label>Travel</label><input data-travel="${m.id}" value="${m.travel}" inputmode="decimal"><small>${t.move==='rot'?'°':'m'}</small>`:''}</div>
    ${m.type!=='turret'?seg('Direction','data-flip',[['0','Normal'],['1','Reversed']],m.flip?'1':'0'):''}
    ${!t.game?seg('Moves with','data-drive',DRIVES,m.drive):''}
    ${m.type==='hood'&&turrets.length>1?seg('On turret','data-ht',turrets.map(x=>[x.id,mechName(x)]),m.parent||''):''}
    <div class="sx-row"><div class="sx-lab">Try it</div><div class="sx-ctl"><div class="sx-box"><input type="range" data-try="${m.id}" min="0" max="1" step="0.01" value="${m.tryV||0}"></div></div></div>
    <button class="mlink" data-delm="${m.id}">Remove ${h(mechName(m))}</button></div>`;}
/* ---------------- drivetrain ----------------
   Swerve module or tank chassis, its gear ratio (or a custom one), drive and steering motors, wheels and how the robot
   code drives it. The sim's catalogue (DT_MOD, DT_TANK, DT_MOT) and physics (dtBuild) turn it into the robot's driving. */
function driveSpec(d){const sp=Object.assign({},DT_DEF,d||{}),tank=sp.type==='tank';sp.type=tank?'tank':'swerve';
  const C=tank?DT_TANK:DT_MOD;if(!C[sp.mod])sp.mod=tank?'kitbot':'mk5n';const T=C[sp.mod];
  if(!(+sp.ratio>0)&&!T.r.some(r=>r[0]===sp.ratio))sp.ratio=T.d;
  if(!T.dm.includes(sp.dm))sp.dm=T.dm[0];
  if(tank){delete sp.sm;sp.n=clamp(Math.round(+sp.n||T.n),1,3);sp.wheel=[3,3.5,4,5,6,8].includes(+sp.wheel)?+sp.wheel:T.w;sp.ctl='duty';}
  else{if(!T.sm.includes(sp.sm))sp.sm=T.sm[0];delete sp.n;delete sp.wheel;if(!['auto','voltage','velocity'].includes(sp.ctl))sp.ctl='auto';}
  if(!DT_TREAD[sp.tread])sp.tread='grip';return sp;}
function driveUI(v){const sp=v.drive=driveSpec(v.drive),tank=sp.type==='tank',T=(tank?DT_TANK:DT_MOD)[sp.mod],D=dtBuild(sp),custom=+sp.ratio>0;
  const sel=(k,l,opts,cur,hint)=>`<label>${l}</label><select data-dt="${k}" aria-label="${h(l)}">${opts.map(([x,t])=>`<option value="${h(x)}"${String(x)===String(cur)?' selected':''}>${h(t)}</option>`).join('')}</select><small>${hint||''}</small>`;
  const mot=k=>[k,DT_MOT[k][0]],fts=x=>(x*3.2808).toFixed(1);
  const rows=[sel('mod',tank?'Chassis':'Module',Object.entries(tank?DT_TANK:DT_MOD).map(([k,o])=>[k,o.l]),sp.mod),
    sel('ratio','Drive ratio',[...T.r.map(([l,g])=>[l,l+' ('+(+g).toFixed(2)+':1)']),['custom','Custom']],custom?'custom':sp.ratio),
    custom?`<label>Custom ratio</label><input data-dt="ratioN" value="${(+sp.ratio).toFixed(3)}" inputmode="decimal"><small>:1</small>`:'',
    sel('dm','Drive motor'+(tank?'s':''),T.dm.map(mot),sp.dm),
    tank?sel('n','Motors per side',[[1,'1'],[2,'2'],[3,'3']],sp.n):sel('sm','Steering motor',T.sm.map(mot),sp.sm),
    tank?sel('wheel','Wheel diameter',[3,3.5,4,5,6,8].map(x=>[x,x+' in']),sp.wheel):'',
    sel('tread','Wheels',Object.entries(DT_TREAD).map(([k,o])=>[k,o[0]+' (μ '+o[1].toFixed(2)+')']),sp.tread),
    tank?'':sel('ctl','Robot code',[['auto','Default for '+(DT_MOT[sp.dm][5]==='rev'?'REV (MAXSwerve template)':'CTRE (Phoenix 6 swerve)')],['voltage','Open-loop voltage (CTRE teleop)'],['velocity','Closed-loop velocity (REV, YAGSL)']],sp.ctl)].join('');
  const lim=D.ven==='ctre'?'current limits 120 A stator, 40 A supply':D.ven==='rev'?'50 A smart current limit':'no current limit (40 A breakers)';
  return `<div class="sx-gh">Drivetrain</div><div class="mseg2 small"><span class="lb">Type</span><button data-dt-type="swerve" aria-pressed="${!tank}">Swerve</button><button data-dt-type="tank" aria-pressed="${tank}" title="Skid steer: West Coast Drive or the kit chassis">Tank</button></div>
    <div class="ri-kv ri-dt">${rows}</div>
    <p class="mhint">Free speed ${fts(D.vfree)} ft/s (${D.vfree.toFixed(2)} m/s)${D.ctl==='velocity'?`, driven up to ${fts(D.vmax)} ft/s (90%, as the MAXSwerve template)`:''}. ${tank?`${sp.n} ${D.motor} a side, ${sp.wheel} in wheels, 6-wheel drop centre; arcade drive (left stick drives, right stick turns), duty cycle`:`${D.motor} drive, ${D.steerMotor} steering at ${D.steerRatio.toFixed(2)}:1, ${T.w} in wheels; ${D.ctl==='velocity'?'closed-loop velocity':'open-loop voltage'}`}; ${lim}.${sp.mod==='mk5n'&&sp.ratio==='R2'&&sp.dm==='krakenX60'&&sp.sm==='krakenX44'?' This is 5829’s drivetrain, with its measured motor and steering values.':''}</p>`;}
function step3(){if(!E.vals)E.vals=defaults();syncAutoValues();const v=E.vals,k=E.draft&&!E.src?E.draft.kind:kind(),nt=E.mechs.filter(m=>m.type==='turret').length;
  const sl=(key,l,u,mn,mx,st,hint)=>{mx=Math.max(mn,typeof mx==='function'?mx():mx);const x=+v[key];const p=Math.round(((x-mn)/(mx-mn))*100);return `<div class="sx-row"><div class="sx-lab">${l}${hint?`<small>${hint}</small>`:''}</div><div class="sx-ctl"><div class="sx-box"><input type="range" data-v="${key}" min="${mn}" max="${mx}" step="${st}" value="${x}" style="--p:${clamp(p,0,100)}%"><output id="riO-${key}">${fmtNum(x,st)} ${u}</output></div></div></div>`;};
  clampNetValues(v);
  return `<div class="ri-kv"><label for="riName">Robot name</label><input id="riName" data-t="name" value="${h(v.name)}" maxlength="40" style="width:180px;text-align:left"><small></small><label for="riTeam">Team number</label><input id="riTeam" data-t="team" value="${h(v.team)}" maxlength="5" inputmode="numeric" style="width:80px"><small></small></div>
    ${E.src?`<div class="mlab">See-through parts</div><div class="mhint">High-confidence transparent materials are selected automatically. Review the colours and toggle any missed polycarbonate; Onshape may omit transparency metadata.</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px">${cadColors().slice(0,18).map(([k,n,auto])=>`<button class="mbtn" data-clear="${k}" aria-pressed="${(v.clear||[]).includes(k)}" title="${k} · ${fmtTris(n)} triangles${auto?' · detected transparent/polycarbonate':''}" style="display:flex;align-items:center;gap:6px"><i style="display:inline-block;width:18px;height:18px;border-radius:4px;border:1px solid #fff4;background:rgb(${k.split(',').map(x=>Math.round(Math.pow(+x,1/2.2)*255)).join(',')})"></i>${(v.clear||[]).includes(k)?'clear':fmtTris(n)}${auto?' · auto':''}</button>`).join('')}</div>`:''}
    ${E.src?`<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="mbtn" id="riAutoHopper">Detect hopper from CAD</button><button class="mbtn" id="riAutoExit">Detect shooter exit</button></div><p class="mhint">Cyan marker: shooter exit (${h(v.exitMethod||'adjusted')})${kind()==='dumper'&&v.shotWidth?`, ${lanesFor(+v.shotWidth,0).length} fuel side by side across ${(+v.shotWidth).toFixed(2)} m`:''}. Green outline: storage. Gold outline: the net over the open top (not over the shooter's opening), with the hopper fully extended.</p>`:''}
    <div class="mseg2 small"><span class="lb">Hopper top</span><button data-top="open" aria-pressed="${v.top==='open'}" title="Nothing over the fuel: a heaped pile can spill">Open</button><button data-top="net" aria-pressed="${v.top==='net'}" title="A net (or a flexible cover, like a Lexan flopper) over the hopper">Net</button><button data-top="flopper" aria-pressed="${v.top==='flopper'}" title="A cover or cage over the hopper that folds down under the trench bar (9128): the robot fits under the trench unless the fuel under it is piled higher">Flopper</button><button data-top="closed" aria-pressed="${v.top==='closed'}">Closed</button></div>
    <div class="mhint">${v.top==='flopper'?(E.flopSolid!=null?`Flopper: the parts over the hopper above the trench opening (0.565 m) fold down; the robot is ${E.flopSolid.toFixed(3)} m tall without them${E.flopSolid>0.5652?' (still taller than the trench: something else sticks up)':''}. ${E.flopper?'Found in the CAD.':''}`:'Flopper: nothing stands above the trench opening over the hopper, so it never has to fold.'):v.top==='net'?'Net: fuel can pile above the rim into a net.':v.top==='open'?'Open: nothing over the fuel; a heaped pile can spill.':'Closed: a solid roof over the hopper.'}</div>
    ${v.top==='flopper'?`<div class="mseg2 small"><span class="lb">Nets from the flopper to the plates</span><button data-flopnet="0" aria-pressed="${!v.flopNet}">No</button><button data-flopnet="1" aria-pressed="${!!v.flopNet}" title="Nets from each edge of the flopper down to the top of the hopper plate on that side, slanted where the plate is lower or further out. No net on the shooter side.">Yes</button></div>`:''}
    <div class="mseg2 small"><span class="lb">Colours</span><button data-fin="1" aria-pressed="${v.finish}">Real finishes</button><button data-fin="0" aria-pressed="${!v.finish}">CAD colours</button></div>`+
    (intakeParts()?`<div class="mseg2 small"><span class="lb">Parts that move with the intake</span><button data-kick="0" aria-pressed="${!v.kickOut}" title="They go out and back in with the intake">Follow the intake</button><button data-kick="1" aria-pressed="${!!v.kickOut}" title="A kicker bar or hopper wall: out after the first intake press and out for the rest of the match">Stay out after the first intake</button></div>`:'')+
    `<div class="mseg2 small"><span class="lb">Agitation while shooting</span><button data-agit="0" aria-pressed="${!v.agitate}">Off</button><button data-agit="1" aria-pressed="${!!v.agitate}">On</button></div>`+
    (v.agitate?`<div class="mseg2 small"><span class="lb">Agitation cycle</span><button data-agit-repeat="0" aria-pressed="${!v.agitRepeat}">Retract once</button><button data-agit-repeat="1" aria-pressed="${!!v.agitRepeat}">Repeat</button></div>`:'')+
    (k==='dumper'&&v.agitate&&slidingHopper()?`<div class="mseg2 small"><span class="lb">Sliding hopper</span><button data-agit-hopper="0" aria-pressed="${!v.agitHopper}">Stays out</button><button data-agit-hopper="1" aria-pressed="${!!v.agitHopper}">Agitates with the intake</button></div>`:'')+
    driveUI(v)+
    VALS.map(([g,rows])=>`<div class="sx-gh">${g}</div>${g==='Hopper'&&(v.top==='net'||v.top==='flopper')?'<button class="mbtn" id="riAutoNet">Detect net from extended CAD</button>':''}${g==='Shooter'?'<p class="mhint">Automatic tuning sets the arc and flywheel recovery for your scoring range. Distances are from robot centre to hub centre.</p>':''}`+rows.filter(r=>!r[7]||r[7](k)).map(r=>sl(r[0],r[1]+(r[0]==='fireRate'&&nt>1?' (each turret)':''),...r.slice(2,7))).join('')).join('')+
    `<div class="mhint">Review the estimated hopper interior against your CAD. Fuel still needs physical space; capacity does not compress it. Net dimensions include the detected hopper’s full extension. Use Detect net to restore automatic sizing after manual edits. Mechanism travel is set under Mechanisms.</div>`+
    (E.src?`<div class="sx-gh">Game size rules</div>${rulesHTML(rulesNow())}<div class="mhint">From the CAD: each mechanism the sim moves at points of its travel, against the frame size under Size. A robot that breaks them still drives here; the owner sees this list when you submit it.</div>`:'');}
function step4(){const d=E.draft;if(!d)return `<p class="mhint">Save the draft first.</p>`;const sub=d.sub,online=typeof netLive==='function'&&netLive();
  return `<div class="pcard"><h3>${h(d.info.num)} · ${h(d.info.name)}</h3><p>${fmtTris(d.tris)} triangles · ${(d.size/1e6).toFixed(2)} MB · ${h(subText(sub))}</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="mbig2 go" id="riTest" ${online?'disabled':''}>Test robot</button><button class="mbig2" id="riSubmit" ${sub&&!['uploading','rejected','removed'].includes(sub.status)?'disabled':''}>${sub&&sub.status==='uploading'?'Retry upload':'Submit for approval'}</button>${sub&&sub.status!=='approved'?`<button class="mbtn" id="riWithdraw">Withdraw</button>`:''}</div>
    ${online?'<div class="ri-warn">Leave the online room to test a robot.</div>':''}
    ${d.rules?`<div class="mlab">Game size rules</div>${d.rules.ok?'':'<div class="ri-warn">Over the game\u2019s size rules (below). You can still test and submit it; the owner sees this list.</div>'}${rulesHTML(d.rules)}`:''}
    <div class="mhint">Test robot drops you into free drive with it (Esc comes back here). Submitting sends the model and its values to the site owner; once approved, everyone can pick it on the Robots screen.</div>
    <div class="ri-kv"><label for="riBy">Your name</label><input id="riBy" value="${h(S.driverName||'')}" maxlength="20" style="width:180px;text-align:left"><small>shown to the owner</small></div>`;}
const fmtNum=(x,st)=>st>=1?String(Math.round(x)):st>=0.1?x.toFixed(1):st>=0.01?x.toFixed(2):x.toFixed(3);
const val=k=>E.over[k]!=null?E.over[k]:E.M&&E.M[k];
const mOf=id=>E.mechs.find(m=>m.id===id);
function wire(P){
  const q=(s,f)=>P.querySelectorAll(s).forEach(f);
  q('#riPickDir',b=>b.onclick=()=>$('riDirIn').click());q('#riPickPose',b=>b.onclick=()=>$('riPoseIn').click());q('#riPickFile',b=>b.onclick=()=>$('riFileIn').click());
  q('[data-open]',b=>b.onclick=()=>openDraft(b.dataset.open));q('[data-del]',b=>b.onclick=()=>delDraft(b.dataset.del));q('[data-exp]',b=>b.onclick=()=>exportDraft(b.dataset.exp));
  {const ib=$('riImpDraft'),inp=$('riImpFile');if(ib&&inp){ib.onclick=()=>inp.click();inp.onchange=()=>{const f=inp.files&&inp.files[0];inp.value='';if(f)importDraft(f).then(k=>{if(k)openDraft(k);});};   /* imported: opened right away, as the Open button would */}}
  q('[data-up]',b=>b.onclick=()=>{E.orient.up=b.dataset.up;reframe();});
  q('[data-yaw]',b=>b.onclick=()=>{E.orient.yaw=+b.dataset.yaw;E.orient.userYaw=true;reframe();});
  q('input[data-m]',i=>i.onchange=()=>{const x=parseFloat(i.value);if(isFinite(x))E.over[i.dataset.m]=x;else delete E.over[i.dataset.m];view3d();});
  q('[data-kind]',b=>b.onclick=()=>{if(E.kindSet===b.dataset.kind&&kind()===b.dataset.kind)return;E.kindSet=b.dataset.kind;E.kindUser=true;E.kindAuto=null;E.vals=null;if(E.src.type==='as')autoAS();place(false);render();});
  q('[data-add]',b=>b.onclick=()=>{addMech(b.dataset.add);E.pick.mode='select';render();});
  q('[data-act]',b=>b.onclick=()=>{E.act=b.dataset.act;E.pick.mode='select';E.pick.out=false;render();});
  q('[data-tp]',b=>b.onclick=()=>{const m=mOf(b.dataset.m),i=MT_ORDER.indexOf(m.type);setType(m,MT_ORDER[(i+(+b.dataset.tp)+MT_ORDER.length)%MT_ORDER.length]);m.edited=true;E.vals=null;place(false);render();});
  q('[data-mode]',b=>b.onclick=()=>{E.pick.mode=b.dataset.mode;render();});
  q('[data-grow]',b=>b.onclick=()=>grow(+b.dataset.grow));
  q('[data-out]',b=>b.onclick=()=>{E.pick.out=!E.pick.out;if(E.pick.mode==='hinge')E.pick.mode='select';render();});
  q('[data-undo]',b=>b.onclick=()=>undo(mOf(b.dataset.undo)));
  q('[data-clear-mech]',b=>b.onclick=()=>{const m=mOf(b.dataset.clearMech);remember(m);m.sel=[];m.ver++;E.pick.last=null;render();});
  q('[data-file]',b=>b.onclick=()=>{E.fileFor=b.dataset.file;$('riPartIn').click();});
  q('[data-piv]',i=>i.onchange=()=>{const x=parseFloat(i.value),m=mOf(i.dataset.piv);if(m&&isFinite(x)){m.pivot[+i.dataset.a]=x;m.pivotSet=true;m.edited=true;view3d();}});
  q('[data-travel]',i=>i.onchange=()=>{const x=parseFloat(i.value),m=mOf(i.dataset.travel);if(m&&isFinite(x)){m.travel=x;m.edited=true;syncAutoValues();view3d();}});
  q('[data-flip]',b=>b.onclick=()=>{const m=mOf(b.dataset.m);m.flip=b.dataset.flip==='1';m.edited=true;render();});
  q('[data-drive]',b=>b.onclick=()=>{const m=mOf(b.dataset.m);m.drive=b.dataset.drive;m.edited=true;render();});
  q('[data-ht]',b=>b.onclick=()=>{const m=mOf(b.dataset.m);m.parent=b.dataset.ht;m.edited=true;render();});
  q('[data-try]',i=>i.oninput=()=>{const m=mOf(i.dataset.try);if(m){m.tryV=+i.value;view3d();}});
  q('[data-delm]',b=>b.onclick=()=>{E.mechs=E.mechs.filter(m=>m.id!==b.dataset.delm);if(E.act===b.dataset.delm)E.act=E.mechs.length?E.mechs[0].id:null;E.vals=null;render();});
  if($('riAutoHopper'))$('riAutoHopper').onclick=()=>{E.vals.hopAuto=true;E.vals.netAuto=true;place(false);render();};
  if($('riAutoNet'))$('riAutoNet').onclick=()=>{E.vals.netAuto=true;syncAutoValues();render();};
  if($('riAutoExit'))$('riAutoExit').onclick=()=>{const d=defaults();for(const k of ['shotX','shotZ','shotWidth','shotY','exitMethod'])E.vals[k]=d[k];render();};
  q('input[data-v]',i=>{i.oninput=()=>{const k=i.dataset.v,st=+i.step;E.vals[k]=+i.value;if(k.startsWith('net'))E.vals.netAuto=false;if(k.startsWith('hop'))E.vals.hopAuto=false;if(k==='shotX'||k==='shotZ')E.vals.exitMethod='adjusted';syncAutoValues();if(k.startsWith('hop'))refreshNetControls();i.style.setProperty('--p',((+i.value-i.min)/(i.max-i.min)*100)+'%');const o=$('riO-'+k);if(o)o.textContent=fmtNum(+i.value,st)+' '+o.textContent.split(' ').slice(1).join(' ');if(/^(shot|hop|net)/.test(k))schedulePreview();};});
  q('[data-t]',i=>i.oninput=()=>{E.vals[i.dataset.t]=i.dataset.t==='team'?i.value.replace(/\D/g,'').slice(0,5):clean(i.value);});
  q('[data-fin]',b=>b.onclick=()=>{E.vals.finish=b.dataset.fin==='1';render();});
  q('[data-top]',b=>b.onclick=()=>{E.vals.top=b.dataset.top;E.vals.closed=E.vals.top==='closed';render();});
  q('[data-flopnet]',b=>b.onclick=()=>{E.vals.flopNet=b.dataset.flopnet==='1';render();});
  q('[data-kick]',b=>b.onclick=()=>{E.vals.kickOut=b.dataset.kick==='1';render();});
  q('[data-agit]',b=>b.onclick=()=>{E.vals.agitate=b.dataset.agit==='1';render();});
  q('[data-dt-type]',b=>b.onclick=()=>{const t=b.dataset.dtType;if(E.vals.drive.type!==t)E.vals.drive=driveSpec({type:t,mod:t==='tank'?'kitbot':'mk5n'});render();});
  q('[data-dt]',el=>el.onchange=()=>{const k=el.dataset.dt,d=Object.assign({},E.vals.drive);
    if(k==='ratioN'){const x=parseFloat(el.value);if(x>=2&&x<=30)d.ratio=x;}else if(k==='ratio'&&el.value==='custom')d.ratio=dtRatio(d);else d[k]=el.value;
    if(k==='mod'){delete d.ratio;delete d.dm;delete d.sm;delete d.wheel;delete d.n;}
    E.vals.drive=driveSpec(d);render();});
  q('[data-agit-repeat]',b=>b.onclick=()=>{E.vals.agitRepeat=b.dataset.agitRepeat==='1';render();});
  q('[data-agit-hopper]',b=>b.onclick=()=>{E.vals.agitHopper=b.dataset.agitHopper==='1';render();});
  q('[data-clear]',b=>b.onclick=()=>{const L=E.vals.clear||(E.vals.clear=[]),k=b.dataset.clear,i=L.indexOf(k);if(i>=0)L.splice(i,1);else L.push(k);render();});
  q('#riTest',b=>b.onclick=()=>startTest());q('#riSubmit',b=>b.onclick=()=>submit());q('#riWithdraw',b=>b.onclick=()=>withdraw());}
// a new orientation moves everything: measure again, and hinges not typed in follow their parts
function reframe(){const before=E.lastFrame?.clone(),saved=E.mechs.filter(m=>m.pose||m.pivotSet).map(m=>({m,pivot:m.pivot.slice()}));for(const m of E.mechs)if(!m.pose&&!m.pivotSet)m.pivotSet=false;place(true);
  if(before){const change=new THREE.Matrix4().multiplyMatrices(frameMatrix(),before.invert());for(const {m,pivot} of saved){m.pivot=new THREE.Vector3(...pivot).applyMatrix4(change).toArray().map(r4);const t=MT[m.type],axis=new THREE.Vector3(t.axis==='x'?1:0,t.axis==='y'?1:0,t.axis==='z'?1:0).transformDirection(change);if(axis[t.axis]<-.85)m.flip=!m.flip;
      if(m.poseMotion){const mo=m.poseMotion,k=mo.move==='rot'?'axis':'dir';m.poseMotion={...mo,[k]:new THREE.Vector3(...mo[k]).transformDirection(change).toArray(),...(mo.pivot?{pivot:new THREE.Vector3(...mo.pivot).applyMatrix4(change).toArray()}:{})};}m.ver++;}}
  render();}

/* ---------------- picking parts in the view ---------------- */
// the mesh's ancestors up to its file's root: one click takes the first one with a real name (a part), Bigger and
// Smaller walk this chain. A mesh with no named ancestors (a CAD export merged into one mesh per colour) is picked by
// its connected pieces instead.
function chainOf(e){const L=[];for(let n=e.mesh;n&&n!==e.root;n=n.parent)L.push(n);return L;}
function pickAt(nx,ny,shift){const m=act();if(!m||!V3)return false;
  const rc=new THREE.Raycaster();rc.setFromCamera(new THREE.Vector2(nx,ny),V3.cam);const hit=rc.intersectObjects(V3.picks,true).find(x=>V3.c2e.has(x.object));if(!hit)return false;
  const entry=V3.c2e.get(hit.object),e=Array.isArray(entry)?entry[hit.instanceId]:entry;if(!e)return false;
  if(E.pick.mode==='hinge'){m.pivot=[hit.point.x,hit.point.y,hit.point.z].map(r4);m.pivotSet=true;E.pick.mode='select';render();return true;}
  const out=shift||E.pick.out||owns(m,e,hit.faceIndex),chain=chainOf(e),lv=chain.findIndex(n=>realName(n,e.root));remember(m);
  if(lv<0){const M=frameMatrix(),P=piecesOf(e,M,frameKey(M)),k=P.id[hit.faceIndex],T=pieceTris(P,k);
    if(out)takeBack(m,e,T);else addTris(m,e,T);E.pick.last=out?null:{m:m.id,e,piece:k};}
  else{const node=chain[lv];if(out){takeBack(m,e,null,node);E.pick.last=null;}else{const s={k:'node',node};m.sel.push(s);E.pick.last={m:m.id,e,chain,lv,s};}}
  m.ver++;if(!m.pivotSet)m.pivot=defaultPivot(m);status(out?'Took that part out of '+h(mechName(m))+'.':'');render();return true;}
// does the mechanism already have this triangle?
function owns(m,e,t){for(const s of m.sel){if(s.k==='tris'){if(s.e===e&&s.tris.includes(t))return true;}else if(meshesUnder(selRoot(s)).includes(e)&&!(e.drop&&e.drop.includes(t)))return true;}return false;}
// undo: each mechanism keeps its last 30 selections (selections are replaced, never edited in place, except a Bigger /
// Smaller node, which is copied here)
function remember(m){(m.hist||(m.hist=[])).push(m.sel.map(x=>Object.assign({},x)));if(m.hist.length>30)m.hist.shift();}
function undo(m){if(!m.hist||!m.hist.length){status('Nothing to undo.');return;}m.sel=m.hist.pop();m.ver++;E.pick.last=null;if(!m.pivotSet)m.pivot=defaultPivot(m);render();}
function grow(d){const L=E.pick.last,m=act();if(!L||!m||L.m!==m.id||!L.s){status(L&&L.piece!=null?'This CAD has no part tree here: use Box to take more.':'Click a part first.',!!L);return;}
  // the next named level up (or down) that holds a different amount of the robot (Onshape repeats each instance as an
  // 'occurrence of' node with the same geometry)
  const cur=countTris(L.chain[L.lv]);let lv=L.lv+d;for(;lv>=0&&lv<L.chain.length;lv+=d){const n=L.chain[lv];if(realName(n,L.e.root)&&countTris(n)!==cur)break;}
  if(lv<0||lv>=L.chain.length){status(d>0?'That is the largest part of the CAD tree above it.':'That is the smallest part there.');return;}remember(m);const i=m.sel.indexOf(L.s);if(i>=0){L.s=Object.assign({},L.s);m.sel[i]=L.s;}L.lv=lv;L.s.node=L.chain[lv];m.ver++;if(!m.pivotSet)m.pivot=defaultPivot(m);render();}
function addTris(m,e,T){let s=m.sel.find(x=>x.k==='tris'&&x.e===e);if(!s){s={k:'tris',e,tris:new Uint32Array(0)};m.sel.push(s);}const set=new Set(s.tris);for(const t of T)set.add(t);s.tris=Uint32Array.from(set);}
// take triangles (or a whole node) back out of a mechanism: node and file selections touching them become triangle lists
function takeBack(m,e,T,node){const M=frameMatrix(),key=frameKey(M),gone=new Map();
  if(node){for(const x of meshesUnder(node))gone.set(x,null);}else gone.set(e,new Set(T));
  const out=[];for(const s of m.sel){if(s.k==='node'&&node&&s.node===node)continue;
    const touched=s.k==='tris'?(gone.has(s.e)?[s.e]:[]):meshesUnder(selRoot(s)).filter(x=>gone.has(x));
    if(!touched.length){out.push(s);continue;}
    if(s.k==='tris'){const g=gone.get(s.e);if(g){const k=[...s.tris].filter(t=>!g.has(t));if(k.length)out.push({k:'tris',e:s.e,tris:Uint32Array.from(k)});}continue;}
    for(const x of meshesUnder(selRoot(s))){const g=gone.has(x)?gone.get(x):undefined;if(g===null)continue;const k=[];for(let t=0;t<x.n;t++)if(!g||!g.has(t))k.push(t);if(k.length)out.push({k:'tris',e:x,tris:Uint32Array.from(k)});}}
  m.sel=out;}
// a box dragged in the view takes whole parts: every part with at least half of it inside the box (through to the back).
// A part is what one click takes: the mesh's first named ancestor, or for a mesh with no named ancestors (a CAD merged
// into one mesh per colour) its connected piece.
function boxParts(a,b){const M=frameMatrix(),key=frameKey(M),PV2=new THREE.Matrix4().multiplyMatrices(V3.cam.projectionMatrix,V3.cam.matrixWorldInverse),m=act();
  const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);
  // every triangle's centre on screen, worked out once per view (a drag asks again every 120 ms: only compares after that)
  const ck=key+'|'+E.reg+'|'+PV2.elements.map(v=>v.toFixed(7)).join(',');
  if(!V3.boxC||V3.boxC.ck!==ck){const pe=PV2.elements,L=[];
    for(const e of E.meshes){const c=trisOf(e,M,key),V=c.V,ix=c.ix,n=e.n,sx=new Float32Array(n),sy=new Float32Array(n),fr=new Uint8Array(n);
      for(let t=0;t<n;t++){const i=ix[t*3]*3,j=ix[t*3+1]*3,k=ix[t*3+2]*3,x=(V[i]+V[j]+V[k])/3,y=(V[i+1]+V[j+1]+V[k+1])/3,z=(V[i+2]+V[j+2]+V[k+2])/3;
        const w=pe[3]*x+pe[7]*y+pe[11]*z+pe[15];sx[t]=(pe[0]*x+pe[4]*y+pe[8]*z+pe[12])/w;sy[t]=(pe[1]*x+pe[5]*y+pe[9]*z+pe[13])/w;fr[t]=(pe[2]*x+pe[6]*y+pe[10]*z+pe[14])/w<1?1:0;}
      const chain=chainOf(e),lv=chain.findIndex(n=>realName(n,e.root));L.push({e,sx,sy,fr,chain,lv});}
    V3.boxC={ck,L};}
  const nodes=new Map(),pieces=[];   // node -> [inside, total]; merged meshes: whole pieces with most of them inside
  for(const q of V3.boxC.L){const e=q.e;if(e.kind==='file'&&!(m&&m.sel.some(s=>s.k==='file'&&s.file===e.file)))continue;
    const drop=e.drop?new Set(e.drop):null,P=q.lv<0?piecesOf(e,M,key):null,pin=P?new Uint32Array(P.count):null,ptot=P?new Uint32Array(P.count):null,sx=q.sx,sy=q.sy,fr=q.fr;let inside=0,total=0;
    for(let t=0;t<e.n;t++){if(drop&&drop.has(t))continue;const ins=fr[t]&&sx[t]>=x0&&sx[t]<=x1&&sy[t]>=y0&&sy[t]<=y1;total++;if(ins)inside++;if(P){ptot[P.id[t]]++;if(ins)pin[P.id[t]]++;}}
    if(P){for(let k=0;k<P.count;k++)if(ptot[k]&&pin[k]*2>=ptot[k])pieces.push({e,T:pieceTris(P,k)});continue;}
    const node=q.chain[q.lv],x=nodes.get(node)||[0,0];x[0]+=inside;x[1]+=total;nodes.set(node,x);}
  return {nodes:[...nodes].filter(([n,[i,t]])=>t&&i*2>=t).map(([n])=>n),pieces};}
function boxSelect(a,b,shift){const m=act();if(!m||!V3)return;const B=boxParts(a,b),n=B.nodes.length+B.pieces.length;
  if(n){remember(m);
    for(const node of B.nodes){if(shift)takeBack(m,null,null,node);else if(!m.sel.some(s=>s.k==='node'&&s.node===node))m.sel.push({k:'node',node});}
    for(const p of B.pieces){if(shift)takeBack(m,p.e,p.T);else addTris(m,p.e,p.T);}}
  boxPreview(null);m.ver++;E.pick.last=null;if(!m.pivotSet)m.pivot=defaultPivot(m);
  status(n?`${shift?'Took out':'Took'} ${n} part${n>1?'s':''}.`:'No part is mostly inside that box.');render();}
// while the box is dragged, the parts it will take light up (white)
function boxPreview(B,out){if(!V3)return 0;let n=0;if(V3.boxPrev){if(V3.boxPrev.parent)V3.boxPrev.parent.remove(V3.boxPrev);disposePreview(V3.boxPrev);V3.boxPrev=null;}
  if(B){const M=frameMatrix(),key=frameKey(M),P=[],put=(c,t)=>{for(let q=0;q<3;q++){const k=c.ix[t*3+q]*3;P.push(c.V[k],c.V[k+1],c.V[k+2]);}};
    for(const node of B.nodes)for(const e of meshesUnder(node)){const c=trisOf(e,M,key),d=e.drop?new Set(e.drop):null;for(let t=0;t<e.n&&P.length<6e6;t++)if(!d||!d.has(t))put(c,t);}
    for(const p of B.pieces){const c=trisOf(p.e,M,key);for(const t of p.T)if(P.length<6e6)put(c,t);}
    if(P.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
      V3.boxPrev=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:out?0xff5a5a:0xffffff,transparent:true,opacity:0.55,side:THREE.DoubleSide,depthTest:false}));V3.boxPrev.renderOrder=8;n=P.length/9;}}
  view3d();return n;}

/* ---------------- 3D preview: the raw CAD in the robot frame (steps 1-2), the processed robot afterwards ---------------- */
let V3=null;
// a mechanism's motion at u (0..1) in the robot frame, the way the sim will move it (riAnimate / animateComps)
function motion(m,u){const t=MT[m.type],s=(t.sign||1)*(m.flip?-1:1),p=new THREE.Vector3(...m.pivot),R=new THREE.Matrix4();
  if(m.type==='turret')R.makeRotationY(u*Math.PI);else if(t.move==='rot'){const a=s*u*m.travel*DEG;R[t.axis==='x'?'makeRotationX':t.axis==='y'?'makeRotationY':'makeRotationZ'](a);}
  else{const d=s*u*m.travel;R.makeTranslation(t.axis==='x'?d:0,t.axis==='y'?d:0,t.axis==='z'?d:0);
    // a forward slide found from the two CAD poses at an angle also rises or drops as it goes (as the sim moves it: intake.rise)
    const mo=m.poseMotion,k='xyz'.indexOf(t.axis);if(t.axis==='x'&&mo&&mo.move==='lin'&&Math.abs(mo.dir[0])>0.2)R.elements[13]=u*m.travel*mo.dir[1]/Math.abs(mo.dir[0]);}
  return new THREE.Matrix4().makeTranslation(p.x,p.y,p.z).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-p.x,-p.y,-p.z));}
// The game's size rules (RobotCAD.ruleCheck) for the robot as set up here. A mechanism the sim moves (a game part, or one
// driven by the intake or shooting) is measured at points of its travel, a turret every 15 degrees round and a hood that
// rides on a turret at each of those angles too; one that does not move counts as it stands. The frame is the Size step's.
// Kept until the CAD, a mechanism or a size changes.
// The frame for the size rules (the ROBOT PERIMETER): the Size step's frame values when they were edited; else each side's
// inner face of the bumper fabric (the colour with the most area low down outside the frame, sortChassis), on the side's
// straight middle part and in the bumper's outer 30 % (5829: 0.346 m from the centre on three sides, 0.348 on the fourth;
// its code's frame is 27 in square, 0.343); else the frame estimated from the swerve modules (0.366 for 5829).
function rulesFrame(M,key){const fx=+val('frameHX'),fy=+val('frameHY');if(!(fx>0&&fy>0))return null;
  if(E.over.frameHX!=null||E.over.frameHY!=null)return {front:fx,back:fx,right:fy,left:fy,from:'edited'};
  const est={front:fx,back:fx,right:fy,left:fy,from:'modules'},B=E.M.bumper;if(!B)return est;
  try{const g=groups(owners(),M),sc=RC.sortChassis(g.fixed,E.M),col=sc.bumperColor&&sc.bumperColor.map(v=>v.toFixed(3)).join(',');if(!col)return est;
    const inner={front:Infinity,back:Infinity,right:Infinity,left:Infinity},ext={front:B.x1,back:-B.x0,right:B.z1,left:-B.z0};
    for(const m of g.fixed){if((m.color||[.5,.5,.5]).slice(0,3).map(v=>(+v).toFixed(3)).join(',')!==col)continue;const V=m.V,ix=m.ix,n=ix?ix.length/3:V.length/9;
      for(let t=0;t<n;t++){const a=(ix?ix[t*3]:t*3)*3,b=(ix?ix[t*3+1]:t*3+1)*3,c=(ix?ix[t*3+2]:t*3+2)*3,x=(V[a]+V[b]+V[c])/3,y=(V[a+1]+V[b+1]+V[c+1])/3,z=(V[a+2]+V[b+2]+V[c+2])/3;if(y>0.19)continue;
        if(Math.abs(z)<fy*0.7){if(x>0.7*ext.front&&x<inner.front)inner.front=x;if(-x>0.7*ext.back&&-x<inner.back)inner.back=-x;}
        if(Math.abs(x)<fx*0.7){if(z>0.7*ext.right&&z<inner.right)inner.right=z;if(-z>0.7*ext.left&&-z<inner.left)inner.left=-z;}}}
    // a bumper is 3-15 cm deep; anything else is not its inner face
    if(Object.keys(inner).some(k=>!(ext[k]-inner[k]>0.03&&ext[k]-inner[k]<0.15)))return est;
    return Object.assign(inner,{from:'bumpers'});}catch(e){console.warn(e);return est;}}
function rulesNow(){if(!E.src||!E.M||!RC.ruleCheck)return null;
  const M=frameMatrix(),key=frameKey(M),fx=+val('frameHX'),fy=+val('frameHY'),top=+val('heightCAD');if(!(fx>0&&fy>0&&top>0))return null;
  const sig=[key,fx,fy,E.over.frameHX!=null||E.over.frameHY!=null?'e':'m',top,E.mechs.map(m=>[m.id,m.type,m.drive,m.travel,m.flip?1:0,(m.pivot||[]).join(','),m.parent||'',m.ver||0,m.sel.length,m.poseMotion?1:0].join(':')).join(';')].join('|');
  if(E.rules&&E.rules.sig===sig)return E.rules.r;
  const tur=E.mechs.map((m,i)=>m.type==='turret'?i:-1).filter(i=>i>=0),turns=[];for(let k=-12;k<=12;k++)turns.push(k/12);
  const pts=m=>{const out=[];for(const s of m.sel){if(s.k==='tris'){const c=trisOf(s.e,M,key);for(const t of s.tris)for(let j=0;j<3;j++){const k=c.ix[t*3+j]*3;out.push(c.V[k],c.V[k+1],c.V[k+2]);}}
      else for(const e of meshesUnder(selRoot(s))){const c=trisOf(e,M,key);for(let i=0;i<c.V.length;i++)out.push(c.V[i]);}}return out;};
  const boxOf=(P,T)=>{const e=T.elements,b={x0:Infinity,x1:-Infinity,y1:-Infinity,z0:Infinity,z1:-Infinity};
    for(let i=0;i<P.length;i+=3){const x=P[i],y=P[i+1],z=P[i+2],X=e[0]*x+e[4]*y+e[8]*z+e[12],Y=e[1]*x+e[5]*y+e[9]*z+e[13],Z=e[2]*x+e[6]*y+e[10]*z+e[14];
      if(X<b.x0)b.x0=X;if(X>b.x1)b.x1=X;if(Y>b.y1)b.y1=Y;if(Z<b.z0)b.z0=Z;if(Z>b.z1)b.z1=Z;}return b.x0<=b.x1?b:null;};
  const mechs=E.mechs.map(m=>{const P=pts(m),t=MT[m.type]||{},moves=!!t.game||m.drive!=='static',poses=[];if(!P.length)return {name:mechName(m),poses};
    const own=m.type==='turret'?turns:moves?[0,.25,.5,.75,1]:[0],ride=m.type==='hood'&&tur.length?hoodTurret(m,tur):-1;
    for(const u of own){const T=motion(m,u);if(ride<0){poses.push({u,box:boxOf(P,T)});continue;}
      for(const a of turns)poses.push({u:u||a?1:0,box:boxOf(P,motion(E.mechs[ride],a).clone().multiply(T))});}
    return {name:mechName(m),poses};});
  const F=rulesFrame(M,key),r=RC.ruleCheck(F,top,mechs);r.frame=F;E.rules={sig,r};return r;}
const RULE_SIDE={front:'out the front',back:'out the back',right:'out the right side',left:'out the left side'};
const cmIn=x=>(x*100).toFixed(1)+' cm ('+(x/0.0254).toFixed(1)+' in)',mIn=x=>x.toFixed(2)+' m ('+(x/0.0254).toFixed(1)+' in)';
// rows as shown: what each rule found, with the limit; a stored draft's rules (no CAD loaded) are shown the same way
function rulesHTML(r,only){if(!r||!r.rows)return '';
  const line=x=>x.rule==='R106'?(x.sides.length?'beyond the frame '+x.sides.map(k=>RULE_SIDE[k]).join(' and ')+(x.ok?'':' (one side at a time)')+(x.twoSides&&x.twoSides.length?'; over two sides: '+x.twoSides.map(o=>o.name).join(', '):''):'nothing beyond the frame')
    :x.rule==='R102'?(x.ok?'every mechanism stowed inside the frame':'stowed outside the frame: '+x.out.join(', '))
    :x.what+' '+(x.what==='frame perimeter'?mIn(x.value)+', limit '+mIn(x.limit):cmIn(x.value)+(x.by?' ('+x.by+(x.side?', '+RULE_SIDE[x.side]:'')+')':'')+', limit '+cmIn(x.limit));
  const F=r.frame,src=F&&{edited:'as set above',bumpers:'inside the bumpers, measured from the CAD',modules:'estimated from the swerve modules: set Frame half length and width above to your frame'}[F.from];
  const frameLine=F&&(!only||only.includes('R104'))?`<div class="mhint">Frame ${((F.front+F.back)/0.0254).toFixed(1)} × ${((F.right+F.left)/0.0254).toFixed(1)} in, ${h(src)}</div>`:'';
  return `<div class="ri-rules">${frameLine}${r.rows.filter(x=>!only||only.includes(x.rule)).map(x=>`<div class="${x.ok?'mhint':'ri-warn'}" data-rule="${x.rule}" data-ok="${x.ok}">${x.ok?'✓':'✗'} ${x.rule}: ${h(line(x))}</div>`).join('')}</div>`;}
// a draft keeps what the rules found (its CAD is not loaded when it is opened again); the submitted profile keeps the
// numbers, so the owner's review list can show them
const rulesStored=r=>r&&{ok:r.ok,frame:r.frame&&Object.fromEntries(Object.entries(r.frame).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(4):v])),rows:r.rows.map(x=>Object.assign({},x,x.value!=null?{value:+x.value.toFixed(4)}:{},x.limit!=null?{limit:+x.limit.toFixed(4)}:{}))};
const rulesBrief=r=>r&&{ok:r.ok,frameFrom:r.frame&&r.frame.from,perimeter:+r.perimeter.toFixed(3),startTop:+r.startTop.toFixed(3),top:+r.top.toFixed(3),reach:Object.fromEntries(Object.entries(r.reach).map(([k,x])=>[k,+x.toFixed(3)])),sides:r.sides.length,fails:r.rows.filter(x=>!x.ok).map(x=>x.rule)};
// a mechanism's triangles as one coloured mesh (robot frame), redrawn only when its selection changes
function disposePreview(o){const geometries=new Set(),materials=new Set();o.traverse(n=>{if(n.geometry&&!(n.parent&&n.parent.type==='ArrowHelper'))geometries.add(n.geometry);for(const m of Array.isArray(n.material)?n.material:[n.material])if(m)materials.add(m);});for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}
// CAD exports split each assembly into many tiny material primitives. Join their preview buffers without welding or
// simplifying any surface; keep separate, shared-geometry pickers so clicks still find the original assembly part.
function mergePreview(parts){const count=parts.reduce((n,e)=>n+e.mesh.geometry.attributes.position.count,0),P=new Float32Array(count*3),N=new Float32Array(count*3),I=new Uint32Array(parts.reduce((n,e)=>n+e.n*3,0)),v=new THREE.Vector3(),normal=new THREE.Matrix3();let base=0,at=0;
  for(const e of parts){const o=e.mesh,g=o.geometry,A=g.attributes.position,B=g.attributes.normal,W=o.matrixWorld,q=A.normalized?(A.array instanceof Int16Array?32767:A.array instanceof Uint16Array?65535:A.array instanceof Int8Array?127:255):1,reverse=W.determinant()<0;normal.getNormalMatrix(W);
    for(let i=0;i<A.count;i++){v.set(A.getX(i)/q,A.getY(i)/q,A.getZ(i)/q).applyMatrix4(W);v.toArray(P,(base+i)*3);if(B){v.set(B.getX(i),B.getY(i),B.getZ(i)).applyNormalMatrix(normal);v.toArray(N,(base+i)*3);}}
    const ix=g.index;for(let t=0;t<e.n;t++){I[at++]=base+(ix?ix.getX(t*3):t*3);I[at++]=base+(ix?ix.getX(t*3+(reverse?2:1)):t*3+(reverse?2:1));I[at++]=base+(ix?ix.getX(t*3+(reverse?1:2)):t*3+(reverse?1:2));}base+=A.count;
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setIndex(new THREE.BufferAttribute(I,1));if(parts.some(e=>!e.mesh.geometry.attributes.normal))g.computeVertexNormals();return g;}
function overlay(m,i,M,key){if(m.ov&&m.ov.ver===m.ver&&m.ov.key===key)return m.ov.mesh;const P=[];const put=(c,t)=>{for(let j=0;j<3;j++){const k=c.ix[t*3+j]*3;P.push(c.V[k],c.V[k+1],c.V[k+2]);}};
  if(m.ov){if(m.ov.mesh.parent)m.ov.mesh.parent.remove(m.ov.mesh);disposePreview(m.ov.mesh);}
  for(const s of m.sel){if(s.k==='tris'){const c=trisOf(s.e,M,key);for(const t of s.tris)put(c,t);}else for(const e of meshesUnder(selRoot(s))){const c=trisOf(e,M,key),d=e.drop?new Set(e.drop):null;for(let t=0;t<e.n&&P.length<9e6;t++)if(!d||!d.has(t))put(c,t);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:MCOL[i%MCOL.length],transparent:true,opacity:m.id===E.act?0.85:0.6,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  mesh.matrixAutoUpdate=false;m.ov={ver:m.ver,key,mesh};return mesh;}
let previewFrame=null;
function schedulePreview(){if(previewFrame!==null)return;previewFrame=requestAnimationFrame(()=>{previewFrame=null;view3d();});}
// Reuse a tiny overlay across slider events. No CAD rebuild, export, calibration or new WebGL context is needed.
function valueGuides(){const v=E.vals;if(!v||E.step!==3)return null;
  let G=E.valueGuides;if(!G){G=E.valueGuides=new THREE.Group();G.name='import_value_guides';const mat=c=>new THREE.LineBasicMaterial({color:c,depthTest:false,transparent:true,opacity:.85});
    G.userData.hopper=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),mat(0x4ade80));
    G.userData.net=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),mat(0xffd21f));
    G.userData.exit=new THREE.Group();const dot=new THREE.Mesh(new THREE.SphereGeometry(.022,12,8),new THREE.MeshBasicMaterial({color:0x22d3ee,depthTest:false}));
    const cross=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.055,0,0),new THREE.Vector3(.055,0,0),new THREE.Vector3(0,-.055,0),new THREE.Vector3(0,.055,0),new THREE.Vector3(0,0,-.055),new THREE.Vector3(0,0,.055)]),mat(0x22d3ee));
    const arrow=new THREE.ArrowHelper(new THREE.Vector3(1,0,0),new THREE.Vector3(),.28,0x22d3ee,.06,.035);arrow.line.material.depthTest=arrow.cone.material.depthTest=false;
    G.userData.exit.add(dot,cross,arrow);G.userData.arrow=arrow;G.add(G.userData.hopper,G.userData.net,G.userData.exit);G.traverse(o=>o.renderOrder=20);
  }
  const k=E.draft&&!E.src?E.draft.kind:kind(),P=E.draft?.profile,T=E.mechs.find(m=>m.type==='turret'),tx=T?T.pivot[0]:P?.turret?.x||0,tz=T?T.pivot[2]:-(P?.turret?.y||0),exit=G.userData.exit;
  exit.position.set(k==='turret'?tx+v.shotX:v.shotX,v.shotZ,k==='turret'?tz:0);
  const angle=((P?.shot||ROBOTS[BASE[k]].shot).hoodMin||0)*DEG,dir=new THREE.Vector3((k==='turret'?1:-1)*Math.sin(angle),Math.cos(angle),0).normalize();G.userData.arrow.setDirection(dir);
  const H=G.userData.hopper;H.scale.set(v.hopLength,v.hopTop-v.hopFloor,v.hopWidth);H.position.set(v.hopCX,(v.hopTop+v.hopFloor)/2,-v.hopCY);
  const C=E.src&&E.hopperRegion,O=C&&(C.opening||C),travel=E.src?netTravel():P?.netZone?.slide||0,N=G.userData.net;
  N.visible=v.top==='net'||v.top==='flopper';
  // the net covers the whole open top: the hopper's net (out to the extended hopper) and the frame on every side (as the sim's netCover)
  {const cx=O?(O.x0+O.x1+travel)/2:v.hopCX+travel/2,cy=O?(O.y0+O.y1)/2:v.hopCY,F=E.M||P||{},fx=F.frameHX||0,fy=F.frameHY||0;
   const x0=Math.min(cx-v.netLength/2,-fx),x1=Math.max(cx+v.netLength/2,fx),y0=Math.min(cy-v.netWidth/2,-fy),y1=Math.max(cy+v.netWidth/2,fy);
   // but not over the shooter's opening: on the shooter's side the net ends at the hopper's own net edge
   const sx=exit.position.x,sy=-exit.position.z,nx0=cx-v.netLength/2,nx1=cx+v.netLength/2,ny0=cy-v.netWidth/2,ny1=cy+v.netWidth/2;let a0=x0,a1=x1,b0=y0,b1=y1;
   if(sx<nx0)a0=nx0;else if(sx>nx1)a1=nx1;else if(sy<ny0)b0=ny0;else if(sy>ny1)b1=ny1;
   N.scale.set(a1-a0,v.netHeight,b1-b0);N.position.set((a0+a1)/2,v.hopTop+v.netHeight/2,-(b0+b1)/2);}
  E.previewExit={x:exit.position.x,y:-exit.position.z,z:exit.position.y,direction:dir.toArray()};return G;
}
function view3d(){const cv=$('riCv');if(!cv||mScreen!=='rimport'||window.__noDraw)return;pvInit();
  if((E.step>=4||!E.src)&&E.draft&&ROBOTS[E.draft.key]&&PV.models[ROBOTS[E.draft.key].model]){const o=pvObj(E.draft.key),guides=valueGuides();if(o&&guides)o.add(guides);try{pvDraw(E.draft.key,cv,E.view.yaw);}finally{if(guides?.parent)guides.parent.remove(guides);}return;}
  if(!E.src){const g=cv.getContext('2d');g.fillStyle='#1b1d21';g.fillRect(0,0,cv.width,cv.height);g.fillStyle='#737d76';g.font='600 22px Barlow,Segoe UI,Arial,sans-serif';g.textAlign='center';g.fillText('Pick your robot CAD',cv.width/2,cv.height/2);return;}
  if(!V3){V3={scene:new THREE.Scene(),root:new THREE.Group(),marks:new THREE.Group(),guides:new THREE.Group()};V3.scene.background=new THREE.Color(0x1b1d21);V3.scene.add(new THREE.HemisphereLight(0xffffff,0x3a3a3a,1.6));const d=new THREE.DirectionalLight(0xffffff,1.6);d.position.set(2,4,3);V3.scene.add(d);const d2=new THREE.DirectionalLight(0xa8bcff,0.7);d2.position.set(-3,2,-2);V3.scene.add(d2);
    const grid=new THREE.GridHelper(2,20,0x44474e,0x2c2f34);V3.scene.add(grid);V3.scene.add(V3.root);V3.scene.add(V3.marks);V3.cam=new THREE.PerspectiveCamera(30,4/3,0.05,30);}
  if(V3.reg!==E.reg){for(const o of V3.root.children)if(o.userData.riMerged)o.geometry.dispose();for(const o of V3.picks||[])if(o.dispose)o.dispose();for(const m of V3.materials||[])m.dispose();V3.root.clear();V3.picks=[];V3.c2e=new Map();const mats=new Map(),matte=m=>{if(!mats.has(m)){const c=m&&m.color?m.color:new THREE.Color(0.6,0.6,0.6),t=m&&m.transparent,mat=new THREE.MeshLambertMaterial({color:c,transparent:!!t,opacity:t?Math.max(0.25,m.opacity):1,side:THREE.DoubleSide});
      mat.userData.riColor=m&&m.color?[m.color.r,m.color.g,m.color.b].map(v=>(+v).toFixed(2)).join(','):'';mat.userData.riAlpha=!!(t&&m.opacity<0.98);mat.userData.riOpacity=t?Math.max(0.25,m.opacity):1;mats.set(m,mat);}return mats.get(m);};
    const batches=new Map();for(const e of E.meshes){const o=e.mesh,mat=Array.isArray(o.material)?o.material.map(matte):matte(o.material),key=o.geometry.uuid+'|'+(Array.isArray(mat)?mat.map(m=>m.uuid).join(','):mat.uuid);let b=batches.get(key);if(!b)batches.set(key,b={geometry:o.geometry,material:mat,parts:[]});b.parts.push(e);}
    const display=new Map();for(const b of batches.values()){const mesh=new THREE.InstancedMesh(b.geometry,b.material,b.parts.length);b.parts.forEach((e,i)=>mesh.setMatrixAt(i,e.mesh.matrixWorld));mesh.instanceMatrix.needsUpdate=true;mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;V3.c2e.set(mesh,b.parts);V3.picks.push(mesh);
      if(Array.isArray(b.material)){V3.root.add(mesh);continue;}let L=display.get(b.material);if(!L)display.set(b.material,L=[]);for(const e of b.parts)L.push(e);}
    for(const [mat,parts] of display){const mesh=new THREE.Mesh(mergePreview(parts),mat);mesh.userData.riMerged=true;V3.root.add(mesh);}
    V3.materials=[...mats.values()];V3.reg=E.reg;V3.pickFrameKey=null;}
  for(const m of V3.materials)if(m&&m.userData&&m.userData.riColor){
    const clear=(E.vals&&E.vals.clear||[]).includes(m.userData.riColor),transparent=E.vals?clear:m.userData.riAlpha,opacity=transparent?(m.userData.riAlpha?m.userData.riOpacity:0.32):1;
    if(m.transparent!==transparent||m.opacity!==opacity){m.transparent=transparent;m.opacity=opacity;m.needsUpdate=true;}}
  V3.root.matrixAutoUpdate=false;V3.root.matrix.copy(frameMatrix());V3.root.updateMatrixWorld(true);
  const pickKey=frameKey(V3.root.matrix);if(V3.pickFrameKey!==pickKey){for(const o of V3.picks)if(!o.parent){o.matrix.copy(V3.root.matrix);o.updateMatrixWorld(true);}V3.pickFrameKey=pickKey;}
  const M=frameMatrix(),key=frameKey(M),previous=V3.marks.children.slice(),live=new Set();V3.marks.clear();
  // each mechanism in its colour, moved to its "try it" position; its hinge and axis
  if(E.step===2)E.mechs.forEach((m,i)=>{if(!m.sel.length)return;const o=overlay(m,i,M,key);o.matrix.copy(motion(m,m.tryV||0));o.material.opacity=m.id===E.act?0.85:0.6;V3.marks.add(o);live.add(o);});
  for(const o of previous)if(o!==V3.guides&&o!==V3.boxPrev&&o!==E.valueGuides&&!live.has(o)&&!E.mechs.some(m=>m.ov?.mesh===o))disposePreview(o);
  const R=E.M,guideKey=JSON.stringify([E.reg,key,E.step,E.act,['hx','hy','modX','modY','bumperBottom'].map(val),E.mechs.map(m=>[m.id,m.type,m.pivot])]);
  if(V3.guideKey!==guideKey){disposePreview(V3.guides);V3.guides.clear();
  for(const m of E.step===2?E.mechs:[]){const t=MT[m.type],s=new THREE.Mesh(new THREE.SphereGeometry(m.id===E.act?0.022:0.015,12,8),new THREE.MeshBasicMaterial({color:0xff5a5a,depthTest:false}));s.position.set(...m.pivot);s.renderOrder=9;V3.guides.add(s);
    if(m.id===E.act&&(t.move==='rot'||m.type==='turret')){const ax=new THREE.Vector3(t.axis==='x'?1:0,t.axis==='y'?1:0,t.axis==='z'?1:0),p=new THREE.Vector3(...m.pivot);
      const ln=new THREE.Line(new THREE.BufferGeometry().setFromPoints([p.clone().addScaledVector(ax,-0.25),p.clone().addScaledVector(ax,0.25)]),new THREE.LineBasicMaterial({color:0xff5a5a,depthTest:false}));ln.renderOrder=9;V3.guides.add(ln);}}
  if(R){const hx=val('hx')||R.hx,hy=val('hy')||R.hy;V3.guides.add(new THREE.ArrowHelper(new THREE.Vector3(1,0,0),new THREE.Vector3(hx,0.03,0),0.35,0xffd21f,0.1,0.06));
    const bx=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2*hx,0.1,2*hy)),new THREE.LineBasicMaterial({color:0xffd21f}));bx.position.y=0.05+((val('bumperBottom')||0.03));V3.guides.add(bx);
    const mx=val('modX'),my=val('modY');if(mx&&my)for(const [a,b] of [[1,1],[1,-1],[-1,1],[-1,-1]]){const c=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.01,24),new THREE.MeshBasicMaterial({color:0x4ade80}));c.position.set(a*mx,0.005,b*my);V3.guides.add(c);}}
    V3.guideKey=guideKey;
  }
  V3.marks.add(V3.guides);const values=valueGuides();if(values)V3.marks.add(values);
  if(V3.boxPrev)V3.marks.add(V3.boxPrev);
  const W=cv.width,H=cv.height,cam=V3.cam,ht=(R&&R.heightCAD)||0.5,rad=R?Math.hypot((val('hx')||R.hx)+0.4,val('hy')||R.hy,ht/2):0.8,d=rad/Math.sin(cam.fov*DEG/2)/E.view.zoom,cy=ht/2;
  cam.aspect=W/H;cam.position.set(Math.cos(E.view.yaw)*Math.cos(E.view.pitch)*d,cy+Math.sin(E.view.pitch)*d,Math.sin(E.view.yaw)*Math.cos(E.view.pitch)*d);cam.lookAt(0,cy,0);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  if(PV.r.domElement.width!==W||PV.r.domElement.height!==H)PV.r.setSize(W,H,false);PV.r.render(V3.scene,cam);const g=cv.getContext('2d');g.clearRect(0,0,W,H);g.drawImage(PV.r.domElement,0,0,W,H);}
// drag turns the view; a click (no drag) picks on the Mechanisms step; in Box mode a drag draws the box
function orbit(cv){let d=null,frame=null;const draw=()=>{if(frame!==null)return;frame=requestAnimationFrame(()=>{frame=null;view3d();});};const box=document.createElement('div');box.style.cssText='position:absolute;border:1px dashed #ffd21f;background:rgba(255,210,31,.08);pointer-events:none;display:none';cv.parentNode.appendChild(box);
  const ndc=(e)=>{const r=cv.getBoundingClientRect();return [((e.clientX-r.left)/r.width)*2-1,-(((e.clientY-r.top)/r.height)*2-1)];};
  cv.addEventListener('contextmenu',e=>{if(E.step===2)e.preventDefault();});
  // a box: the Box tool, or anytime by dragging with the right mouse button or with Ctrl held
  cv.addEventListener('pointerdown',e=>{d={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,n0:ndc(e),boxing:!E.busy&&E.step===2&&!!act()&&(E.pick.mode==='box'||e.button===2||e.ctrlKey||e.metaKey),t:0};cv.setPointerCapture(e.pointerId);});
  cv.addEventListener('pointermove',e=>{if(!d)return;
    if(d.boxing){const pr=cv.parentNode.getBoundingClientRect();Object.assign(box.style,{display:'block',left:(Math.min(d.x0,e.clientX)-pr.left)+'px',top:(Math.min(d.y0,e.clientY)-pr.top)+'px',width:Math.abs(e.clientX-d.x0)+'px',height:Math.abs(e.clientY-d.y0)+'px'});
      const now=performance.now();if(now-d.t>120&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)>6){d.t=now;boxPreview(boxParts(d.n0,ndc(e)),e.shiftKey||!!E.pick.out);}return;}
    E.view.yaw+=(e.clientX-d.x)*0.01;E.view.pitch=clamp(E.view.pitch+(e.clientY-d.y)*0.01,-0.2,1.4);d.x=e.clientX;d.y=e.clientY;draw();});
  const up=e=>{if(!d)return;const moved=Math.hypot(e.clientX-d.x0,e.clientY-d.y0);box.style.display='none';if(E.busy){d=null;return;}
    if(d.boxing&&moved>6)boxSelect(d.n0,ndc(e),e.shiftKey||!!E.pick.out);else{if(d.boxing)boxPreview(null);if(moved<5&&E.step===2&&e.button!==2)pickAt(...ndc(e),e.shiftKey);}d=null;};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',()=>{d=null;box.style.display='none';boxPreview(null);});
  cv.addEventListener('wheel',e=>{e.preventDefault();E.view.zoom=clamp(E.view.zoom*(e.deltaY<0?1.1:1/1.1),0.4,4);draw();},{passive:false});}

/* ---------------- processing: robot-frame triangles -> sim model (GLB) + profile ---------------- */
function agitationProfile(v){return {enabled:v.agitate!==false,delay:v.agitDelay??(kind()==='turret'?0:1.5),speed:v.agitSpeed??1,stroke:clamp((v.agitStroke??100)/100,0,1),pause:v.agitPause??0.05,repeat:!!v.agitRepeat,once:kind()==='turret'&&!v.agitRepeat,hopper:!!v.agitHopper};}   // once: a turret's pusher repeats unless set to Retract once
function applyInterior(P,v){const H=P.hop;if(!H||![v.hopLength,v.hopWidth,v.hopFloor,v.hopTop].every(Number.isFinite))return;
  const old={...H},cx=v.hopCX||0,cy=v.hopCY||0,l=clamp(v.hopLength,0.16,1.4),w=clamp(v.hopWidth,0.16,1.4),floor=clamp(v.hopFloor,0.05,1.2),top=Math.max(floor+0.15,v.hopTop);
  H.x0=r4(cx-l/2);H.x1=r4(cx+l/2);H.y0=r4(cy-w/2);H.y1=r4(cy+w/2);H.floor=r4(floor);H.top=r4(top);
  const mx=x=>H.x0+(x-old.x0)*l/Math.max(0.01,old.x1-old.x0),my=y=>H.y0+(y-old.y0)*w/Math.max(0.01,old.y1-old.y0);
  if(H.feed){H.feed.x=r4(mx(H.feed.x));H.feed.y=r4(my(H.feed.y));}
  // The 9995 back-wall route depends on its blue plate and small storage box. Imported interiors have their own
  // bounds and no inherited plate; their floor belt must reach the actual turret feeds directly.
  delete H.route;
  const feeds=new Set();if(P.turret&&P.turret.feed)feeds.add(P.turret.feed);for(const t of P.turrets||[])if(t.feed)feeds.add(t.feed);
  for(const f of feeds){f.x=r4(mx(f.x));f.y=r4(my(f.y));}
  if(H.ext){H.ext.from=r4(mx(H.ext.from));H.ext.floor=H.floor;}
  if(H.entry){H.entry.dx=-Math.min(0.10,l/3);H.entry.z=r4(Math.min(top-0.08,floor+0.16));}
  P.hopper={x0:H.x0,x1:H.x1,y0:H.y0,y1:H.y1,z0:H.floor,z1:H.top};
  const C=E.src&&E.hopperRegion;if(C){const O=C.opening||C,m=hopperMech(),slide=m?m.travel:0;
    P.netZone={x0:Math.max(H.x0,O.x0),x1:Math.min(H.x1,O.x1),y0:Math.max(H.y0,O.y0),y1:Math.min(H.y1,O.y1),rim:H.top,slide};
    if(H.ext){if(m)H.ext.len=slide;else delete H.ext;}}
  if(P.netZone)P.netZone.rim=H.top;
  delete P._base;delete P._slots;
}
// where each mechanism goes in the model. The sim's own code moves comp_0 / comp_1 / comp_2 and 'hood' (animateComps):
// turret shooter: comp_0 = the first turret, 'hood' = its hood, comp_1 = the first linear intake; chassis-aimed: comp_0 =
// the first hood, comp_1 = the first slapdown, comp_2 = the first hopper slide (reversed ones sit in a mirrored wrapper).
// Other turrets are tur_N with their hood tur_N_hood (stepShooters / riAnimate); everything else is mech_N (riAnimate).
function slots(k){const L=E.mechs.map(()=>null),tur=E.mechs.map((m,i)=>m.type==='turret'?i:-1).filter(i=>i>=0),first={};let g=0;
  E.mechs.forEach((m,i)=>{
    if(k==='turret'&&m.type==='turret'){const n=tur.indexOf(i);L[i]={name:n?'tur_'+n:'comp_0',parent:-1,turret:n};return;}
    if(k==='turret'&&m.type==='hood'){const p=hoodTurret(m,tur);if(p>=0&&!L.some(x=>x&&x.hoodOf===p)&&!E.mechs.slice(0,i).some((x,j)=>x.type==='hood'&&hoodTurret(x,tur)===p)){const n=tur.indexOf(p);L[i]={name:n?'tur_'+n+'_hood':'hood',parent:p,hoodOf:p,sign:m.flip?-1:1};return;}}
    const slot=k==='turret'?{slide:'comp_1'}[m.type]:{hood:'comp_0',slap:'comp_1',hopper:'comp_2'}[m.type];
    if(slot&&!first[slot]){first[slot]=1;L[i]={name:slot,parent:-1,mirror:!!m.flip,game:true};return;}
    L[i]={name:'mech_'+(g++),parent:-1,generic:true};});
  E.mechs.forEach((m,i)=>{const j=m.parent?E.mechs.findIndex(p=>p.id===m.parent):-1;if(L[i]&&L[i].parent<0&&j>=0&&j!==i)L[i].parent=j;});
  return L;}
// a hood's turret: the one it was found in (or picked), otherwise the nearest turret
function hoodTurret(m,tur){if(m.parent){const j=E.mechs.findIndex(x=>x.id===m.parent);if(tur.includes(j))return j;}
  let best=-1,bd=1e9;for(const j of tur){const p=E.mechs[j].pivot,d=Math.hypot(p[0]-m.pivot[0],p[2]-m.pivot[2]);if(d<bd){bd=d;best=j;}}return best;}
async function buildModel(budget){
  await yieldUI();const M=frameMatrix(),G=groups(owners(),M),S=slots(kind());await yieldUI();
  return processCAD('build',[{name:'fixed',records:G.fixed},...G.mech.map((records,owner)=>({name:'mech',owner,records}))],
    {budget:budget||TRI_BUDGET,maxTris:MAX_TRIS,slots:S,mechs:E.mechs.map(m=>({pivot:m.pivot,type:m.type})),clear:E.vals&&E.vals.clear||[],flopper:E.vals&&E.vals.top==='flopper'&&E.hopperRegion?{x0:E.hopperRegion.x0-0.06,x1:E.hopperRegion.x1+0.06,y0:E.hopperRegion.y0-0.06,y1:E.hopperRegion.y1+0.06,t:0.565}:null});}
// the sim profile: the built-in robot of the same type, with the measured size, the mechanisms and the person's values
function makeProfile(key,meas,S){const k=kind(),base=BASE[k],B=ROBOTS[base],T=JSON.parse(JSON.stringify(B,(key,value)=>key.startsWith('_')?undefined:value)),v=E.vals,m=Object.assign({},meas,E.over);
  delete T.netPlain;   // the base robot's hand-set net is not this robot's: an import's net covers its own open top
  for(const x of ['recolor','_hoodProf','_slapF','_slapAt','_slots','_base','_from']) delete T[x];if(T.hop){delete T.hop.ramp;delete T.hop.blocks;}
  const P=Object.assign(T,{key,name:v.name||'Robot',team:v.team||null,model:'draft:'+key,kind:k,mass:v.mass,moi:v.moi,cgH:v.cgH,
    height:m.heightCAD,heightCAD:m.heightCAD,belly:m.belly||0.03,bumperBottom:m.bumperBottom||0.03,modX:m.modX,modY:m.modY,hx:m.hx,hy:m.hy,frameHX:m.frameHX,frameHY:m.frameHY});
  if(v.finish)P.finish='real';else delete P.finish;P.nativeBumpers=true;   // the CAD's own bumpers and lettering (the fabric takes the alliance colour when it differs)
  // a closed hopper has no net (it would add height and capacity it does not have); the fuel inside stays under the robot's top
  if(v.closed||v.top==='open')P.noNet=true;else delete P.noNet;if(v.top==='open')P.openTop=true;else delete P.openTop;   // open: no net, nothing above the pile; a flopper holds fuel like a net
  if(v.top==='flopper'){const h=E.flopSolid!=null?E.flopSolid:E.flopTop!=null?E.flopTop:E.flopper&&E.hopperRegion?E.hopperRegion.solidTop:null;P.flopper=true;if(h>0.2)P.height=P.heightCAD=+Math.min(P.height,h).toFixed(4);}else delete P.flopper;
  if(v.top==='flopper'&&v.flopNet)P.flopperNet=true;else delete P.flopperNet;   // a net over the part the flopper leaves open (9128)
  if(P.hop&&m.heightCAD)P.hop.top=Math.min(P.hop.top,+(m.heightCAD-0.02).toFixed(3));
  applyInterior(P,v);P.agitation=agitationProfile(v);
  if(P.hop&&P.netZone){const H=P.hop,N=P.netZone,x0=N.x0!=null?N.x0:H.x0,x1=N.x1!=null?N.x1+(N.slide||0):H.x1,
      y0=N.y0!=null?N.y0:H.y0,y1=N.y1!=null?N.y1:H.y1,cx=(x0+x1)/2,cy=(y0+y1)/2;
    N.x0=+ (cx-v.netLength/2).toFixed(3);N.x1=+ (cx+v.netLength/2-(N.slide||0)).toFixed(3);N.y0=+ (cy-v.netWidth/2).toFixed(3);N.y1=+ (cy+v.netWidth/2).toFixed(3);}
  P.netHeight=v.netHeight;
  const dx=m.hx-B.hx;   // the intake sits at the bumper front: move the intake zone and outline with it
  if(P.intake){P.intake.rate=v.intakeRate;P.intake.zoneX0+=dx;P.intake.zoneX1+=dx;}if(P.app){if(P.app.front0!=null)P.app.front0+=dx;if(P.app.front!=null)P.app.front+=dx;}
  P.cap=Math.round(v.cap);if(P.hop)P.hop.belt=v.belt;
  const sh=P.shot;Object.assign(sh,{autoTune:true,rate:v.fireRate,fwAccel:v.fwAccel,idle:v.idle,hoodRate:v.hoodRate,hubMin:r4(v.hubMin+hubGap()),hubMax:r4(Math.max(v.hubMax,v.hubMin+0.5)+hubGap())});
  // how far the game mechanisms move: the first of each type
  const firstOf=t=>E.mechs.find((x,i)=>x.type===t&&S[i]&&!S[i].generic);
  const hd=k==='turret'?E.mechs.find((x,i)=>S[i]&&S[i].name==='hood'):firstOf('hood');if(hd)sh.hoodMax=+(sh.hoodMin+hd.travel).toFixed(2);
  if(k==='turret'){P.turret.muzzle=r4(v.shotX);const sl=firstOf('slide');if(sl){P.intake.reach=sl.travel;
    // an intake that slides out at an angle (down toward the floor, or up): the height it gains or loses at full extension,
    // from the two CAD poses (stowed -> extended), so the sim moves it along the same line
    {const mo=sl.poseMotion;if(mo&&mo.move==='lin'&&Number.isFinite(mo.dist)&&Math.abs(mo.dir[0])>0.2)P.intake.rise=r4(mo.dir[1]*mo.dist*(sl.travel/Math.max(1e-6,Math.abs(mo.dir[0])*mo.dist)));else delete P.intake.rise;}if(P.push)P.push.ext=sl.travel;if(P.hop&&P.hop.ext)P.hop.ext.len=sl.travel;if(P.netZone&&P.netZone.slide!=null)P.netZone.slide=sl.travel;}
    // every turret: its place, shooter height and feed point follow its axis (9995's shooter is 5.6 cm above its turret axis)
    const T0=B.turret,list=[];
    E.mechs.forEach((x,i)=>{if(x.type!=='turret'||!S[i])return;const p=x.pivot,n=S[i].turret,hood=E.mechs.findIndex((y,j)=>S[j]&&S[j].hoodOf===i);
      const primary=E.mechs.find(m=>m.type==='turret'),offset=Number.isFinite(v.shotZ)?v.shotZ-(primary?primary.pivot[1]:T0.z):B.shot.z-T0.z;
      const t=Object.assign({},T0,{x:r4(p[0]),y:r4(-p[2]),z:r4(p[1]),slew:v.turretRate*DEG,shotZ:r4(p[1]+offset),node:S[i].name,hood:hood>=0?S[hood].name:null,hoodSign:hood>=0?S[hood].sign:1});
      // its feed point: 9995's offset from its turret, turned toward the robot's centre line, kept inside the hopper
      if(P.hop&&P.hop.feed){const H=P.hop,dy=Math.abs(B.hop.feed.y-T0.y)*(t.y>0?-1:1);t.feed={x:r4(clamp(B.hop.feed.x+(t.x-T0.x),H.x0+0.05,H.x1-0.05)),y:r4(clamp(t.y+dy,H.y0+0.08,H.y1-0.08)),r:B.hop.feed.r};}
      list[n]=t;});
    for(const t of list)if(t)t.muzzle=r4(v.shotX);
    if(list[0]){Object.assign(P.turret,list[0]);sh.z=list[0].shotZ;if(list[0].feed)P.hop.feed=Object.assign({},list[0].feed);}else{P.turret.slew=v.turretRate*DEG;sh.z=r4(v.shotZ);}
    if(list.length>1)P.turrets=list;}
  else{const sp=firstOf('slap'),hp=firstOf('hopper');if(sp)P.intake.angle=sp.travel*DEG;if(hp){P.hopperSlide=hp.travel;if(P.hop&&P.hop.ext)P.hop.ext.len=hp.travel;}
    // 5829's hood pivot is (-0.2245, 0.4578) and its shot leaves 7.6 cm behind and 6.2 cm above it
    sh.x=r4(v.shotX);sh.z=r4(v.shotZ);if(P.dump){P.dump.x=sh.x;P.dump.z=sh.z;if(P.dump&&v.shotWidth)P.dump.lanes=lanesFor(+v.shotWidth,+v.shotY||0);}
}
  sh.tuneTravel=sh.hoodMax-sh.hoodMin;
  // everything else moves with the intake, the shooting hood or not at all
  const gen=[];E.mechs.forEach((x,i)=>{const s=S[i];if(!s||!s.generic)return;const t=MT[x.type];gen.push({n:s.name,move:t.move,axis:t.axis,travel:r4(t.move==='rot'?x.travel*DEG:x.travel),sign:(t.sign||1)*(x.flip?-1:1),drive:x.drive});});
  if(gen.length)P.mechs=gen;
  if(v.kickOut&&(P.mechs||[]).some(m=>m.drive==='intake'))P.intakeLatch=true;else delete P.intakeLatch;   // parts moved by the intake stay out once it has been out
  P.drive=driveSpec(v.drive);
  return P;}
/* ---------------- drafts ---------------- */
// Values-only edits reuse the processed geometry. Everything that changes its frame, ownership, hinges or materials
// belongs in this signature; preview angles and selection focus do not change the model at rest.
function buildSignature(){return JSON.stringify([E.reg,frameKey(frameMatrix()),kind(),E.over,(E.vals&&E.vals.clear||[]).slice().sort(),E.mechs.map(m=>[m.id,m.type,m.ver,m.pivot,m.travel,m.flip,m.parent,m.drive])]);}
function draftIndex(){try{return JSON.parse(localStorage.getItem(RI_KEYS.drafts)||'{}')||{};}catch(e){return {};}}
function saveIndex(ix){try{localStorage.setItem(RI_KEYS.drafts,JSON.stringify(ix));return true;}catch(e){status('Browser storage is full: delete a draft first.',true);return false;}}
async function saveDraft(){if(E.busy)return false;const v=E.vals||(E.vals=defaults());
  if(!/^\d{1,5}$/.test(v.team||'')){status('Enter your team number (digits only) before saving.',true);return false;}
  busy(true,'Building the robot model… (large CAD can take a minute)');
  try{if(!E.src){if(E.draft){await updateDraftValues();return true;}return false;}
    const key=E.key||('d'+Date.now().toString(36).slice(-6)+Math.floor(Math.random()*1296).toString(36));E.key=key;
    const signature=buildSignature(),out=E.built&&E.built.key===signature?E.built.out:await buildModel(TRI_BUDGET);
    const {glb,tris,meas,S}=out;if(glb.byteLength>MAX_GLB)throw new Error('the model is '+(glb.byteLength/1e6).toFixed(1)+' MB after panel-safe compression (limit 7 MB). Remove small CAD detail and try again.');
    E.built={key:signature,out};
    const profile=makeProfile(key,meas,S),base=BASE[kind()],info={num:v.team,name:v.name,loc:'Draft · not published',tags:tagsFor()},rules=rulesNow();
    if(rules)profile.rules=rulesBrief(rules);else delete profile.rules;
    status('Tuning the shooter for the selected scoring range…');await prepareImportedShooter(profile);
    const d={key,profile,info,base:{key:base,mass:ROBOTS[base].mass,moi:ROBOTS[base].moi},tris,size:glb.byteLength,at:Date.now(),sub:E.draft&&E.draft.sub||null,vals:Object.assign({},v),kind:kind(),rules:rulesStored(rules)};
    await riPut('glb','draft:'+key,glb);await riPut('drafts',key,d);
    const ix=draftIndex();ix[key]={profile,info,base:d.base,sub:d.sub,vals:d.vals,kind:d.kind,tris,size:d.size};if(!saveIndex(ix))return false;
    E.draft=d;await register(key,glb);status(`Saved <b>${h(v.name)}</b>: ${fmtTris(tris)} triangles, ${(glb.byteLength/1e6).toFixed(2)} MB. Test it, then submit it.`);return true;}
  catch(e){if(e.name!=='AbortError')console.warn(e);status(e.name==='AbortError'?h(e.message):'Could not build the robot: '+h(e.message||e),e.name!=='AbortError');return false;}
  finally{busy(false);}}
function tagsFor(){const k=kind(),n=E.mechs.filter(m=>m.type==='turret').length;return ['Imported',...(k==='turret'?[n>1?n+' turrets':'Turret']:['Aims with the chassis'])];}
// values-only edit of a reopened draft (its CAD is not kept): rebuild the profile around the stored model
async function updateDraftValues(){const d=E.draft,v=E.vals;const P=d.profile;
  Object.assign(P,{name:v.name,team:v.team,mass:v.mass,moi:v.moi,cgH:v.cgH,drive:driveSpec(v.drive)});if(v.finish)P.finish='real';else delete P.finish;if(v.kickOut&&(P.mechs||[]).some(m=>m.drive==='intake'))P.intakeLatch=true;else delete P.intakeLatch;if(v.closed||v.top==='open')P.noNet=true;else delete P.noNet;if(v.top==='open')P.openTop=true;else delete P.openTop;if(P.flopper&&v.top==='flopper'&&v.flopNet)P.flopperNet=true;else delete P.flopperNet;
  applyInterior(P,v);P.agitation=agitationProfile(v);
  if(P.kind!=='none'){if(P.intake)P.intake.rate=v.intakeRate;P.cap=Math.round(v.cap);if(P.hop)P.hop.belt=v.belt;P.netHeight=v.netHeight;
    if(P.netZone&&P.hop){const H=P.hop,N=P.netZone,x0=N.x0!=null?N.x0:H.x0,x1=N.x1!=null?N.x1+(N.slide||0):H.x1,y0=N.y0!=null?N.y0:H.y0,y1=N.y1!=null?N.y1:H.y1,cx=(x0+x1)/2,cy=(y0+y1)/2;
      N.x0=+(cx-v.netLength/2).toFixed(3);N.x1=+(cx+v.netLength/2-(N.slide||0)).toFixed(3);N.y0=+(cy-v.netWidth/2).toFixed(3);N.y1=+(cy+v.netWidth/2).toFixed(3);}
    const sh=P.shot;Object.assign(sh,{autoTune:true,rate:v.fireRate,fwAccel:v.fwAccel,idle:v.idle,hoodRate:v.hoodRate,hubMin:r4(v.hubMin+hubGap()),hubMax:r4(Math.max(v.hubMax,v.hubMin+0.5)+hubGap())});
    if(P.kind==='dumper'&&P.dump){sh.x=r4(v.shotX);sh.z=r4(v.shotZ);P.dump.x=sh.x;P.dump.z=sh.z;if(P.dump&&v.shotWidth)P.dump.lanes=lanesFor(+v.shotWidth,+v.shotY||0);}
    if(P.kind==='turret'){P.turret.muzzle=r4(v.shotX);for(const t of P.turrets||[])t.muzzle=r4(v.shotX);const dz=v.shotZ-sh.z;sh.z=v.shotZ;P.turret.slew=v.turretRate*DEG;if(P.turret.shotZ!=null)P.turret.shotZ=v.shotZ;for(const t of P.turrets||[]){t.slew=v.turretRate*DEG;if(t.shotZ!=null)t.shotZ+=dz;}}}
  await prepareImportedShooter(P);
  d.info.num=v.team;d.info.name=v.name;d.vals=Object.assign({},v);d.at=Date.now();await riPut('drafts',d.key,d);
  const ix=draftIndex();ix[d.key]=Object.assign(ix[d.key]||{},{profile:P,info:d.info,vals:d.vals});if(!saveIndex(ix))throw new Error('could not save the draft index');
  const buf=await riGet('glb','draft:'+d.key);await register(d.key,buf);status('Saved.');}
async function openDraft(key){const d=await riGet('drafts',key).catch(()=>null);if(!d){status('That draft is not in this browser any more.',true);return;}
  E.src=null;E.mechs=[];E.draft=d;E.key=key;E.kindSet=d.kind;E.vals=Object.assign(defaults(),d.vals);const buf=await riGet('glb','draft:'+key);await register(key,buf);if(d.sub&&d.sub.id)refreshStatus();go(3);}
/* a draft as one file (to keep, move to another browser, or attach to a bug report): the model and its settings. Never the
   submission (its upload key) */
const DRAFT_FILE='drivetrainer-draft';
const b64=buf=>{const u=new Uint8Array(buf);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s);};
const unb64=t=>{const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer;};
async function draftFile(key){const d=await riGet('drafts',key).catch(()=>null),glb=await riGet('glb','draft:'+key).catch(()=>null);if(!d||!glb)throw new Error('That draft is not in this browser any more.');
  const draft=Object.assign({},d,{sub:null,fromReview:undefined});return {format:DRAFT_FILE,v:1,at:Date.now(),draft,glb:b64(glb)};}
async function exportDraft(key){try{const f=await draftFile(key),n=(f.draft.info&&(f.draft.info.num+'-'+f.draft.info.name)||key).replace(/[^A-Za-z0-9_-]+/g,'-').slice(0,40);
    const url=URL.createObjectURL(new Blob([JSON.stringify(f)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=n+'.draft.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
    status('Exported <b>'+h(f.draft.info&&f.draft.info.name||key)+'</b> as '+h(n)+'.draft.json');}
  catch(e){status('Could not export the draft: '+h(e.message||e),true);}}
async function importDraft(file){try{if(file.size>12e6)throw new Error('the file is over 12 MB');const f=JSON.parse(await file.text());
    if(!f||f.format!==DRAFT_FILE||!f.draft||typeof f.glb!=='string')throw new Error('this is not a robot draft file from this page');
    const glb=unb64(f.glb);if(glb.byteLength>MAX_GLB)throw new Error('the model is over the size limit');await riParse(glb.slice(0));   // a model this page can load
    const j=f.draft,kind=['turret','dumper','none'].includes(j.kind)?j.kind:'dumper',key='d'+Date.now().toString(36).slice(-6)+Math.floor(Math.random()*1296).toString(36),base=BASE[kind]||BASE.dumper;
    const profile=Object.assign(sane(j.profile,0)||{},{kind}),info={num:clean(j.info&&j.info.num,8),name:clean(j.info&&j.info.name),loc:'Draft · not published',tags:((j.info&&j.info.tags)||['Imported']).map(t=>clean(t,24))};
    const d={key,profile,info,base:{key:base,mass:ROBOTS[base].mass,moi:ROBOTS[base].moi},tris:+j.tris||0,size:glb.byteLength,at:Date.now(),sub:null,vals:j.vals?sane(j.vals,0):null,kind};
    await riPut('glb','draft:'+key,glb);await riPut('drafts',key,d);const ix=draftIndex();ix[key]={profile,info,base:d.base,sub:null,vals:d.vals,kind,tris:d.tris,size:d.size};if(!saveIndex(ix))return;
    await drafts();render();status('Imported <b>'+h(info.name||key)+'</b> into your drafts.');return key;}
  catch(e){status('Could not import the draft: '+h(e.message||e),true);}}
window.__riDraftIO={draftFile,importDraft};
async function delDraft(key){const ix=draftIndex(),d=ix[key];if(d&&d.sub&&d.sub.id&&d.sub.status!=='approved')await fetch(netApi('robots?id='+d.sub.id+'&key='+encodeURIComponent(d.sub.upKey)),{method:'DELETE'}).catch(()=>{});
  delete ix[key];saveIndex(ix);await riDel('drafts',key).catch(()=>{});await riDel('glb','draft:'+key).catch(()=>{});
  if(rkey()===key)swapRobot((ROBOTS[key]&&ROBOTS[key]._from&&ROBOTS[key]._from.key)||'5829');unregister(key);if(E.key===key){E.draft=null;E.key=null;}render();}
// make a draft (or community robot) drivable: ROBOTS / RINFO entry, model in the preview cache, tile on the Robots screen
async function register(key,glb,extra){const d=E.draft&&E.draft.key===key?E.draft:null,P=JSON.parse(JSON.stringify(extra?extra.profile:d.profile));   // a copy: the sim adds its own caches to RP
  Object.assign(P,extra?{key,model:'comm:'+key,_community:true}:{key,model:'draft:'+key,_draft:true,_from:d.base});ROBOTS[key]=P;
  const I=extra?extra.info:d.info;RINFO[key]={num:clean(I.num,8),name:clean(I.name),loc:clean(I.loc||(extra?'Community robot':'Draft · not published'),60),tags:(I.tags||['Imported']).map(t=>clean(t,24))};
  if(!ROSTER.includes(key))ROSTER.splice(Math.max(0,ROSTER.indexOf('mk5n')),0,key);
  if(glb){const g=await riParse(glb.slice?glb.slice(0):glb);PV.models[P.model]=prepRobotModel(g.scene,P.model);}
  pvDrop(key);const gr=$('rGrid');if(gr)gr.innerHTML='';if(window.netRobotMenus)netRobotMenus();}
// a robot's preview leaves the shared preview scene too (a preview only dropped from PV.objs stayed in the scene, always
// visible, and was drawn into every robot tile)
function pvDrop(k){const o=PV.objs[k];if(o){if(o.parent)o.parent.remove(o);}delete PV.objs[k];}
function unregister(key){delete ROBOTS[key];delete RINFO[key];if(typeof robSel!=='undefined'&&robSel===key)robSel=rkey();   // the Robots screen's selected tile: not a robot that is gone
  const i=ROSTER.indexOf(key);if(i>=0)ROSTER.splice(i,1);pvDrop(key);const gr=$('rGrid');if(gr)gr.innerHTML='';}

/* ---------------- test drive ---------------- */
async function startTest(){if(E.busy)return;if(typeof netLive==='function'&&netLive()){status('Leave the online room to test a robot.',true);return;}
  const changed=E.vals&&E.draft&&JSON.stringify(E.vals)!==JSON.stringify(E.draft.vals),geometry=E.src&&E.draft&&(!E.built||E.built.key!==buildSignature());
  if((changed||geometry)&&!(await saveDraft()))return;const d=E.draft;if(!d)return;
  if(!E.prev&&!(RP._draft||RP._community))E.prev=rkey();
  status(`<span class="netwait"><span class="spin"></span>Loading ${h(d.info.name)}…</span>`);
  return new Promise(resolve=>swapRobot(d.key,()=>{E.testing=true;startFromMenu('free');if(typeof preloadFuel==='function')preloadFuel(Math.min(RP.cap||8,40));$('riBarName').textContent=d.info.num+' · '+d.info.name;$('riBar').hidden=false;resolve();}));}
// back from a test drive to the editor (the draft stays the robot until you leave the editor)
function endTest(toEditor){E.testing=false;$('riBar').hidden=true;if(toEditor){if(E.review&&E.draft&&E.draft.key===E.review.id){reviewToDraft();return;}lastScr='test';openMenu();nav('rimport');go(E.draft?4:E.step);}}
/* a review link opened on any computer: its robot becomes a draft in this browser (the model and every value, from the
   server), opened in the editor to change, test and submit as a new submission. The original submission is untouched */
async function reviewToDraft(){const R=E.review;lastScr='test';openMenu();nav('rimport');busy(true,'Copying the robot into the editor…');
  try{const r=await fetch(netApi('robots?model='+R.id+'&t='+encodeURIComponent(R.t)));if(!r.ok)throw new Error('model: HTTP '+r.status);const glb=await r.arrayBuffer();
    const j=R.j,kind=['turret','dumper','none'].includes(j.kind)?j.kind:'dumper',key='d'+Date.now().toString(36).slice(-6)+Math.floor(Math.random()*1296).toString(36);
    const profile=Object.assign(sane(j.profile,0)||{},{team:clean(j.team,5),name:clean(j.name),kind}),base=BASE[kind]||BASE.dumper,
      info={num:clean(j.team,5),name:clean(j.name),loc:'Draft · not published',tags:((j.info&&j.info.tags)||['Imported']).map(t=>clean(t,24))};
    const d={key,profile,info,base:{key:base,mass:ROBOTS[base].mass,moi:ROBOTS[base].moi},tris:+j.tris||0,size:glb.byteLength,at:Date.now(),sub:null,vals:null,kind,fromReview:R.id};
    await riPut('glb','draft:'+key,glb);await riPut('drafts',key,d);const ix=draftIndex();ix[key]={profile,info,base:d.base,sub:null,vals:null,kind,tris:d.tris,size:d.size};saveIndex(ix);
    E.review=null;busy(false);await openDraft(key);status(`Copied <b>${h(info.name)}</b> into a draft in this browser. Change it, test it, then submit it.`);}
  catch(e){console.warn(e);busy(false);status('Could not copy the robot: '+h(e.message||e),true);}}
// leaving the editor puts the robot you had back (a draft is only driven while testing it)
function restore(){if(E.testing)return;if(RP&&RP._draft&&E.prev&&ROBOTS[E.prev]){const k=E.prev;E.prev=null;swapRobot(k);}}

/* ---------------- submit ---------------- */
function pubProfile(P){return JSON.parse(JSON.stringify(P,(key,value)=>key.startsWith('_')||key==='model'||key==='key'||key==='recolor'?undefined:value));}
async function submit(){const d=E.draft;if(!d||E.busy)return;const by=clean(($('riBy')||{}).value||S.driverName||'',20);
  if(!by){status('Enter your name so the owner knows who sent it.',true);return;}
  busy(true,'Uploading…');
  try{if(d.sub&&!['rejected','removed'].includes(d.sub.status)){
      // The previous PUT may have reached the server even if its answer was lost. Check before sending it again.
      const r=await fetch(netApi('robots?status='+d.sub.id+'&key='+encodeURIComponent(d.sub.upKey))),j=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(j.error||('HTTP '+r.status));d.sub.status=j.status;d.sub.why=j.why||'';await saveSub(d);
      if(j.status==='pending'||j.status==='approved'){status(j.status==='approved'?'Approved. Everyone can drive it.':'Sent. Waiting for approval.');return;}}
    if(!d.sub||['rejected','removed'].includes(d.sub.status)){
      const r=await fetch(netApi('robots'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({team:d.info.num,name:d.info.name,by,kind:d.kind,profile:pubProfile(d.profile),info:{num:d.info.num,name:d.info.name,loc:'Team '+d.info.num,tags:d.info.tags},size:d.size,tris:d.tris})});
      const j=await r.json().catch(()=>({}));if(!r.ok||!j.id||!j.upKey)throw new Error(j.error||('HTTP '+r.status));
      d.sub={id:j.id,upKey:j.upKey,status:'uploading'};}
    // Persist the upload key before the model leaves this page, so a retry or reload can resume the same submission.
    await saveSub(d);
    const glb=await riGet('glb','draft:'+d.key);if(!glb)throw new Error('The robot model is not in this browser. Save the draft again.');
    const r2=await fetch(netApi('robots?id='+d.sub.id+'&key='+encodeURIComponent(d.sub.upKey)),{method:'PUT',headers:{'Content-Type':'application/octet-stream'},body:glb});
    const j2=await r2.json().catch(()=>({}));if(!r2.ok)throw new Error(j2.error||('HTTP '+r2.status));
    d.sub.status='pending';d.sub.why='';await saveSub(d);status('Sent. The owner will test and approve it; this page shows the answer.');}
  catch(e){status('Could not submit: '+h(e.message||e),true);}finally{busy(false);render();}}
async function saveSub(d){await riPut('drafts',d.key,d);const ix=draftIndex();if(ix[d.key]){ix[d.key].sub=d.sub;saveIndex(ix);}}
async function refreshStatus(){const d=E.draft;if(!d||!d.sub||!d.sub.id)return;
  try{const r=await fetch(netApi('robots?status='+d.sub.id+'&key='+encodeURIComponent(d.sub.upKey)));if(!r.ok)return;const j=await r.json();if(d.sub.status!==j.status)commAt=0;   // a changed approval must refresh the next robot picker, even inside its normal cache interval
    d.sub.status=j.status;d.sub.why=j.why||'';await saveSub(d);if(mScreen==='rimport')render();}catch(e){}}
async function withdraw(){const d=E.draft;if(!d||!d.sub||E.busy)return;busy(true,'Withdrawing…');
  try{const r=await fetch(netApi('robots?id='+d.sub.id+'&key='+encodeURIComponent(d.sub.upKey)),{method:'DELETE'});if(!r.ok&&r.status!==404)throw new Error('HTTP '+r.status);
    d.sub=null;await saveSub(d);status('Withdrawn.');}catch(e){status('Could not withdraw: '+h(e.message||e),true);}finally{busy(false);render();}}

/* ---------------- community robots (approved) ---------------- */
// numbers, short strings and small nested objects/arrays only (the server cleans them too)
function sane(o,d){if(d>5)return undefined;if(typeof o==='number')return isFinite(o)&&Math.abs(o)<=1e5?o:undefined;if(typeof o==='boolean')return o;if(typeof o==='string')return clean(o,24);
  if(Array.isArray(o))return o.slice(0,64).map(x=>sane(x,d+1)).filter(x=>x!==undefined);
  if(o&&typeof o==='object'){const r={};for(const k of Object.keys(o).slice(0,80)){if(!/^[A-Za-z][\w]{0,23}$/.test(k))continue;const v=sane(o[k],d+1);if(v!==undefined)r[k]=v;}return r;}return undefined;}
let commAt=0,commBusy=null;
const COMM_LOADS=new Map(),sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* Every approved community robot is loaded when the site opens (owner, 2026-11-14), so its preview is ready on the Robots
   screen and a room never has to send its model from one driver to another: each browser has it (IndexedDB after the first
   visit, else the robots API). One model at a time, so the loads do not all compete with the game. It used to load only
   when the Robots screen was open (60 s apart), give the list 5 s, fetch every model at once with no retry, and keep a
   cached model that would not parse forever: a preview stuck on "Loading 3D preview" until the page was reloaded. */
async function commBytes(id,fresh){const key='comm:'+id;let b=fresh?null:await riGet('glb',key).catch(()=>null);if(b)return b;
  const ac=new AbortController(),t=setTimeout(()=>ac.abort(),60000);try{const r=await fetch(netApi('robots?model='+id),{signal:ac.signal});if(!r.ok)throw new Error('HTTP '+r.status);b=await r.arrayBuffer();}finally{clearTimeout(t);}
  await riPut('glb',key,b).catch(()=>{});try{const c=JSON.parse(localStorage.getItem(RI_KEYS.community)||'{}')||{};c.cached=[...new Set([...(c.cached||[]),id])];localStorage.setItem(RI_KEYS.community,JSON.stringify(c));}catch(e){}return b;}
// the model of community robot id, ready in PV.models (three tries; a retry downloads it again instead of using the saved copy)
window.commModel=function(id){const key='comm:'+id;if(PV.models[key])return Promise.resolve(PV.models[key]);if(COMM_LOADS.has(id))return COMM_LOADS.get(id);
  const task=(async()=>{let last=null;for(let i=0;i<3;i++){try{const g=await riParse(await commBytes(id,i>0));window.__assets[key]='ok';return PV.models[key]=prepRobotModel(g.scene,key);}
    catch(e){last=e;if(i<2)await sleep(1500*(i+1));}}window.__assets[key]='error';throw last;})();
  COMM_LOADS.set(id,task);task.then(()=>COMM_LOADS.delete(id),()=>COMM_LOADS.delete(id));return task;};
function commCached(){try{const c=JSON.parse(localStorage.getItem(RI_KEYS.community)||'{}')||{};return Array.isArray(c.robots)?c.robots:[];}catch(e){return [];}}
// the approved list (the server's, else the one saved by the last visit), every robot registered, then the models one by one
async function community(){if(commBusy)return commBusy;if(Date.now()-commAt<60000)return;commAt=Date.now();
  commBusy=(async()=>{let list=null;
    try{const ac=new AbortController(),t=setTimeout(()=>ac.abort(),15000);const r=await fetch(netApi('robots'),{signal:ac.signal});clearTimeout(t);if(r.ok){const j=await r.json();
      list=(j.robots||[]).filter(x=>x&&/^c[0-9a-f]{8}$/.test(x.id)&&['turret','dumper','none'].includes(x.kind)&&x.profile).slice(0,60)
        .map(x=>({id:x.id,team:clean(x.team,5),name:clean(x.name),kind:x.kind,profile:sane(x.profile,0),info:sane(x.info||{},0)}));
      const old=JSON.parse(localStorage.getItem(RI_KEYS.community)||'{}')||{};try{localStorage.setItem(RI_KEYS.community,JSON.stringify({robots:list,at:Date.now(),cached:(old.cached||[]).filter(id=>list.some(x=>x.id===id))}));}catch(e){}}}catch(e){}
    const fresh=!!list;if(!list){list=commCached().filter(x=>x&&/^c[0-9a-f]{8}$/.test(x.id)&&x.profile);commAt=Date.now()-50000;}   // offline or slow: the saved list now, the server again in 10 s
    let changed=false;
    for(const x of list){const prof=Object.assign(JSON.parse(JSON.stringify(x.profile)),{team:x.team,name:x.name,kind:x.kind}),cur=ROBOTS[x.id];
      if(cur&&!cur._community)continue;
      // registered again only when the server's profile changed (re-registering every minute replaced the robot and cleared its preview)
      const sig=JSON.stringify(prof);if(cur&&cur._commSig===sig&&ROSTER.includes(x.id))continue;
      await register(x.id,null,{profile:prof,info:{num:(x.info||{}).num||x.team,name:(x.info||{}).name||x.name,loc:'Community robot · team '+x.team,tags:(x.info||{}).tags||['Community']}});
      ROBOTS[x.id]._commSig=sig;changed=true;}
    if(fresh)for(const k of Object.keys(ROBOTS))if(ROBOTS[k]._community&&!list.some(x=>x.id===k)&&k!==rkey()&&!(typeof SPLIT!=='undefined'&&SPLIT&&SPLIT.c.some(c=>c.S.robot===k))&&!(window.RI_REVIEW&&RI_REVIEW.id===k)){unregister(k);changed=true;}
    hidePublishedDrafts(list.map(x=>x.id));
    if(window.netRobotMenus)netRobotMenus();if(changed&&mScreen==='robots')syncMenu();
    // (2026-11-27) the approved robots' models are no longer all loaded when the site opens (three of them were 8.7 MB on a
    // first visit, and parsed on every visit): each loads when it is shown or driven (the robot picker, a room, a replay)
  })().finally(()=>{commBusy=null;});return commBusy;}
window.communityRefresh=()=>{commAt=0;return community();};
// once the site has loaded (the loading screen waits for the roster only), then every 10 minutes for newly approved robots
{const boot=setInterval(()=>{if(typeof LD!=='undefined'&&LD.done){clearInterval(boot);community();setInterval(()=>{commAt=0;community();},600000);}},500);}
// drafts already in this browser join the Robots screen (models from IndexedDB)
// a draft whose submission the owner approved is listed once, as the published robot (the draft stays in the editor)
function publishedIds(){try{const c=JSON.parse(localStorage.getItem(RI_KEYS.community)||'{}')||{};return (c.robots||[]).map(r=>r.id);}catch(e){return [];}}
function hidePublishedDrafts(ids){const ix=draftIndex();for(const k of Object.keys(ix)){const d=ix[k];if(!(d&&d.sub&&ids.includes(d.sub.id)&&ROSTER.includes(k)))continue;
    // the draft is the robot in use: switch to the published robot, then drop the draft from the list (it was listed twice);
    // not while the editor is open, in an online room, or before the published robot is registered (a finished test drive
    // leaves the testing flag on while the draft stays in use, so that flag is not a reason)
    if(rkey()===k){const id=d.sub.id;if(!ROBOTS[id]||lastScr==='rimport'||(typeof netLive==='function'&&netLive())||hidePublishedDrafts.busy)continue;
      hidePublishedDrafts.busy=true;setTimeout(()=>{hidePublishedDrafts.busy=false;},15000);swapRobot(id,()=>{hidePublishedDrafts.busy=false;if(ROSTER.includes(k)&&rkey()!==k)unregister(k);if(mScreen==='robots')syncMenu();});continue;}
    unregister(k);}}
async function drafts(){const ix=draftIndex(),pub=publishedIds();for(const k of Object.keys(ix)){if(ROSTER.includes(k)&&PV.models['draft:'+k])continue;const d=ix[k];if(d&&d.sub&&pub.includes(d.sub.id))continue;
  ROBOTS[k]=Object.assign(JSON.parse(JSON.stringify(d.profile)),{key:k,model:'draft:'+k,_draft:true,_from:d.base});RINFO[k]={num:clean(d.info.num,8),name:clean(d.info.name),loc:'Draft · not published',tags:(d.info.tags||['Imported']).map(t=>clean(t,24))};
  if(!ROSTER.includes(k))ROSTER.splice(Math.max(0,ROSTER.indexOf('mk5n')),0,k);loadRobotGLB('draft:'+k,g=>{PV.models['draft:'+k]=prepRobotModel(g.scene,'draft:'+k);if(mScreen==='robots'){pvDrop(k);}});}
  const gr=$('rGrid');if(gr)gr.innerHTML='';}

/* ---------------- hooks from the sim ---------------- */
let lastScr='home';
window.riNav=function(scr){buildScreen();const prev=lastScr;lastScr=scr;   // set first: the Robots screen's list refresh checks which screen is open
  if(prev==='rimport'&&scr!=='rimport'&&E.processorCancel)E.processorCancel();
  if(prev==='rimport'&&scr!=='rimport'&&!E.testing&&!['online','multi'].includes(scr))restore();
  if(scr==='online'||scr==='multi')community();
  if(scr==='robots'){drafts();hidePublishedDrafts(publishedIds());community();   // the published list saved by the last refresh: community() itself runs at most once a minute
    const k=document.querySelector('#scr-robots .mlab kbd');if(k)k.textContent=ROSTER.length;}
  if(scr==='rimport'){render();if(E.draft&&E.draft.sub)refreshStatus();}};
// the test bar only shows while the draft is being driven
setInterval(()=>{if(E.testing&&(!RP||!(RP._draft||RP._community))){E.testing=false;const b=$('riBar');if(b)b.hidden=true;}},500);
// while testing, the bar says what the shooter is doing: the fuel on board, and while shoot is held why it is not firing
setInterval(()=>{const el=$('riBarShot');if(!el||!E.testing||typeof RS==='undefined')return;const why=RS.shot&&RS.shot.why,empty=!RS.held&&!(RS.feedQ&&RS.feedQ.length);
  const t=!RS.shoot?`Fuel ${RS.held}/${RP.cap||0}`:empty?'Hopper empty: Load fuel, or intake some':why?'Not shooting: '+why:'Shooting';
  if(el.textContent!==t){el.textContent=t;el.className=RS.shoot&&t!=='Shooting'?'warn':'';}},200);
// boot: a draft (or uncached community robot) is never the boot robot; robot_import.js swapped it, put the mass back
if(S._riReset){delete S._riReset;S.mass=RP.mass;S.moi=RP.moi;saveS();sizeBot(player);}
// the editor screen and the Robots screen's Import button exist from the start (the sim's first nav ran before this script)
buildScreen();
// the owner's review link: ?robotReview=<id>&t=<token> loads that robot (even pending) straight into a test drive
{const q=new URLSearchParams(location.search),id=q.get('robotReview'),t=q.get('t');
  if(id&&/^c[0-9a-f]{8}$/.test(id)&&t){window.RI_REVIEW={id,t};(async()=>{try{const r=await fetch(netApi('robots?review='+id+'&t='+encodeURIComponent(t)));if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
    buildScreen();await register(id,null,{profile:Object.assign(sane(j.profile,0),{team:clean(j.team,5),name:clean(j.name),kind:j.kind}),info:Object.assign({num:j.team,name:j.name},sane(j.info||{},0),{loc:'Review · '+(j.status||'')})});
    loadRobotGLB('comm:'+id,g=>{PV.models['comm:'+id]=prepRobotModel(g.scene,'comm:'+id);E.draft={key:id,info:{num:clean(j.team,5),name:clean(j.name)}};E.review={id,t,j};startTest();});}catch(e){console.warn('robot review',e);}})();}}
/* ---------------- moving the extra turrets and the other mechanisms in the sim (animateComps calls this) ---------------- */
// RP.turrets[i>0]: tur_i turns with that turret, tur_i_hood tilts with its hood (state in RS.tur, see stepShooters);
// RP.mechs: mech_N turns or slides with the intake deploy, the shooting hood, or not at all
window.riAnimate=function(mesh){const P=RP;if(!P||(!P.mechs&&!P.turrets))return;
  let C=mesh.userData.riN;if(!C){C=mesh.userData.riN={};mesh.traverse(o=>{if(/^(mech_\d+|tur_\d+(_hood)?)$/.test(o.name))C[o.name]={node:o,pos:o.position.clone(),rot:o.rotation.clone()};});}
  const sh=P.shot||{},u={intake:P.kind==='turret'?clamp(RS.slide||0,0,1):clamp(RS.deploy||0,0,1),shoot:clamp(RS.hood||0,0,1),block:clamp(RS.block||0,0,1),static:0};
  if(P.intakeLatch)u.intake=RS.intakeOut=Math.max(RS.intakeOut||0,u.intake);   // kicker bars and the like: out once the intake has been out, until the match is reset (resetMech)
  for(const m of P.mechs||[]){const c=C[m.n];if(!c)continue;const k=(u[m.drive]||0)*m.travel*(m.sign||1);
    if(m.move==='rot'){c.node.rotation.copy(c.rot);c.node.rotation[m.axis]+=k;}else{c.node.position.copy(c.pos);c.node.position[m.axis]+=k;}}
  (P.turrets||[]).forEach((T,i)=>{if(!i)return;const st=RS.tur&&RS.tur[i-1],c=C['tur_'+i],hc=C['tur_'+i+'_hood'];
    if(c)c.node.rotation.y=st?st.turret:0;if(hc)hc.node.rotation.z=(T.hoodSign||1)*(((st?st.hoodDeg:sh.hoodMin)||sh.hoodMin)-sh.hoodMin)*DEG;});};
window.__ri={partRecords:r=>partRecords(r),reframe:()=>reframe(),records:()=>{const g=groups(owners(),frameMatrix());return {fixed:g.fixed,mech:g.mech};},E,netLimits,autoNet,shooterExit,hopperMech,addPose,motion,parseGLB,topCover,buildModel,makeProfile,saveDraft,startTest,endTest,register,readFiles,go,addMech,pickAt,grow,boxSelect,addPartFile,kind,owners,view3d,undo,boxParts,boxPreview};
})();
