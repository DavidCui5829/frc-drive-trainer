// Surface detail and the wheels' wear on the carpet (drawing only): slipping wheels paint dark marks where they went and nowhere else, rolling ones none, a new match
// starts on clean carpet, Low draws neither and frees the picture, switching back works, and no shader fails to compile. node tests/materials.mjs dist
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=path.resolve(process.argv[2]||new URL('../dist',import.meta.url).pathname);
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:480,height:300}});const errs=[];
page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(/shader error|program not valid|GL_INVALID|INVALID_/i.test(m.text()))errs.push(m.text().slice(0,300));});
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,askedName:true,gfx:'high',quality:'high'}));});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
const R=await page.evaluate(async()=>{const out={};startFromMenu('free');if(menuOpen)closeMenu();
  const at=(x,y)=>{const w=WEAR.w,h=w/2,n=9,b=new Uint8Array(n*n*4);const g=renderer.getContext();renderer.setRenderTarget(WEAR.rt);g.readPixels(Math.round(x/L*w)-4,Math.round(y/W*h)-4,n,n,g.RGBA,g.UNSIGNED_BYTE,b);renderer.setRenderTarget(null);let lo=255;for(let i=0;i<b.length;i+=4)lo=Math.min(lo,b[i]);return lo;};
  const paint=()=>{WEAR.at=-1e9;wearDraw();},lay=slip=>{const P={isPlayer:true,x:3,y:2,th:0,vx:0,vy:0,w:0,tz:0,mods:player.mods.map(m=>({px:m.px,py:m.py,az:0,wr:0}))},M={userData:{}};
    const r=dtOf(P).wheelR||K.wheelR;for(let i=0;i<40;i++){P.x=3+i*0.03;P.vx=2;for(const m of P.mods)m.wr=slip?0:2/r;wearBot(P,M);}paint();return P.mods[0];};
  pbrSync();WEAR.clean=true;paint();out.clean=at(3.6,2);let m=lay(false);out.rolled=at(3.6+m.px,2+m.py);out.beside=at(3.6,2);WEAR.clean=true;paint();out.wiped=at(3.6+m.px,2+m.py);
  m=lay(true);out.slid=at(3.6+m.px,2+m.py);
  // off the carpet (on a bump) and a jump to another place leave nothing
  WEAR.clean=true;paint();const J={isPlayer:true,x:3,y:2,th:0,vx:0,vy:0,w:0,tz:0.1,mods:player.mods},JM={userData:{}};for(let i=0;i<20;i++){J.x+=0.03;wearBot(J,JM);}J.tz=0;wearBot(J,JM);J.x+=3;wearBot(J,JM);out.jump=WEAR.n;
  // a new match: clean carpet
  lay(true);const was=match.on;match.on=false;paint();match.on=true;paint();out.match=at(3.6+m.px,2+m.py);match.on=was;
  const kinds=()=>{const k={};scene.traverse(o=>{for(const q of [].concat(o.material||[]))if(q.userData?.detail)k[q.userData.detail]=(k[q.userData.detail]||0)+1;});return k;};out.kinds=kinds();
  const draw=()=>renderer.render(scene,camera),g=renderer.getContext(),px=()=>{const b=new Uint8Array(4);draw();g.readPixels(240,150,1,1,g.RGBA,g.UNSIGNED_BYTE,b);return b[0]+b[1]+b[2];};
  out.high=px();const q=S.quality;S.quality='low';pbrSync();wearDraw();out.lowRt=WEAR.rt===null&&WEAR.u.value===WEAR.flat;out.low=px();S.quality=q;pbrSync();wearDraw();out.backRt=!!WEAR.rt;out.back=px();
  // the previews have a graphics context of their own: their robots must not be drawn with black reflections
  out.env=FIELD_ENV.isDataTexture===true&&FIELD_ENV.image.data.some(v=>v);out.cloths=CLOTHS.size;
  const a=playerMesh;for(let i=0;i<3;i++)buildRobotMesh(player,M_BLUE(),'5829');out.cloths2=CLOTHS.size;out.gl=g.getError();return out;function M_BLUE(){return M.blue;}});
await page.waitForTimeout(500);
const bad=[];const ok=(c,t)=>{if(!c)bad.push(t);};
ok(R.clean>=126&&R.clean<=130,'clean carpet is neutral');ok(R.rolled===R.clean&&R.slid<R.clean-40,'rolling leaves nothing, slipping a dark mark');ok(R.beside>=126,'nothing beside the wheels');ok(R.wiped>=126,'wiped');
ok(R.jump===0,'no mark across a jump or on a bump');ok(R.match>=126,'a new match starts clean');ok(['carpet','cloth','robot','field','glass'].every(k=>R.kinds[k]>0),'every kind is used');
ok(R.lowRt&&R.backRt,'Low frees the picture, High makes it again');ok(R.high>0&&R.low>0&&R.back>0,'drawn on both levels');ok(R.env,'reflections usable in every graphics context');ok(R.cloths===R.cloths2,'one cloth material per colour');ok(!R.gl,'no graphics error');ok(!errs.length,'no page or shader error');
console.log(JSON.stringify(R));console.log('ERRORS',JSON.stringify(errs));console.log(bad.length?'FAIL '+bad.join('; '):'PASS');await browser.close();process.exit(bad.length?1:0);
