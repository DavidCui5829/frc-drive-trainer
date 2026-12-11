// Every drivetrain idles in brake mode (2026-12-11, owner: "robot drivebase for everything is default brake mode").
// A motor given 0 V with its leads shorted (brake) is slowed by its own back-EMF; in coast it would roll on, slowed only by
// rolling friction (about 0.5 m/s², so 5 m/s takes some 25 m). For every robot (the 2026 roster with the generic robots
// and the bare MK5n base, and the five 2023 robots, swerve and tank), at full speed:
//   1. the stick let go: the robot stops within 2.2 m and 1.1 s
//   2. the robot disabled (the drive gets 0 V): it stops within 2.2 m and 1.1 s, and its drive motors carry braking current
// (the tyres limit any stop: at about 0.8 g of grip, 5.5 m/s takes some 1.5-1.9 m; a coasting robot would roll ~25 m)
// and every drive profile resolves to brake (its idle setting is brake, imports included).
//                                                                              node tests/brakemode.mjs <dist>
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const errs=[],fails=[],out={};
async function load(field,robot){
  const page=await browser.newPage({viewport:{width:600,height:400}});page.on('pageerror',e=>errs.push(e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(([f,k])=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:k,field:f,alliance:'blue',askedName:true,quality:'low',autoMode:'off'}));},[field,robot]);
  await page.goto('file://'+dir+'/index.html');
  await page.waitForFunction(()=>(window.__robotLoaded||window.__cadLoaded)&&LD.done&&(FM!=='rebuilt'||FMAP.ready),null,{timeout:180000});
  return page;}
async function measure(page,keys){
  for(const key of keys){
    if((await page.evaluate(()=>RP.key))!==key){await page.evaluate(k=>swapRobot(k),key);await page.waitForFunction(k=>RP.key===k,key,{timeout:120000});}
    out[key]=await page.evaluate(()=>{closeMenu();paused=true;if(match.on)$('b-match').click();CDOWN.t=0;
      let stick={};window.__ap=()=>({lx:0,ly:stick.ly||0,rx:0,a:false});
      const P=player,run=s=>{for(let i=0;i<Math.round(s*4000);i++)__sim.step();},sp=()=>Math.hypot(P.vx,P.vy);
      const place=()=>{const cu=FM==='cu23';P.x=cu?5.0:2.6;P.y=cu?6.8:2.2;P.th=0;P.vx=P.vy=P.w=0;P.offset=0;balls=[];};   // open floor: 2023's past the charge station, along the loading zone
      const stop=how=>{place();stick={ly:-1};run(1.6);const v0=sp(),x0=P.x,y0=P.y;let t=0,amps=0;stick={};if(how==='disable')CDOWN.t=100;
        while(t<3&&sp()>0.02){run(0.01);t+=0.01;if(how==='disable'&&t<0.05)amps=Math.max(amps,...P.mods.map(m=>Math.abs(m.I||0)));}
        const d=Math.hypot(P.x-x0,P.y-y0);CDOWN.t=0;return {v0:+v0.toFixed(2),dist:+d.toFixed(3),t:+t.toFixed(2),amps:+amps.toFixed(1)};};
      const K=dtOf(P);return {tank:!!K.tank,idle:K.idle,release:stop('release'),disable:stop('disable')};});}}
const p26=await load('rebuilt','5829');
const roster=await p26.evaluate(()=>ROSTER.slice());await measure(p26,roster);await p26.close();
const p23=await load('cu23','cuElev');
const cu=await p23.evaluate(()=>ROSTER.slice());await measure(p23,cu);
// an imported robot's drive with no idle setting resolves to brake too
const imp=await p23.evaluate(()=>[dtBuild({type:'swerve'}).idle,dtBuild({type:'tank',mod:'kitbot'}).idle]);await p23.close();
for(const [k,r] of Object.entries(out)){
  if(r.idle!=='brake')fails.push(k+': idles in '+r.idle);
  if(r.release.v0<4||r.disable.v0<4)fails.push(k+': did not reach speed ('+r.release.v0+' m/s)');
  for(const how of ['release','disable']){const m=r[how];if(m.dist>2.2||m.t>1.1)fails.push(`${k}: ${how} rolled ${m.dist} m over ${m.t} s from ${m.v0} m/s`);}
  if(r.disable.amps<5)fails.push(k+': disabled drive motors carry no braking current ('+r.disable.amps+' A)');}
if(imp.some(v=>v!=='brake'))fails.push('a drive with no idle setting resolves to '+imp);
console.log(JSON.stringify({roster,cu,imp,out}));
console.log('ERRORS',JSON.stringify(errs));
console.log(fails.length||errs.length?'FAIL '+fails.join('; '):'PASS every drivetrain idles in brake mode: stick released and disabled, 2026 and 2023 robots, swerve and tank ERRORS []');
await browser.close();process.exit(fails.length||errs.length?1:0);
