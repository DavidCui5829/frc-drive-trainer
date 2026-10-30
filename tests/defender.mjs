// Defender AI: G418 pin count (breaks off before 3 s, referee fouls a robot that does not), paths around the hub,
// G403 stays on its side in AUTO, G420 hands off a driver on its tower in the last 30 s.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url)); // three.js r128 copies so tests run offline
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3]||'5829';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{window.__refSolo=true;});   // single player has no fouls; this test checks the referee's rules there
await page.addInitScript(r=>{try{const s=JSON.parse(localStorage.getItem('drivetrainer5829')||'{}');s.robot=r;s._v=3;s.field='rebuilt';s.alliance='blue';s.autoMode='off';s.defLevel='hard';localStorage.setItem('drivetrainer5829',JSON.stringify(s));}catch(e){}},robot);
await page.goto('file:///'+dir.replace(/\\/g,'/').replace(/^\//,'')+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const r=await page.evaluate(()=>{const P=player,D=defender;let ap={lx:0,ly:0,rx:0};window.__ap=()=>{RS.want=false;RS.shoot=false;return ap;};
  const run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%80===0)f(i);}};
  const nF=()=>GAME.foulN.blue+GAME.foulN.red;const place=(b,x,y,th)=>{b.x=x;b.y=y;b.th=th;b.vx=b.vy=b.w=0;};const brain=window.defenderBrain;const out={};
  piecesOn=false;spawnBalls();rebuildBallMesh();defOn=true;
  // 1. real AI against a driver parked on the side wall: it may pin, but breaks off in time (no fouls)
  spawnDefender();GAME.foulAl={blue:0,red:0};GAME.foulN={blue:0,red:0};resetReferee();place(P,8.27,P.hy+0.03,0);place(D,8.27,P.hy+D.hy+0.6,0);
  let pinMax=0,pins=0,was=false,minGap=9;run(15,()=>{const p=DEF.pin;if(p){pinMax=Math.max(pinMax,p.t);if(!was)pins++;}was=!!p;minGap=Math.min(minGap,botGap(P,D));});
  out.pin={pins,pinMaxS:+pinMax.toFixed(2),minGapCm:+(minGap*100).toFixed(1),fouls:nF()};
  // 2. a defender that never lets go: the referee calls MINOR at 3 s, then MAJOR every 3 s (free drive: tallied, no points)
  spawnDefender();GAME.foulAl={blue:0,red:0};GAME.foulN={blue:0,red:0};resetReferee();place(P,8.27,P.hy+0.03,0);place(D,8.27,P.hy+D.hy+0.3,0);
  window.defenderBrain=()=>{const c=Math.cos(D.th),s=Math.sin(D.th);D.req={type:'robot',vx:-1.2*s,vy:-1.2*c,w:0};DEF.push=1.2;};
  run(10);window.defenderBrain=brain;out.stubborn={fouls:nF(),by:GAME.foulN.red,pts:GAME.foulAl.blue};
  // 3. around the hub: driver in its alliance zone, defender behind the hub
  spawnDefender();GAME.foulAl={blue:0,red:0};GAME.foulN={blue:0,red:0};resetReferee();place(P,3.0,W/2,0);place(D,6.3,W/2,Math.PI);
  let reach=null;const t0=simTime;run(8,()=>{if(reach===null&&botGap(P,D)<0.3)reach=simTime-t0;});
  out.path={reachS:reach&&+reach.toFixed(2)};
  // 4. AUTO: stays on its own side of the center line
  spawnDefender();$('b-match').click();spawnDefender();GAME.foulAl={blue:0,red:0};GAME.foulN={blue:0,red:0};resetReferee();place(P,6.0,2.0,0);place(D,L/2+1.5,6.0,Math.PI);
  let across=0,minAx=99;run(8,()=>{if(defAcross(D))across++;minAx=Math.min(minAx,ax(D.x));});
  out.auto={phase:match.phase,across,minCenterX:+minAx.toFixed(2),fouls:nF()};
  // 5. last 30 s: hands off a driver touching its tower
  match.phase='teleop';match.t=25;spawnDefender();GAME.foulAl={blue:0,red:0};GAME.foulN={blue:0,red:0};resetReferee();const T=ownTower();place(P,T.x1+P.hx+0.01,(T.y0+T.y1)/2,0);place(D,2.8,1.6,Math.PI);
  let tg=9,tt=false;run(8,()=>{tg=Math.min(tg,botGap(P,D));tt=tt||touchingTower(P);});
  out.tower={touching:tt,minGapCm:+(tg*100).toFixed(1),fouls:nF()};
  // 6. the same stubborn pin during a match: the MINOR FOUL now scores 5 for blue
  match.phase='teleop';match.t=100;spawnDefender();GAME.foulAl={blue:0,red:0};GAME.foulN={blue:0,red:0};resetReferee();place(P,8.27,P.hy+0.03,0);place(D,8.27,P.hy+D.hy+0.3,0);
  window.defenderBrain=()=>{const c=Math.cos(D.th),s=Math.sin(D.th);D.req={type:'robot',vx:-1.2*s,vy:-1.2*c,w:0};DEF.push=1.2;};
  run(4);window.defenderBrain=brain;out.live={fouls:nF(),pts:GAME.foulAl.blue};
  return out;});
const ok=r.pin.fouls===0&&r.pin.pins>0&&r.pin.pinMaxS<3&&r.stubborn.fouls===3&&r.stubborn.by===3&&r.stubborn.pts===0&&r.live.fouls===1&&r.live.pts===5&&r.path.reachS!==null&&r.path.reachS<6&&
  r.auto.across===0&&r.auto.fouls===0&&r.tower.touching&&r.tower.minGapCm>4&&r.tower.fouls===0;
console.log(robot,JSON.stringify(r));if(!ok)errs.push('CHECK FAILED');console.log('ERRORS',JSON.stringify(errs));await browser.close();
