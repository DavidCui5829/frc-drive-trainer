/* Real 3D menu presentation. Gameplay robot, physics and input state are never changed. */
const showcaseCanvas=document.getElementById('homeShowcase');
document.getElementById('showcaseRobot')?.remove();
document.body.appendChild(showcaseCanvas);
const menuForcedColors=matchMedia('(forced-colors: active)');
const showcase={renderer:null,scene:null,camera:null,field:null,robot:null,key:null,ready:false,width:0,height:0,dirty:true,lastRender:0,lastClock:0,elapsed:0,angle:0,phase:'loading',raf:0,modelCache:new Map(),location:{x:2.1,y:2.4,height:.002},stats:{renders:0,fieldRenders:0,robotRenders:0,completedTurns:0,completedCycles:0,holdingRendersSkipped:0,coveredMainRendersSkipped:0,modelMeshCount:0}};
const menuHoldDuration=8000,menuDriveDuration=2800,menuFrameInterval=1000/30,menuStartAngle=.45;
const showcaseScreens=['home','solo','multiplayer','robot','leader','replays','drills','autos','rimport','news','rules','robots'];
function sceneWanted(){return (menuOpen&&showcaseScreens.includes(mScreen))||settingsOpen();}
function showcaseVisible(){return sceneWanted()&&!document.hidden&&!helpOpen&&!planOpen&&!menuForcedColors.matches&&document.getElementById('nameDlg').hidden;}
function mergeShowcaseStats(result){const values=result?.stats||result;if(values&&typeof values==='object')for(const [key,value] of Object.entries(values))if(typeof value==='number'&&Number.isFinite(value))showcase.stats[key]=value;}
function initShowcase(){
  if(showcase.renderer)return;
  const view=new THREE.WebGLRenderer({canvas:showcaseCanvas,antialias:true,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:true});
  view.outputEncoding=THREE.sRGBEncoding;view.toneMapping=THREE.ACESFilmicToneMapping;view.toneMappingExposure=1.1;
  const world=new THREE.Scene();world.background=new THREE.Color(0x24272c);
  world.add(new THREE.HemisphereLight(0xffffff,0x45484d,.9));
  const key=new THREE.DirectionalLight(0xffffff,1.4);key.position.set(3,7,5);world.add(key);
  const rim=new THREE.DirectionalLight(0xd9e0ed,1.1);rim.position.set(-5,4,-3);world.add(rim);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(80,80),new THREE.MeshStandardMaterial({color:0x272a2f,roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.04;world.add(floor);
  const contact=new THREE.Mesh(new THREE.CircleGeometry(.48,32),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.18,depthWrite:false}));contact.rotation.x=-Math.PI/2;contact.position.copy(fp(showcase.location.x,showcase.location.y,.001));world.add(contact);
  Object.assign(showcase,{renderer:view,scene:world,contact,camera:new THREE.OrthographicCamera(-1,1,1,-1,.1,100)});
}
function addShowcaseField(){
  if(showcase.field||!FIELD3D)return;
  const result=makeMenuField(FIELD3D),field=result.field;mergeShowcaseStats(result);
  if(typeof repairMenuNetHolders==='function')mergeShowcaseStats(repairMenuNetHolders(field));
  if(typeof fillMenuTagHolders==='function')mergeShowcaseStats(fillMenuTagHolders(field));
  showcase.scene.add(field);showcase.scene.add(createMenuCarpet());showcase.field=field;showcase.dirty=true;
}
function showcaseKeys(){const keys=typeof getMenuShowcaseRoster==='function'?getMenuShowcaseRoster():ROSTER.filter(key=>ROBOTS[key]?.kind!=='none');return [...new Set(keys)].filter(key=>typeof key==='string'&&ROBOTS[key]&&RINFO[key]);}
function visibleModelBounds(root){
  const box=new THREE.Box3(),scratch=new THREE.Vector3();let meshes=0;root.updateMatrixWorld(true);
  const visit=node=>{if(!node.visible)return;const geometry=node.isMesh&&node.geometry,position=geometry?.attributes?.position;
    if(position?.count){meshes++;if(geometry.boundingBox)box.union(geometry.boundingBox.clone().applyMatrix4(node.matrixWorld));else{const array=position.array,q=position.normalized?({Int16Array:32767,Uint16Array:65535,Int8Array:127,Uint8Array:255})[array.constructor.name]||1:1;for(let i=0;i<position.count;i++)box.expandByPoint(scratch.set(position.getX(i)/q,position.getY(i)/q,position.getZ(i)/q).applyMatrix4(node.matrixWorld));}}
    for(const child of node.children)visit(child);
  };visit(root);return {box,meshes};
}
function prepareShowcaseRobot(key){
  const original=pvObj(key);if(!original)return null;const prior=showcase.modelCache.get(key);if(prior?.source===original)return prior;
  const model=original.clone(true);
  // PV hides nonselected roots. Inheriting that flag produced an empty preview/shadow.
  model.visible=true;model.position.set(0,0,0);model.rotation.set(0,0,0);
  const bounds=visibleModelBounds(model),size=bounds.box.getSize(new THREE.Vector3());
  if(!bounds.meshes||bounds.box.isEmpty()||![size.x,size.y,size.z].every(Number.isFinite)||Math.max(size.x,size.y,size.z)<.1)return null;
  const center=bounds.box.getCenter(new THREE.Vector3()),group=new THREE.Group();
  // Preserve original metre scale. Only center the existing model and put its base on carpet.
  model.position.set(-center.x,-bounds.box.min.y,-center.z);group.add(model);
  const localBox=bounds.box.clone().translate(new THREE.Vector3(-center.x,-bounds.box.min.y,-center.z));
  const prepared={source:original,group,box:localBox,size,meshes:bounds.meshes};if(prior?.group===showcase.robot)showcase.scene.remove(prior.group);showcase.modelCache.set(key,prepared);return prepared;
}
function showRobot(key){
  const prepared=prepareShowcaseRobot(key);if(!prepared)return false;
  if(showcase.robot!==prepared.group){if(showcase.robot)showcase.scene.remove(showcase.robot);showcase.scene.add(prepared.group);}
  showcase.robot=prepared.group;showcase.robot.visible=true;showcase.robot.position.copy(fp(showcase.location.x,showcase.location.y,showcase.location.height));
  showcase.robot.rotation.set(0,menuStartAngle,0);showcase.key=key;showcase.elapsed=0;showcase.angle=0;showcase.lastClock=0;showcase.dirty=true;showcase.phase=reducedMotion.matches?'idle':'entering';
  showcase.stats.modelMeshCount=prepared.meshes;showcase.stats.modelBounds={width:prepared.size.x,height:prepared.size.y,depth:prepared.size.z};
  const info=RINFO[key];document.getElementById('showcaseNumber').textContent=info.num;document.getElementById('showcaseName').textContent=info.name;document.getElementById('showcaseLocation').textContent=info.loc;document.getElementById('showcaseLoading').hidden=true;
  frameShowcaseCamera(prepared);applyShowcaseDrive();return true;
}
function frameShowcaseCamera(prepared=showcase.modelCache.get(showcase.key)){
  if(!prepared||!showcase.width||!showcase.height)return;
  const camera=showcase.camera,aspect=showcase.width/showcase.height,compact=innerWidth<701;
  const position=fp(showcase.location.x,showcase.location.y,showcase.location.height),center=position.clone().add(new THREE.Vector3(0,prepared.size.y/2,0));camera.position.copy(center).add(new THREE.Vector3(8,6.5,8));camera.lookAt(center);camera.updateMatrixWorld(true);
  // Preserve the approved framing envelope; camera zoom changes, never robot scale.
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;const corner=new THREE.Vector3(),rotation=new THREE.Matrix4();
  for(let i=0;i<16;i++){rotation.makeRotationY(i*Math.PI/8);for(const x of [prepared.box.min.x,prepared.box.max.x])for(const y of [prepared.box.min.y,prepared.box.max.y])for(const z of [prepared.box.min.z,prepared.box.max.z]){corner.set(x,y,z).applyMatrix4(rotation).add(position).applyMatrix4(camera.matrixWorldInverse);minX=Math.min(minX,corner.x);maxX=Math.max(maxX,corner.x);minY=Math.min(minY,corner.y);maxY=Math.max(maxY,corner.y);}}
  const envelopeWidth=maxX-minX,envelopeHeight=maxY-minY;
  const halfWidth=Math.max(envelopeWidth/(2*(compact?.6:.33)),envelopeHeight*aspect/(2*(compact?.46:.48)),1),halfHeight=halfWidth/aspect;
  camera.left=-halfWidth;camera.right=halfWidth;camera.top=halfHeight;camera.bottom=-halfHeight;
  const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
  const target=center.clone().addScaledVector(right,-(compact?0:.35)*halfWidth).addScaledVector(up,-(compact?.12:-.04)*halfHeight);
  camera.position.copy(target).add(new THREE.Vector3(8,6.5,8));camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  showcase.stats.modelScreenFraction={width:envelopeWidth/(halfWidth*2),height:envelopeHeight/(halfHeight*2)};
}
function resizeShowcase(){
  const compact=innerWidth<701,w=innerWidth,h=compact&&!settingsOpen()&&['home','solo','multiplayer','robot'].includes(mScreen)?400:innerHeight;if(w===showcase.width&&h===showcase.height)return false;
  showcase.width=w;showcase.height=h;showcase.renderer.setPixelRatio(Math.min(1,1600/w));showcase.renderer.setSize(w,h,false);showcaseCanvas.style.height=h+'px';showcase.dirty=true;frameShowcaseCamera();return true;
}
function applyShowcaseDrive(){
  const origin=showcase.location,t=reducedMotion.matches?1:Math.min(1,showcase.elapsed/menuDriveDuration);
  let x=origin.x,y=origin.y,height=origin.height;
  if(showcase.phase==='entering'&&!reducedMotion.matches){
    y=6.7+(origin.y-6.7)*t;
  }
  if(showcase.phase==='leaving'&&!reducedMotion.matches){
    x=origin.x+(6.5-origin.x)*t;
    // Swerve permits this fixed-heading slide. A quiet lift clears the visual bump;
    // there is no rocking, bounce, steering animation, collision or physics query.
    const bump=q=>{const d=Math.abs(q-4.625);return d>=.565?0:.165*Math.sin(Math.PI*(1-d/.565)/2);};
    const front=bump(x+.28),rear=bump(x-.28);height+=(front+rear)/2;
  }
  showcase.robot.position.copy(fp(x,y,height));showcase.robot.rotation.set(0,menuStartAngle,0);
  if(showcase.contact)showcase.contact.position.copy(fp(x,y,.001));
  showcase.drivePosition={x,y,height};
}
function advanceShowcaseTurn(now){
  if(reducedMotion.matches){showcase.lastClock=0;showcase.phase='idle';showcase.robot.rotation.set(0,menuStartAngle,0);applyShowcaseDrive();return;}
  if(showcase.phase==='idle'){showcase.phase='holding';showcase.elapsed=0;}
  if(!showcase.lastClock){showcase.lastClock=now;applyShowcaseDrive();return;}
  showcase.elapsed+=Math.max(0,now-showcase.lastClock);showcase.lastClock=now;
  if(showcase.phase==='entering'&&showcase.elapsed>=menuDriveDuration){showcase.phase='holding';showcase.elapsed=0;}
  if(showcase.phase==='holding'){
    if(showcase.elapsed>=menuHoldDuration){showcase.stats.completedCycles++;showcase.phase='leaving';showcase.elapsed=0;}
  }else if(showcase.phase==='leaving'&&showcase.elapsed>=menuDriveDuration){
    const keys=showcaseKeys(),current=keys.indexOf(showcase.key);let replaced=false;
    for(let i=1;i<=keys.length;i++)if(showRobot(keys[(current+i+keys.length)%keys.length])){replaced=true;break;}
    if(!replaced)showcase.elapsed=menuDriveDuration;
  }
  applyShowcaseDrive();
}
function drawShowcase(now=performance.now(),force=false){
  if(!showcaseVisible()||!LD.done)return;
  try{
    initShowcase();pvLoadAll();addShowcaseField();if(!showcase.field)return;resizeShowcase();const keys=showcaseKeys();if(!keys.length)return;
    if(!showcase.robot||!keys.includes(showcase.key))for(const key of keys)if(showRobot(key))break;if(!showcase.robot)return;
    if(!force&&!showcase.dirty&&now-showcase.lastRender<menuFrameInterval)return;if(reducedMotion.matches&&!force&&!showcase.dirty&&showcase.ready)return;
    const previousPhase=showcase.phase;
    if(showcase.ready)advanceShowcaseTurn(now);
    // Holding has no visual changes: advance the clock without redrawing the scene.
    if(!force&&!showcase.dirty&&previousPhase==='holding'&&showcase.phase==='holding'){showcase.lastRender=now;showcase.stats.holdingRendersSkipped++;return;}
    showcase.renderer.render(showcase.scene,showcase.camera);showcase.lastRender=now;showcase.dirty=false;showcase.ready=true;showcase.stats.renders++;showcase.stats.fieldRenders++;showcase.stats.robotRenders++;
    if(!showcase.lastClock&&!reducedMotion.matches)showcase.lastClock=now;
  }catch(error){document.getElementById('showcaseLoading').textContent='Robot preview unavailable';if(!showcase.errorReported){console.warn('Menu showcase:',error.message);showcase.errorReported=true;}}
}
function stopShowcase(){if(showcase.raf)cancelAnimationFrame(showcase.raf);showcase.raf=0;showcase.lastClock=0;if(!showcase.ready)showcase.phase='loading';}
function showcaseFrame(now){showcase.raf=0;if(!showcaseVisible()){showcase.lastClock=0;return;}drawShowcase(now);if(showcaseVisible()&&(!reducedMotion.matches||!showcase.ready))showcase.raf=requestAnimationFrame(showcaseFrame);}
function syncShowcase(){
  const wanted=sceneWanted();showcaseCanvas.hidden=!wanted;document.body.classList.toggle('showcase-active',wanted);document.body.classList.toggle('showcase-settings',settingsOpen());if(!showcaseVisible()){stopShowcase();return;}
  drawShowcase(performance.now(),true);if(!showcase.raf&&(!reducedMotion.matches||!showcase.ready))showcase.raf=requestAnimationFrame(showcaseFrame);
}
const baseShowcaseNav=nav;nav=function(screen,push){baseShowcaseNav(screen,push);syncShowcase();};window.nav=nav;
const baseShowcaseFrame=menuFrame;menuFrame=function(now,dt){baseShowcaseFrame(now,dt);if(showcaseVisible()&&!window.__noDraw)drawShowcase(now);};
const observer=new MutationObserver(syncShowcase);observer.observe(menuRoot,{attributes:true,attributeFilter:['hidden']});for(const [id,attribute] of [['drawer','class'],['help','hidden'],['nameDlg','hidden'],['plan','hidden']])observer.observe(document.getElementById(id),{attributes:true,attributeFilter:[attribute]});
document.addEventListener('visibilitychange',syncShowcase);reducedMotion.addEventListener('change',()=>{showcase.lastClock=0;showcase.dirty=true;syncShowcase();});menuForcedColors.addEventListener('change',syncShowcase);
let showcaseResize;addEventListener('resize',()=>{clearTimeout(showcaseResize);showcaseResize=setTimeout(()=>{showcase.dirty=true;syncShowcase();},120);});
window.__menuPresentation={mode:'webgl',location:'blue-alliance',get active(){return showcaseVisible()&&showcase.ready&&!reducedMotion.matches;},get ready(){return showcase.ready;},get robot(){return showcase.key;},get phase(){return showcase.phase;},get angle(){return showcase.angle;},get pitch(){return showcase.robot?.rotation.z||0;},get heading(){return showcase.robot?.rotation.y??menuStartAngle;},get completedTurns(){return showcase.stats.completedTurns;},get completedCycles(){return showcase.stats.completedCycles;},get fieldPosition(){return {...showcase.location};},get drivePosition(){return {...showcase.drivePosition};},get stats(){return {...showcase.stats};}};
// Suppress only the gameplay GPU draws completely covered by the opaque menu scene.
// Loader warmup, physics/input updates, compact views and all in-match draws are unchanged.
const originalCoveredRender=renderer.render;
renderer.render=function(...args){if(menuOpen&&LD.done&&showcaseVisible()&&!showcaseCanvas.hidden&&showcase.ready&&showcase.stats.renders>0&&showcase.width===innerWidth&&showcase.height===innerHeight){showcase.stats.coveredMainRendersSkipped++;return;}return originalCoveredRender.apply(this,args);};
syncShowcase();
