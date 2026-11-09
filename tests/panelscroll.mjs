// Menu panels on short and phone-sized windows: every panel screen either fits or scrolls (the robot picker and Rules
// had no scrolling body, so their lower part was cut off with no way to reach it). On the robot picker with a long
// roster the last robot and the spec note scroll into view above the buttons, no robot name spills out of its tile,
// and the note under the spec matches the robot (team code, imported settings, or the bare drive base).
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const D=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0='file://'+path.resolve(D)+'/index.html';
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errs=[],R={};
for(const [W,H] of [[1000,540],[390,700]]){
  const ctx=await b.newContext({viewport:{width:W,height:H}});
  await ctx.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
  await ctx.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'9995',field:'rebuilt',askedName:true,quality:'low'}));});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(URL0,{waitUntil:'commit'});
  await p.waitForFunction(()=>window.__robotLoaded===true&&LD.done,null,{timeout:180000});
  R[W+'x'+H]=await p.evaluate(()=>{const out={clipped:[]};if(typeof openMenu==='function')openMenu();
    for(const sc of document.querySelectorAll('#menu .mscr.scene-panel')){nav(sc.id.replace('scr-',''));const cs=getComputedStyle(sc);
      const scrolls=[...sc.querySelectorAll('*')].some(e=>/(auto|scroll)/.test(getComputedStyle(e).overflowY)&&e.clientHeight>40);
      if(cs.overflowY==='hidden'&&sc.scrollHeight>sc.clientHeight+2&&!scrolls)out.clipped.push(sc.id);}
    // a long roster: three more robots standing in for imports
    for(let i=0;i<3;i++){const k='ptest'+i;ROBOTS[k]=Object.assign({},ROBOTS['5829'],{key:k,_community:true});RINFO[k]=Object.assign({},RINFO['5829'],{num:String(600+i),name:'Imported robot with a long name '+i});ROSTER.splice(ROSTER.indexOf('mk5n'),0,k);}
    const g=document.getElementById('rGrid');g.innerHTML='';nav('robots');
    const sc=document.getElementById('scr-robots'),pb=sc.querySelector('.panel-body');
    if(!pb){out.noBody=true;return out;}
    pb.scrollTop=pb.scrollHeight;
    const ft=sc.querySelector('.mfoot2').getBoundingClientRect().top,tiles=[...g.querySelectorAll('.rtile')];
    out.tiles=tiles.length;out.lastTileClears=tiles[tiles.length-1].getBoundingClientRect().bottom<=ft+1;
    out.noteClears=sc.querySelector('.rnote').getBoundingClientRect().bottom<=ft+1;
    out.namesSpill=tiles.filter(t=>{const l=t.querySelector('.lab');return l.scrollWidth>l.clientWidth+1;}).map(t=>t.dataset.k);
    out.notes={team:robotNote('9995'),imported:robotNote('ptest0'),base:robotNote('mk5n')};
    return out;});
  await ctx.close();
}
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const ok=Object.values(R).every(r=>!r.noBody&&!r.clipped.length&&r.tiles>=6&&r.lastTileClears&&r.noteClears&&!r.namesSpill.length&&
  /team's robot code/.test(r.notes.team)&&/imported/.test(r.notes.imported)&&/drive base/.test(r.notes.base))&&!errs.length;
console.log(ok?'PASS':'FAIL');await b.close();process.exit(ok?0:1);
