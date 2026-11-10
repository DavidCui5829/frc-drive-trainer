// G418 pin count both ways: a shove in the open field (no field element behind the robot) is not a pin (no count, no foul); the driver holding
// the defender still against the wall gets the count shown on the HUD, a MINOR at 3 s then a MAJOR every 3 s, with the
// points going to the defender's alliance during a match (outside one fouls are only tallied); backing off 1.83 m ends the count.
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{window.__refSolo=true;});   // single player has no fouls; this test checks the referee's rules there
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',defLevel:'hard'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
// the pin count shows on the driving HUD, which stays hidden while the menu is open; Enter now only opens the Singleplayer hub
await page.evaluate(()=>closeMenu());
const R=await page.evaluate(()=>{const P=player,D=defender,out={};window.__noDraw=1;
  const run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%40===0)f();}};
  const place=(b,x,y,th)=>{b.x=x;b.y=y;b.th=th;b.vx=b.vy=b.w=0;};const brain=window.defenderBrain;
  const touchAbove=(A,B)=>{let dy=0.2;do{place(A,B.x,B.y+dy,0);dy+=0.005;}while(botGap(A,B)<0.015&&dy<3);};
  const zero=()=>{GAME.foulAl={blue:0,red:0};GAME.foulN={blue:0,red:0};resetReferee();};
  piecesOn=false;spawnBalls();rebuildBallMesh();defOn=true;let ap={lx:0,ly:0,rx:0};window.__ap=()=>{RS.want=false;RS.shoot=false;return ap;};
  // 1. open field: the defender shoves the driver 2.5 s across the neutral zone (no field element behind it)
  spawnDefender();zero();place(P,8.27,5.6,0);touchAbove(D,P);window.defenderBrain=()=>{D.req={type:'brake'};DEF.push=0;};run(0.5);  // settle first
  window.defenderBrain=()=>{D.req={type:'robot',vx:0,vy:-1.5,w:0};DEF.push=1.5;};
  let pinMax=0,y0=P.y;run(2.5,()=>{if(DEF.pin)pinMax=Math.max(pinMax,DEF.pin.t);});
  out.shove={pushedM:+(y0-P.y).toFixed(2),pinMaxS:+pinMax.toFixed(2),fouls:GAME.foulN.blue+GAME.foulN.red};
  // 2. the driver pins the defender against the side wall for 10 s (stick toward it), then backs off
  spawnDefender();zero();place(D,8.27,D.hy+0.03,0);touchAbove(P,D);window.defenderBrain=()=>{D.req={type:'brake'};DEF.push=0;};run(0.5);zero();match.on=true;match.over=false;match.phase='teleop';match.t=120;   // in a match, so the fouls score
  ap={lx:0.6,ly:0,rx:0};let hud='',hudN=0;run(10,()=>{if(!hud&&DEF.ppin&&DEF.ppin.t>1.2){pinHud();const el=$('pinTag');if(!el.hidden){hud=el.textContent;hudN=+el.querySelector('b').textContent;}}});
  out.driverPin={foulsMe:GAME.foulN.blue,ptsOpp:GAME.foulAl.red,foulsDef:GAME.foulN.red,hud,hudN};
  // backing off: drive away (> 1.83 m); the HUD hides at once and the count ends after 3 s apart
  ap={lx:-0.8,ly:0,rx:0};let hudGone=null;run(6,()=>{if(hudGone==null&&DEF.ppin&&DEF.ppin.sepT>0){pinHud();if($('pinTag').hidden)hudGone=+DEF.ppin.sepT.toFixed(2);}});pinHud();out.backOff={ppin:!!DEF.ppin,hudGone,hudHidden:$('pinTag').hidden,gap:+botGap(P,D).toFixed(2),foulsMe:GAME.foulN.blue};match.on=false;
  // 3. the defender pins the driver against the wall: the HUD counts for the driver
  spawnDefender();zero();place(P,8.27,P.hy+0.03,0);touchAbove(D,P);ap={lx:0,ly:0,rx:0};window.defenderBrain=()=>{D.req={type:'brake'};DEF.push=0;};run(0.5);resetReferee();
  window.defenderBrain=()=>{D.req={type:'robot',vx:0,vy:-1.2,w:0};DEF.push=1.2;};let hud2='';
  run(2,()=>{if(!hud2&&DEF.pin&&DEF.pin.t>0.5){pinHud();const el=$('pinTag');if(!el.hidden)hud2=el.textContent;}});out.defPin={hud:hud2,t:DEF.pin&&+DEF.pin.t.toFixed(2)};
  window.defenderBrain=brain;window.__ap=null;defOn=false;
  return out;});
console.log(JSON.stringify(R));
const ok=R.shove.pushedM>0.1&&R.shove.pinMaxS===0&&R.shove.fouls===0&&R.driverPin.foulsMe===3&&R.driverPin.ptsOpp===35&&R.driverPin.foulsDef===0&&
  /You are pinning/.test(R.driverPin.hud)&&R.driverPin.hudN>=2&&!R.backOff.ppin&&R.backOff.hudGone!=null&&R.backOff.hudGone<0.5&&R.backOff.hudHidden&&R.backOff.foulsMe===3&&/Pinned/.test(R.defPin.hud);
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
