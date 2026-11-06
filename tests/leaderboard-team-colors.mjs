// Built stylesheet + original renderer; mock board data, no score submissions or WebGL startup.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist/vercel'),html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const styles=[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
const start=html.indexOf('function lbLoad(){'),end=html.indexOf("document.querySelectorAll('#lbBoards button').forEach(x=>x.onclick",start);
assert.ok(start>=0&&end>start,'original leaderboard renderer exists in the built page');
const renderer=html.slice(start,end),out=path.resolve('dist/ui-review');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined}),page=await browser.newPage({reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.route('**/*',route=>route.abort());
 for(const [width,height]of [[1366,900],[390,844]]){
  await page.setViewportSize({width,height});
  await page.setContent(`<style>${styles}</style><body class="menu-on"><div id="menu"><section id="scr-leader" class="mscr scene-panel"><h1 class="mh">Leaderboard</h1><div class="panel-body"><div class="lbwrap"><div id="lbBoards" class="mseg2"><button data-b="match">Singleplayer</button></div><div id="lbRobots" class="mseg2"><button data-r="5829">5829</button></div><div class="lbme"><span id="lbMe"></span><span id="lbState"></span></div><table id="lbTab" class="lbt"></table><p id="lbNote">Top drivers on this robot.</p></div></div><div class="mfoot2"><button class="mbig2">Back</button></div></section></div></body>`);
  await page.evaluate(()=>{
   window.$=id=>document.getElementById(id);window.LB={board:'match',robot:'5829',seq:0};window.LB_BOARDS={match:{hi:true,u:'Points'}};window.ROBOTS={'5829':{}};window.LBC={names:{}};window.RP={key:'5829'};window.S={driverName:'Driver 1'};
   window.lbRobotsSync=()=>{};window.esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');window.lbRepLink=id=>'https://example.invalid/replay/'+id;window.lbRobotName=id=>id;window.lbFmt=(board,value)=>String(value);window.LB_URL='https://example.invalid/api/lb';
   window.fetch=async()=>({ok:true,json:async()=>({entries:Array.from({length:5},(_,i)=>({name:'Driver '+(i+1),robot:'5829',value:500-i*75,rep:'run'+(i+1)}))})});
  });
  await page.addScriptTag({content:renderer});
  for(const mine of [1,2,3]){
   await page.evaluate(mine=>{S.driverName='Driver '+mine;lbLoad();},mine);await page.waitForFunction(()=>document.querySelectorAll('#lbTab .lbrep').length===5);
   // A microtask turn also lets repeated loads commit before computed-style assertions.
   await page.evaluate(()=>Promise.resolve());
   const state=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const c=canvas.getContext('2d',{willReadFrequently:true});
    const rgb=color=>{c.clearRect(0,0,1,1);c.fillStyle=color;c.fillRect(0,0,1,1);return [...c.getImageData(0,0,1,1).data].slice(0,3);};
    const lum=rgb=>rgb.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0),contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
    return {rows:[...document.querySelectorAll('#lbTab tr')].slice(1).map(row=>{const rank=row.querySelector('.rk'),score=row.querySelector('.v'),cell=row.children[1],bg=rgb(getComputedStyle(rank).backgroundColor),fg=rgb(getComputedStyle(rank).color),text=rgb(getComputedStyle(cell).color);return {className:row.className,rank:rank.textContent,score:score.textContent,ink:fg,scoreInk:rgb(getComputedStyle(score).color),background:bg,contrast:contrast(fg,bg),textContrast:contrast(text,rgb(getComputedStyle(cell).backgroundColor)),stripe:getComputedStyle(rank).boxShadow,href:row.querySelector('a').href};}),bounds:[...document.querySelectorAll('#scr-leader,#lbTab')].map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};})};
   });
   assert.deepEqual(state.rows.map(r=>r.rank),['1','2','3','4','5']);assert.deepEqual(state.rows.map(r=>r.score),['500','425','350','275','200']);
   assert.deepEqual(state.rows.slice(0,3).map(r=>r.ink),[[230,197,111],[201,206,214],[223,163,115]],'gold, silver and bronze remain distinct from team accents');
   for(const [i,row]of state.rows.entries()){assert.equal(row.href,'https://example.invalid/replay/run'+(i+1));if(i<3){assert.ok(row.contrast>=4.5&&row.textContrast>=4.5,'podium contrast including current driver '+JSON.stringify(row));assert.deepEqual(row.scoreInk,row.ink);assert.match(row.stripe,/inset/);}else assert.doesNotMatch(row.className,/p\d/);}
   assert.ok(state.rows[mine-1].className.includes('me'));assert.ok(state.bounds.every(b=>b.x>=-1&&b.right<=width+1&&b.y>=-1&&b.bottom<=height+1),'table and panel fit viewport');
   if(mine===1)await page.screenshot({path:path.join(out,'team-medals-'+width+'.png')});
  }
 }
 const cpuMs=await page.evaluate(()=>{const rank=document.querySelector('#lbTab .rk'),t=performance.now();for(let i=0;i<5000;i++)getComputedStyle(rank).color;return performance.now()-t;});
 assert.deepEqual(errors,[]);console.log('PASS built leaderboard medals, real renderer order/replays, all podium current-driver states, contrast and bounds '+JSON.stringify({viewports:2,cpuStyleReadMs:cpuMs})+' ERRORS []');
}finally{await browser.close();}
