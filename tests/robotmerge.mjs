// One mesh per moving part on every robot path (the MoSim Lite devlog's merge, 2026-12-18/19): the MK5n swerve base
// (robots built without a CAD model) and an imported robot as the importer stores it (one node per colour, all double-sided,
// under each moving part) must come out of loading as one mesh per part, plus the parts that stay apart on purpose
// (bumper fabric: alliance colour; see-through panels).
// node tests/robotmerge.mjs [dist]
import assert from 'node:assert/strict';import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:900,height:600}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});
    return /^(file|blob|data):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'mk5n',field:'rebuilt',askedName:true,quality:'high',autoMode:'off'}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__cadLoaded&&FMAP.ready&&LD.done,null,{timeout:240000});
  const r=await page.evaluate(()=>{startFromMenu('free');closeMenu();
    const count=root=>{const by={};root.traverse(o=>{if(o.isMesh&&o.layers.mask===1&&o.parent&&o.parent.name)by[o.parent.name]=(by[o.parent.name]||0)+1;});return by;};
    let cad=null;playerMesh.traverse(o=>{if(o.name==='chassis'&&o.parent&&!cad)cad=o.parent;});
    /* an import as robot_processing.mjs encodeRobot writes it: chassis + a moving part, one node per colour */
    const mk=(name,color,opt={})=>{const m=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.1,0.1),new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide,transparent:!!opt.clear,opacity:opt.clear?0.32:1}));m.name=name;m.material.name=opt.bumper?'bumper':name;return m;};
    const root=new THREE.Group(),ch=new THREE.Group(),mech=new THREE.Group();ch.name='chassis';mech.name='mech_0_geo';root.add(ch,mech);
    for(let i=0;i<12;i++)ch.add(mk('c_'+i,new THREE.Color().setHSL(i/12,0.6,0.2+i*0.05)));ch.add(mk('bumper',0x1040c0,{bumper:true}),mk('t_80_80_80',0xcccccc,{clear:true}));
    for(let i=0;i<5;i++)mech.add(mk('c_m'+i,new THREE.Color().setHSL(i/5,0.5,0.5)));
    const out={};for(const fin of ['real',null]){const k='draft:mergecheck'+(fin||'');ROBOTS['mergecheck'+(fin||'')]={model:k,name:'merge check',team:'1',kind:'none',...(fin?{finish:fin}:{})};
      const R=root.clone(true);prepRobotModel(R,k);out[fin||'plain']=count(R);delete ROBOTS['mergecheck'+(fin||'')];}
    const L=playerMesh.userData.rsl;let lensUsed=false;playerMesh.traverse(o=>{if(o.isMesh&&o.material===L)lensUsed=true;});
    rebuildRobots();const L2=playerMesh.userData.rsl;
    return {rsl:{lensUsed,own:!!L&&!!L2&&L!==L2},base:window.__mergeC,elec:window.__mergeE,cad:cad?count(cad):null,imp:out};});
  console.log(JSON.stringify(r));
  assert.ok(r.rsl.lensUsed&&r.rsl.own,'each robot keeps its own blinking signal-light lens');
  assert.ok(r.cad,'the swerve base is in the player robot');
  for(const k of ['chassis','turret_1','turret_2','turret_3','turret_4','wheel_1','wheel_2','wheel_3','wheel_4'])assert.equal(r.cad[k],1,k+' is one mesh');
  assert.ok(r.base[0]>=40&&r.base[1]<=12,'swerve base merged: '+r.base);
  assert.ok(r.elec[0]>=25&&r.elec[1]<=4,'electronics merged: '+r.elec);
  for(const f of ['real','plain']){assert.equal(r.imp[f].chassis,3,f+': chassis is one mesh + bumper + see-through panel');assert.equal(r.imp[f].mech_0_geo,1,f+': the moving part is one mesh');}
  assert.deepEqual(errors,[]);console.log('ERRORS []');console.log('PASS robot merge: swerve base, electronics and imports load as one mesh per moving part');
}finally{await browser.close();}
