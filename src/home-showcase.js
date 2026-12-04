/* Static presentation field only. No gameplay robot, physics or field material is changed. */
const showcaseCanvas=document.getElementById('homeShowcase');
document.getElementById('showcaseRobot')?.remove();
document.querySelector('.showcase-info')?.remove();
document.body.appendChild(showcaseCanvas);
const menuForcedColors=matchMedia('(forced-colors: active)');
const showcase={renderer:null,scene:null,camera:null,field:null,ready:false,width:0,height:0,dirty:true,raf:0,phase:'field',stats:{renders:0,fieldRenders:0,robotRenders:0,coveredMainRendersSkipped:0}};
const showcaseScreens=['home','solo','multiplayer','robot','leader','replays','drills','autos','rimport','news','rules','robots'];
function sceneWanted(){return (menuOpen&&showcaseScreens.includes(mScreen))||settingsOpen();}
function showcaseVisible(){return sceneWanted()&&!document.hidden&&!helpOpen&&!planOpen&&!menuForcedColors.matches&&document.getElementById('nameDlg').hidden;}
function initShowcase(){
 if(showcase.renderer)return;
 const view=new THREE.WebGLRenderer({canvas:showcaseCanvas,antialias:true,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:true});
 view.outputEncoding=THREE.sRGBEncoding;view.toneMapping=THREE.ACESFilmicToneMapping;view.toneMappingExposure=.85;
 const world=new THREE.Scene();world.background=new THREE.Color(0x17191e);
 world.add(new THREE.HemisphereLight(0xffffff,0x202532,.38));
 const light=new THREE.DirectionalLight(0xffffff,.9);light.position.set(-3,12,-6);world.add(light);
 const fill=new THREE.DirectionalLight(0xd9e0ed,.22);fill.position.set(6,5,4);world.add(fill);
 // The surrounding floor is a neutral backdrop, not another brightly lit field surface.
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(80,80),new THREE.MeshBasicMaterial({color:new THREE.Color(0x17191e).convertSRGBToLinear(),toneMapped:false}));floor.rotation.x=-Math.PI/2;floor.position.y=-.04;world.add(floor);
 Object.assign(showcase,{renderer:view,scene:world,camera:new THREE.PerspectiveCamera(40,1,.1,150)});
}
function addMenuHubLights(){
 let count=0;
 for(const hub of HUBLIGHTS){
  const color=hub.al==='blue'?0x287bff:0xff3939;
  const material=new THREE.MeshBasicMaterial({color:new THREE.Color(color).convertSRGBToLinear(),toneMapped:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  for(const panel of hub.panels){
   // Reuse immutable CAD diffuser geometry; material and transform belong to this scene.
   panel.updateWorldMatrix(true,false);
   const copy=new THREE.Mesh(panel.geometry,material);panel.matrixWorld.decompose(copy.position,copy.quaternion,copy.scale);
   copy.name='Menu '+hub.al+' hub light';copy.renderOrder=1;showcase.scene.add(copy);count++;
  }
  const light=new THREE.PointLight(color,.9,3.8,2);light.position.copy(fp(hub.h.x,hub.h.y,1.5));showcase.scene.add(light);
 }
 showcase.stats.hubLightPanels=count;
}
function addShowcaseField(){
 if(showcase.field||!FIELD3D)return;
 // the repairs (tag caps, net holders, trench panels) are REBUILT's; the 2025 CAD is used as it is (REEFSCAPE backdrop, U29)
 const cleaned=FM==='reefscape'?{field:FIELD3D.clone(true),stats:{}}:makeMenuField(FIELD3D),field=cleaned.field,materialClones=new Map();
 const holders=FM==='reefscape'?{}:repairMenuNetHolders(field),tags=FM==='reefscape'?{}:fillMenuTagHolders(field);
 Object.assign(showcase.stats,cleaned.stats,holders,tags);
 const cloneMaterial=material=>{
  if(!materialClones.has(material)){const copy=material.clone();copy.onBeforeCompile=()=>{};copy.customProgramCacheKey=()=> 'menu-snapshot';materialClones.set(material,copy);}
  return materialClones.get(material);
 };
 // (REEFSCAPE keeps its own materials: their compile hooks do not survive the snapshot clone, the 2025 capture came out blank)
 const prepare=root=>{root.visible=true;root.traverse(mesh=>{if(!mesh.isMesh)return;if(FM!=='reefscape')mesh.material=Array.isArray(mesh.material)?mesh.material.map(cloneMaterial):cloneMaterial(mesh.material);mesh.castShadow=false;mesh.receiveShadow=false;});return root;};
 prepare(field);
 // Retain alliance color under the menu's lighting instead of washing the CAD plastics out.
 const coloredMaterials=new Set();
 if(FM!=='reefscape')field.traverse(mesh=>{if(!mesh.isMesh)return;for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
  if(!material||coloredMaterials.has(material))continue;
  const color=material.name==='c_0_0_100'?0x194fcb:material.name==='c_100_0_0'?0xd12b3a:null;
  if(color!==null){material.color.set(color).convertSRGBToLinear();material.roughness=.85;material.metalness=0;coloredMaterials.add(material);}
 }});
 showcase.scene.add(field);
 if(window.CARPET)showcase.scene.add(prepare(window.CARPET.clone(true)));
 // The authoring scene contains the field only: never clone the surrounding
 // arena, spectators, officials, drapes, stands or lighting rig.
 showcase.stats.venueObjects=0;
 let fieldObjects=0;field.traverse(()=>fieldObjects++);showcase.stats.fieldObjects=fieldObjects;
 showcase.field=field;
 addMenuHubLights();showcase.dirty=true;
}
function frameAuthoringField(width,height){
 frameStableShowcaseCamera({camera:showcase.camera,width,height});
 // Fit the actual prepared geometry instead of a tall imaginary box around
 // every perimeter corner. This scan runs only in the authoring capture build.
 showcase.field.updateMatrixWorld(true);
 const point=new THREE.Vector3();let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,vertices=0;
 showcase.field.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.visible)return;
  const position=mesh.geometry.attributes.position;if(!position)return;
  const index=mesh.geometry.index,count=index?index.count:position.count;
  const divisor=position.normalized?({Int8Array:127,Uint8Array:255,Int16Array:32767,Uint16Array:65535}[position.array.constructor.name]||1):1;
  for(let i=0;i<count;i++){
   const vertex=index?index.getX(i):i;
   point.set(position.getX(vertex)/divisor,position.getY(vertex)/divisor,position.getZ(vertex)/divisor).applyMatrix4(mesh.matrixWorld).project(showcase.camera);
   minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);minY=Math.min(minY,point.y);maxY=Math.max(maxY,point.y);vertices++;
  }
 });
 const extent=Math.max((maxX-minX)/2,(maxY-minY)/2),scale=extent*1.045;
 if(scale>0&&Number.isFinite(scale)){
  showcase.camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(showcase.camera.fov/2))*scale));
  showcase.camera.updateProjectionMatrix();
  showcase.camera.projectionMatrix.elements[8]+=(minX+maxX)/2/scale;
  showcase.camera.projectionMatrix.elements[9]+=(minY+maxY)/2/scale;
  showcase.camera.projectionMatrixInverse.copy(showcase.camera.projectionMatrix).invert();
 }
 Object.assign(showcase.stats,{framingVertices:vertices,framingMargin:1.045});
}
function resizeShowcase(){
 const w=innerWidth,h=innerHeight;if(w===showcase.width&&h===showcase.height)return;
 showcase.width=w;showcase.height=h;showcase.renderer.setPixelRatio(Math.min(1,1600/w));showcase.renderer.setSize(w,h,false);showcaseCanvas.style.height=h+'px';
 frameAuthoringField(w,h);showcase.dirty=true;
}
function drawShowcase(now=performance.now(),force=false){
 if(!showcaseVisible()||!LD.done)return;
 try{
  initShowcase();addShowcaseField();if(!showcase.field)return;resizeShowcase();
  if(!force&&!showcase.dirty&&showcase.ready)return;
  showcase.renderer.render(showcase.scene,showcase.camera);showcase.dirty=false;showcase.ready=true;showcase.stats.renders++;showcase.stats.fieldRenders++;
 }catch(error){if(!showcase.errorReported){console.warn('Menu field:',error.message);showcase.errorReported=true;}}
}
function stopShowcase(){if(showcase.raf)cancelAnimationFrame(showcase.raf);showcase.raf=0;}
function showcaseFrame(now){showcase.raf=0;if(!showcaseVisible())return;drawShowcase(now);if(!showcase.ready)showcase.raf=requestAnimationFrame(showcaseFrame);}
function syncShowcase(){
 const wanted=sceneWanted();showcaseCanvas.hidden=!wanted;document.body.classList.toggle('showcase-active',wanted);document.body.classList.toggle('showcase-settings',settingsOpen());
 if(!showcaseVisible()){stopShowcase();return;}
 drawShowcase(performance.now(),true);if(!showcase.ready&&!showcase.raf)showcase.raf=requestAnimationFrame(showcaseFrame);
}
const baseShowcaseNav=nav;nav=function(screen,push){baseShowcaseNav(screen,push);syncShowcase();};window.nav=nav;
const baseShowcaseFrame=menuFrame;menuFrame=function(now,dt){baseShowcaseFrame(now,dt);if(showcaseVisible()&&!window.__noDraw&&(!showcase.ready||showcase.dirty))drawShowcase(now);};
const observer=new MutationObserver(syncShowcase);observer.observe(menuRoot,{attributes:true,attributeFilter:['hidden']});for(const [id,attribute] of [['drawer','class'],['help','hidden'],['nameDlg','hidden'],['plan','hidden']])observer.observe(document.getElementById(id),{attributes:true,attributeFilter:[attribute]});
document.addEventListener('visibilitychange',syncShowcase);menuForcedColors.addEventListener('change',syncShowcase);
let showcaseResize;addEventListener('resize',()=>{clearTimeout(showcaseResize);showcaseResize=setTimeout(()=>{showcase.dirty=true;syncShowcase();},120);});
window.__menuPresentation={mode:'webgl',location:'whole-field',get active(){return false;},get ready(){return showcase.ready;},get robot(){return null;},get phase(){return 'field';},get angle(){return 0;},get pitch(){return 0;},get heading(){return 0;},get completedTurns(){return 0;},get completedCycles(){return 0;},get stats(){return {...showcase.stats};}};
Object.defineProperty(window.__menuPresentation,'cameraFrame',{get(){return showcase.camera?{projection:[...showcase.camera.projectionMatrix.elements],world:[...showcase.camera.matrixWorld.elements]}:null;}});
// Authoring capture only: actual field, carpet and hub lights, without venue, UI or robots.
window.__exportMenuField=function(width=1920,height=1080){
 if(!showcase.ready)throw new Error('Wait for the field scene to be ready');
 showcase.renderer.setPixelRatio(1);showcase.renderer.setSize(width,height,false);
 frameAuthoringField(width,height);
 showcase.renderer.render(showcase.scene,showcase.camera);
 const png=showcaseCanvas.toDataURL('image/png');
 showcase.width=0;showcase.height=0;showcase.dirty=true;
 return png;
};
const originalCoveredRender=renderer.render;
renderer.render=function(...args){if(menuOpen&&LD.done&&showcaseVisible()&&!showcaseCanvas.hidden&&showcase.ready&&showcase.stats.renders>0&&showcase.width===innerWidth&&showcase.height===innerHeight){showcase.stats.coveredMainRendersSkipped++;return;}return originalCoveredRender.apply(this,args);};
syncShowcase();
