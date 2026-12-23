// Flying fuel and the drawn field (2026-12-23). 2,400 fuel are thrown round the field, most of them at the hubs, trenches, towers and outposts, and every 2 ms step of each one's middle is tested
// against the triangles of the drawn field: none may go through anything that can be seen. The collisions work on a height map, the hubs' own code and the nets, not on the model. On its first day 244 of
// 2,200 went through something: the hubs' nets, the trenches' sides, the tower's edges. And the other way round: the height map is nowhere solid where nothing is drawn (it had the trenches' sloping
// sides at full height all along, a ledge of up to 27 cm that nobody could see). And what counts went into the drawn funnel: its opening is six-sided, the sim's was a square until then.   node tests/seethrough.mjs [dist] [seed]
import { chromium } from 'playwright';import path from 'node:path';import { openDrawnField } from './support/drawnfield.mjs';
const V=new URL('./vendor/',import.meta.url).pathname,SEED=+(process.argv[3]||1),errs=[];
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:420,height:280}});p.on('pageerror',e=>errs.push(e.message));
await p.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:V+f,contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await p.addInitScript(()=>localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,autoMode:'off',driverName:'x',robot:'mk5n'})));
await p.goto('file://'+path.resolve(process.argv[2]||'dist')+'/index.html',{waitUntil:'commit'});await p.waitForFunction(()=>(window.__robotLoaded||window.__cadLoaded)&&FMAP.ready&&FMAP.top&&LD.done&&window.__hubNetTris>0,null,{timeout:120000});
await p.evaluate(()=>{window.__noDraw=true;paused=true;if(menuOpen)closeMenu();});await openDrawnField(p);
const map=await p.evaluate(()=>DF.mapAbove((x,y)=>FL.hubs.some(h=>Math.abs(x-h.x)<.92&&Math.abs(y-h.y)<.92)));   // the hubs' boxes and nets have their own code
const r=await p.evaluate(SEED=>{const hits=new Map();let sd=SEED*7717;const rnd=()=>(sd=(sd*1103515245+12345)&0x7fffffff)/0x7fffffff,U=(a,b)=>a+(b-a)*rnd();let thrown=0,went=0,steps=0,counted=0,beside=0;
  const N=2400;for(let k=0;k<N;k++){const o={st:'air',x:U(.5,16),y:U(.4,7.7),z:U(.9,2.6),vx:U(-9,9),vy:U(-7,7),vz:U(-3,5),q:new THREE.Quaternion(),m:BALL_M,rvx:0,rvy:0};
    // aimed at what stands on the field, half of the time
    if(rnd()<.6){const aim=[[4.63,4.03,2.2],[11.91,4.03,2.2],[4.63,1.43,.5],[4.63,6.63,.5],[11.91,1.43,.5],[11.91,6.63,.5],[1.1,3.74,1],[15.44,4.33,1],[.1,.67,.8],[16.44,7.4,.8]][Math.floor(rnd()*10)],t=U(.35,.9),dx=aim[0]+U(-.6,.6)-o.x,dy=aim[1]+U(-.6,.6)-o.y,L2=Math.hypot(dx,dy);if(L2>5){o.x=aim[0]-dx/L2*U(1.5,4);o.y=Math.min(7.6,Math.max(.4,aim[1]-dy/L2*U(1.5,3)));}o.vx=(aim[0]-o.x)/t;o.vy=(aim[1]-o.y)/t;o.vz=(aim[2]-o.z)/t+4.9*t;}
    // not started inside something
    if(fieldTop(o.x,o.y)>o.z-.1||Math.abs(o.x-4.63)<.95&&Math.abs(o.y-4.03)<.95||Math.abs(o.x-11.91)<.95&&Math.abs(o.y-4.03)<.95)continue;thrown++;let hit=false;
    for(let i=0,inn=null;i<700&&o.st==='air';i++){const a=[o.x,o.y,o.z];stepAir(o,.002);if(o.st!=='air')break;steps++;
      /* going in: from there to the hub's middle there is none of the funnel in between */if(o.inHub&&!inn){inn=o.inHub;counted++;if(DF.crossed([o.x,o.y,1.8],[inn.x,inn.y,1.8]))beside++;}const c=[o.x,o.y,o.z],through=DF.crossed(a,c);if(!through)continue;hit=true;
      const red=o.x>8.27,key=(red?'red ':'blue ')+through+' at '+[red?16.54-o.x:o.x,red?8.07-o.y:o.y].map(w=>(Math.round(w*4)/4).toFixed(2)).join(',')+' z '+(Math.round(o.z*4)/4).toFixed(2),e=hits.get(key)||{n:0,ex:''};e.n++;if(!e.ex)e.ex=[...a,...c].map(w=>w.toFixed(2)).join(' ');hits.set(key,e);}
    if(hit)went++;}
  return {tris:DF.tris,thrown,steps,went,counted,beside,where:[...hits].sort((a,b)=>b[1].n-a[1].n).slice(0,12).map(([k,e])=>e.n+'x '+k+'   ('+e.ex+')')};},SEED);await b.close();
console.log(r.tris+' triangles, '+r.thrown+' fuel thrown, '+r.steps+' steps: '+r.went+' went through something visible; '+r.counted+' went into a hub, '+r.beside+' of them beside the funnel');for(const w of r.where)console.log('     '+w);
console.log('the height map above the drawn field: '+JSON.stringify(map));console.log('ERRORS',JSON.stringify(errs));
const ok=r.tris>50000&&r.thrown>1500&&r.steps>5e5&&!r.went&&r.counted>40&&!r.beside&&!map.cells&&!errs.length;console.log(ok?'PASS flying fuel goes through nothing visible and stops at nothing invisible ERRORS []':'FAIL flying fuel and the drawn field do not agree');process.exit(ok?0:1);
