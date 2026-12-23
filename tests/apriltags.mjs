// The AprilTags, looked at as a robot's camera would (2026-12-23). Until then their patterns were made up, the black square was 19 cm instead of 16.5, and two of the 2023 field's eight tags were
// hidden behind their own plates. For every tag in FIRST's own position table: a picture straight on from 45 cm, in which the right ID's pattern must be readable, upright, at its real size,
// with the white margin a detector needs. The patterns themselves: as different from each other, in every turn, as their family's name says (36h11: 11 cells, 16h5: 5), and with the sum of those read from the pictures in FIRST's guides, so a mistyped one is found.
//   node tests/apriltags.mjs <dist>
import { chromium } from 'playwright';import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=path.resolve(process.argv[2]||new URL('../dist',import.meta.url).pathname),errs=[],fails=[];
/* x, y, z in inches and the way the tag faces in degrees, IDs from 1. 2026: 2026-field-dimension-dwgs.pdf, welded perimeter; 2023: 2023LayoutMarkingDiagram.pdf (both firstfrc.blob.core.windows.net, FieldAssets) */
const GAMES={rebuilt:{cells:6,apart:11,sum:3535685876,at:'467.64,292.31,35,180 469.11,182.6,44.25,90 445.35,172.84,44.25,180 445.35,158.84,44.25,180 469.11,135.09,44.25,270 467.64,25.37,35,180 470.59,25.37,35,0 483.11,135.09,44.25,270 492.88,144.84,44.25,0 492.88,158.84,44.25,0 483.11,182.6,44.25,90 470.59,292.31,35,0 650.92,291.47,21.75,180 650.92,274.47,21.75,180 650.9,170.22,21.75,180 650.9,153.22,21.75,180 183.59,25.37,35,0 182.11,135.09,44.25,270 205.87,144.84,44.25,0 205.87,158.84,44.25,0 182.11,182.6,44.25,90 183.59,292.31,35,0 180.64,292.31,35,180 168.11,182.6,44.25,90 158.34,172.84,44.25,180 158.34,158.84,44.25,180 168.11,135.09,44.25,270 180.64,25.37,35,180 0.3,26.22,21.75,0 0.3,43.22,21.75,0 0.32,147.47,21.75,0 0.32,164.47,21.75,0'},
  cu23:{cells:4,apart:5,sum:4099430310,at:'610.77,42.19,18.22,180 610.77,108.19,18.22,180 610.77,174.19,18.22,180 636.96,265.74,27.38,180 14.25,265.74,27.38,0 40.45,174.19,18.22,0 40.45,108.19,18.22,0 40.45,42.19,18.22,0'}};
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const look=async([id,G])=>{const page=await browser.newPage({viewport:{width:640,height:360}});page.on('pageerror',e=>errs.push(id+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(f=>localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:f,robot:'5829',askedName:true,quality:'low',autoMode:'off',arena:false})),id);
  await page.goto('file://'+dir+'/index.html',{waitUntil:'commit'});await page.waitForFunction(()=>(window.__robotLoaded||window.__cadLoaded)&&LD.done&&FIELD3D&&FMAP.ready&&scene.getObjectByName('aprilTags'),null,{timeout:150000});
  const at=G.at.split(' ').map(t=>t.split(',').map(Number));
  const R=await page.evaluate(({at,n})=>{closeMenu();paused=true;playerMesh.visible=false;const N=260,rt=new THREE.WebGLRenderTarget(N,N),cam=new THREE.PerspectiveCamera(2*Math.atan(.13/.45)*180/Math.PI,1,.05,40),px=new Uint8Array(N*N*4),out=[],T=GM.field.tags;
    for(const [x,y,z,r] of at){const a=r*Math.PI/180,X=x*.0254,Y=y*.0254,Z=z*.0254;cam.position.copy(fp(X+.45*Math.cos(a),Y+.45*Math.sin(a),Z));cam.up.set(0,1,0);cam.lookAt(fp(X,Y,Z));cam.updateMatrixWorld(true);
      renderer.setRenderTarget(rt);renderer.render(scene,cam);renderer.readRenderTargetPixels(rt,0,0,N,N,px);renderer.setRenderTarget(null);
      const c=T.black/(n+2)/.26*N,lit=(i,j)=>{const u=Math.round(N/2+(i-(n+1)/2)*c),v=Math.round(N/2-(j-(n+1)/2)*c),k=(v*N+u)*4;return px[k]+px[k+1]+px[k+2]>330?1:0;};   /* cell i,j from the black square's top left one; -1 is the white margin */
      let hex='',b=0,m=0;for(let j=1;j<=n;j++)for(let i=1;i<=n;i++){b=b*2+lit(i,j);if(++m%4===0){hex+=b.toString(16);b=0;}}
      let border=0,margin=0;for(let k=0;k<n+2;k++)border+=lit(k,0)+lit(k,n+1)+lit(0,k)+lit(n+1,k);for(let k=-1;k<=n+2;k++)margin+=lit(k,-1)+lit(-1,k)+lit(n+2,k)+(k<1||k>n?lit(k,n+2):1);   /* the ID stands under the square */
      out.push({hex,border,margin,want:4*(n+4)});}
    rt.dispose();return {out,codes:T.codes,black:T.black,cells:T.cells,plates:((window[GM.field.data]||{}).tags||[]).length};},{at,n:G.cells});
  await page.close();return [id,G,R];};
for(const [id,G,R] of await Promise.all(Object.entries(GAMES).map(look))){const n=G.cells*G.cells,bits=h=>[...h].map(c=>parseInt(c,16).toString(2).padStart(4,'0')).join('').split('').map(Number),turn=b=>b.map((_,k)=>{const x=k%G.cells,y=Math.floor(k/G.cells);return b[(G.cells-1-x)*G.cells+y];});
  let least=99;const all=R.codes.map(bits);all.forEach((p,i)=>all.forEach((q,j)=>{let t=q;for(let r=0;r<4;r++){if(i!==j||r)least=Math.min(least,p.reduce((s,v,k)=>s+(v!==t[k]),0));t=turn(t);}}));
  if(R.codes.length!==R.out.length||all.some(b=>b.length!==n))fails.push(id+': '+R.codes.length+' patterns for '+R.out.length+' tags');
  if(R.codes.join(' ').split('').reduce((v,c)=>(Math.imul(v,31)+c.charCodeAt(0))>>>0,7)!==G.sum)fails.push(id+': the patterns are not the ones read from the pictures in FIRST\'s guide');
  if(least<G.apart)fails.push(id+': two patterns differ in only '+least+' cells');
  R.out.forEach((t,i)=>{if(t.hex!==R.codes[i]||t.border||t.margin!==t.want){const other=R.codes.indexOf(t.hex);fails.push(id+' tag '+(i+1)+': reads '+t.hex+(other>=0?' (ID '+(other+1)+')':'')+', not '+R.codes[i]+'; light cells in the black border '+t.border+', white margin '+t.margin+' of '+t.want);}});
  console.log(id+': '+R.out.length+' tags looked at, '+R.out.filter((t,i)=>t.hex===R.codes[i]).length+' read right; patterns at least '+least+' cells apart');}
await browser.close();if(fails.length){console.log('FAIL\n'+fails.join('\n'));}else console.log('PASS every AprilTag reads as its own ID at the place FIRST gives for it');
console.log('ERRORS '+JSON.stringify(errs));process.exit(fails.length||errs.length?1:0);
