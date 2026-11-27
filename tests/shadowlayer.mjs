// Shadow-only objects really cast (2026-11-27). The robots' shadow copies and the fuel's shadow set are on a layer only the
// sun's shadow camera has; three r128 asks the camera being rendered instead, so they were never drawn into the shadow map
// (no robot or fuel shadow at Medium; at High only the robot's modules and small parts). The shadow pass now includes them.
// 1. High (detailed copies) and Medium (blocks): the shadow pass draws them (it shrinks by their triangles when they are
//    hidden), and the picture does not (the main pass is the same with them hidden).
// 2. High: a robot's shadow comes from its copies (about a seventh of its triangles; its own meshes cast only a few small
//    ones), so the shadow pass draws less than the robot would at full detail.
//                                                                              node tests/shadowlayer.mjs <dist>
import { chromium } from 'playwright';
import { serveSite } from './support/static-site.mjs';
const SITE=await serveSite(process.argv[2]||'dist'),VENDOR=new URL('./vendor/',import.meta.url).pathname;
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
for(const [gfx,style] of [['high','detailed'],['medium','block']]){
  const page=await b.newPage({viewport:{width:960,height:540}});page.on('pageerror',e=>errs.push(gfx+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+f});
    if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[],"robots":[]}'});return r.continue();});
  await page.addInitScript(g=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,gfx:g,quality:'high',shadows:true,arena:false,autoMode:'drive'}));},gfx);
  await page.goto(SITE.origin,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:300000});
  const r=await page.evaluate(style=>{startFromMenu('free');closeMenu();paused=true;S.robotShadow=style;refreshRobotShadows();
    const tri=n=>{const g=n.geometry;return (g.index?g.index.count:g.attributes.position.count)/3*(n.isInstancedMesh?n.count:1);};
    const only=[],robot={full:0,own:0,copies:0};const inRobot=n=>{for(let q=n;q;q=q.parent)if(q===playerMesh)return true;return false;};
    (function walk(n,on){on=on&&n.visible;if(on&&n.isMesh){const rb=inRobot(n);
        if(!(n.layers.mask&1)&&n.castShadow){only.push(n);if(rb)robot.copies+=tri(n);}
        else if(rb){robot.full+=tri(n);if(n.castShadow)robot.own+=tri(n);}}
      for(const c of n.children)walk(c,on);})(scene,true);
    const passes=()=>{renderer.info.autoReset=false;renderer.info.reset();renderer.shadowMap.needsUpdate=true;renderer.render(scene,camera);const all=renderer.info.render.triangles;
      renderer.info.reset();renderer.render(scene,camera);const main=renderer.info.render.triangles;renderer.info.autoReset=true;return {shadow:all-main,main};};
    const withThem=passes();for(const n of only)n.visible=false;const without=passes();for(const n of only)n.visible=true;
    return {only:only.length,onlyTris:only.reduce((s,n)=>s+tri(n),0),robot,withThem,without};},style);
  console.log(gfx,JSON.stringify(r));
  const drawn=r.withThem.shadow-r.without.shadow;
  ok(r.only>0&&drawn>0.5*r.onlyTris,gfx+': the shadow pass draws the shadow-only copies and the fuel set ('+drawn+' of their '+r.onlyTris+' triangles)');
  ok(r.withThem.main===r.without.main,gfx+': the picture does not draw them ('+r.withThem.main+' vs '+r.without.main+' triangles)');
  if(style==='detailed'){ok(r.robot.copies>0&&r.robot.copies<r.robot.full/4,'High: the robot casts from copies of '+r.robot.copies+' triangles (it has '+r.robot.full+')');
    ok(r.robot.own<2000,'High: the robot\'s own meshes cast only a few small parts ('+r.robot.own+' triangles)');}
  await page.close();}
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS shadow-only copies and fuel cast: drawn into the shadow map, never into the picture ERRORS []');process.exit(ck.length||errs.length?1:0);
