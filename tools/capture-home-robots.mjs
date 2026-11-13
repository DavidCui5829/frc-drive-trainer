// Authoring-only: render the original stock robot assembly once, without modifying CAD or gameplay.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const base=process.env.BASE_URL||'http://127.0.0.1:5829';
const keys=(process.env.ROBOT_KEYS||'5829,9128').split(',').map(x=>x.trim()).filter(Boolean);
assert.ok(keys.length&&keys.every(k=>['5829','9128','9995'].includes(k)),'Supported capture keys:5829,9128,9995');
const itkanBase=process.env.ITKAN_CAPTURE_DIR||'/workspace/frc-drive-trainer/work/fuel-surfaces-2026-11-05';
const itkanModel=path.join(itkanBase,'9128-model.glb'),itkanPublished=path.join(itkanBase,'9128-published.json'),itkanProfile=fs.existsSync(itkanPublished)?itkanPublished:path.join(itkanBase,'9128-profile.json');
// EXTEND=0 renders the robots stowed; by default the intake is deployed and the hopper slid out (owner, 2026-11-12).
// DEPLOY / SLIDE (0-1) set each part on its own; OUT_DIR writes somewhere other than assets/.
const extend=process.env.EXTEND==='0'?null:{deploy:+(process.env.DEPLOY??1),slide:+(process.env.SLIDE??1)};
const sourceHash=keys.includes('9128')?createHash('sha256').update(fs.readFileSync(itkanModel)).digest('hex'):null;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=r.request().url(),name=u.split('/').pop();if(u.endsWith('/__home-authoring/9128.glb'))return r.fulfill({path:itkanModel,contentType:'model/gltf-binary'});if(['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.js','draco_decoder.wasm'].includes(name))return r.fulfill({path:path.resolve('tests/vendor',name),contentType:name.endsWith('.wasm')?'application/wasm':'application/javascript'});if(u.includes('/api/rooms'))return r.fulfill({json:{rooms:[]}});if(u.includes('/api/lb'))return r.fulfill({json:{entries:[]}});return u.startsWith(base)||/^(data:|blob:)/.test(u)?r.continue():r.abort();});
 await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',alliance:'blue',field:'rebuilt',askedName:true,driverName:'Asset authoring',quality:'low',arena:false}));});
 await page.goto(base,{waitUntil:"domcontentloaded",timeout:120000});await page.waitForFunction(()=>window.__menuPresentation?.ready&&LD.done&&!document.getElementById('loader'),null,{timeout:180000});
 const captures=[];
 for(const key of keys){
  if(key==='9128'){
   const raw=JSON.parse(fs.readFileSync(itkanProfile,'utf8')),profile=raw.profile||raw;assert.equal(profile.team,'9128');assert.equal(profile.nativeBumpers,true);
   await page.evaluate(async profile=>{await riDracoReady();const buffer=await(await fetch('/__home-authoring/9128.glb')).arrayBuffer(),g=await new Promise((ok,no)=>GLL.parse(buffer,'',ok,no));const P=Object.assign({},profile,{key:'9128',name:'ITKAN',model:'home9128'});ROBOTS['9128']=P;PV.models[P.model]=prepRobotModel(g.scene,P.model);},profile);
  }else await page.evaluate(k=>new Promise(ok=>swapRobot(k,ok)),key);
  const result=await page.evaluate(([key,extend])=>{
   const T=THREE;if(key!=='9128')PV.models[RP.model]=ROBOT3D;if(CAD)PV.cad=CAD;const source=pvObj(key);if(!source)throw Error("Stock preview assembly unavailable");
   const fingerprint=root=>{const out=[];root.traverse(o=>{if(o.isMesh)out.push([o.uuid,o.geometry.uuid,o.geometry.attributes.position?.count,...o.position.toArray(),...o.quaternion.toArray()]);});return JSON.stringify(out);};
   // extended: intake out, hopper slid out and its net stretched over it, posed by the sim's own mechanism code
   if(extend){const P=ROBOTS[key],sv=[RP,ROBOT3D,CAD],keep={deploy:RS.deploy,slide:RS.slide,push:RS.push,intakeOut:RS.intakeOut},hb=RS.hb;
     RP=P;ROBOT3D=PV.models[P.model]||null;CAD=PV.cad;applyNet();RS.deploy=extend.deploy;RS.slide=extend.slide;RS.intakeOut=extend.deploy;if(P.push)RS.push=P.push.ext;RS.hb=[];
     try{animateMechanisms(source);const N=source.userData.net;if(N){N.key='';if(N.tent)tentShape(N);else{const z=netCover(1);N.g.visible=!!z;if(z){netShape(N,z);netHole(N,z,source);netSkirts(N,z);}}}source.updateMatrixWorld(true);}
     finally{RS.hb=hb;Object.assign(RS,keep);[RP,ROBOT3D,CAD]=sv;applyNet();}}
   const before=fingerprint(source),copy=source.clone(true);copy.position.set(0,0,0);copy.quaternion.identity();copy.scale.set(1,1,1);copy.updateMatrixWorld(true);
   const world=new T.Scene();world.add(copy);world.add(new T.HemisphereLight(0xffffff,0x54745b,1.1));
   for(const [color,power,xyz] of [[0xffffff,2,[3,5,4]],[0xc4e6ff,1.1,[-4,3,-2]],[0xf2d291,.65,[0,2,-4]]]){const l=new T.DirectionalLight(color,power);l.position.set(...xyz);world.add(l);}
   // Three r128 CPU bounds do not decode normalized integer attributes used by this CAD export.
   // Decode only for camera framing; keep the original geometry/materials for the renderer.
   const bounds=new T.Box3(),point=new T.Vector3();copy.traverseVisible(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position,a=p.isInterleavedBufferAttribute?p.data.array:p.array;const scale=p.normalized?(a instanceof Int16Array?32767:a instanceof Uint16Array?65535:a instanceof Int8Array?127:a instanceof Uint8Array?255:1):1;for(let i=0;i<p.count;i++){point.set(p.getX(i)/scale,p.getY(i)/scale,p.getZ(i)/scale).applyMatrix4(o.matrixWorld);bounds.expandByPoint(point);}o.frustumCulled=false;});const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3()),radius=size.length()/2;if(Math.max(...size.toArray())>3)throw Error("Unexpected stock preview dimensions: "+size.toArray());
   const camera=new T.OrthographicCamera(-radius*.92,radius*.92,radius*.92,-radius*.92,.01,30);camera.position.copy(center).add(new T.Vector3(key==='5829'?2.4:-2.4,1.6,2.7).normalize().multiplyScalar(4));camera.lookAt(center);
   // fit the view to the robot's outline as seen from the camera (the bounding sphere crops a long, extended robot)
   {camera.updateMatrixWorld(true);const inv=camera.matrixWorldInverse,lo=new T.Vector2(1e9,1e9),hi=new T.Vector2(-1e9,-1e9);
    for(let i=0;i<8;i++){const c=new T.Vector3(i&1?bounds.max.x:bounds.min.x,i&2?bounds.max.y:bounds.min.y,i&4?bounds.max.z:bounds.min.z).applyMatrix4(inv);lo.min(new T.Vector2(c.x,c.y));hi.max(new T.Vector2(c.x,c.y));}
    const half=Math.max(hi.x-lo.x,hi.y-lo.y)/2*1.06,mid=lo.clone().add(hi).multiplyScalar(0.5),right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
    camera.position.addScaledVector(right,mid.x).addScaledVector(up,mid.y);camera.left=-half;camera.right=half;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}
   const view=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});view.setClearColor(0,0);view.setPixelRatio(1);view.setSize(960,960);view.outputEncoding=T.sRGBEncoding;view.toneMapping=T.ACESFilmicToneMapping;view.toneMappingExposure=1.05;view.render(world,camera);
   const gl=view.getContext(),pixels=new Uint8Array(960*960*4);gl.readPixels(0,0,960,960,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let visiblePixels=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>64)visiblePixels++;if(visiblePixels<30000)throw Error('Capture is empty or improperly framed');const png=view.domElement.toDataURL('image/png');view.dispose();assertUnchanged();function assertUnchanged(){if(before!==fingerprint(source))throw Error('Authoring changed source assembly');}
   return {png,key,visiblePixels,meshes:JSON.parse(before).length,size:size.toArray(),sourceUnchanged:true};
  },[key,extend]);
  const file=(process.env.OUT_DIR||'assets')+'/home-robot-'+key+'.png';fs.writeFileSync(file,Buffer.from(result.png.split(',')[1],'base64'));delete result.png;captures.push({...result,file,bytes:fs.statSync(file).size});
 }
 assert.deepEqual(errors,[]);fs.mkdirSync('dist/ui-review',{recursive:true});if(sourceHash)assert.equal(createHash('sha256').update(fs.readFileSync(itkanModel)).digest('hex'),sourceHash,'9128 GLB file remains untouched');fs.writeFileSync('dist/ui-review/home-robot-capture-'+keys.join('-')+'.json',JSON.stringify({captures,errors,sourceHash,itkanModel:sourceHash?itkanModel:null},null,2));console.log('PASS original CAD assemblies rendered as static transparent artwork',JSON.stringify(captures));
}finally{await browser.close();}
