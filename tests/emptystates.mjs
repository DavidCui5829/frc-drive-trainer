// "Nothing here yet" screens (2026-11-27):
// 1. Replays with none: says what gets recorded and what a replay is for; "Play a match" opens the match setup; on a phone
//    the button keeps its size (phone rules give buttons flex:1, which stretched it the height of the panel).
// 2. PathPlanner with nothing imported: the field says what will show on it, Last run says what a run reports; Edit,
//    Download and Clear wait for something to act on, and come back once an auto is imported.
// 3. The robot picker: an "Add your robot" tile after the roster (in the empty slot beside the third robot on a laptop)
//    opens the robot import screen, as the footer's Import robot button does.
//                                                                              node tests/emptystates.mjs <dist>
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,PPLIB=new URL('./pplib/',import.meta.url),URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html';
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
async function open(w,h,touch){const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:!!touch,hasTouch:!!touch});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[],"robots":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f});
    if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await ctx.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,driverName:'Alex',quality:'low',arena:false,autoMode:'drive'}));});
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(w+'x'+h+': '+e.message));
  await page.goto(URL0,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
  return {ctx,page};}

// a laptop
{const {ctx,page}=await open(1366,768,false);
  // 1. Replays
  await page.evaluate(()=>nav('replays'));await page.waitForFunction(()=>document.querySelector('#rpList .rp-empty'),null,{timeout:10000});
  const rp=await page.evaluate(()=>{const e=document.querySelector('#rpList .rp-empty'),go=e.querySelector('.rp-empty-go'),r=go.getBoundingClientRect();return {title:e.querySelector('b')?.textContent,text:e.textContent,go:go.textContent,h:Math.round(r.height)};});
  await page.click('#rpList .rp-empty-go');const after=await page.evaluate(()=>mScreen);
  console.log('replays',JSON.stringify({...rp,text:rp.text.slice(0,90),after}));
  ok(rp.title==='No replays yet'&&/Singleplayer, Splitscreen/.test(rp.text)&&/video/.test(rp.text),'Replays says what gets recorded and what a replay is for');
  ok(rp.go==='Play a match'&&after==='single','"Play a match" opens the match setup (went to '+after+')');
  // 2. PathPlanner
  await page.evaluate(()=>{closeMenu&&closeMenu();openMenu();nav('autos');});await page.waitForTimeout(600);
  const pp0=await page.evaluate(()=>({info:document.querySelector('#ppInfo .pp-empty')?.textContent||'',last:$('ppLast').textContent,edit:$('ppEdit').disabled,zip:$('ppZip').disabled,clear:$('ppClear').disabled,run:$('ppRun').disabled,fresh:!$('ppNew').disabled}));
  console.log('pathplanner empty',JSON.stringify(pp0));
  ok(/New auto/.test(pp0.info)&&/paths show on this field/.test(pp0.info),'PathPlanner: the field says what will show on it');
  ok(/Run an auto in a match/.test(pp0.last),'PathPlanner: Last run says what a run reports');
  ok(pp0.edit&&pp0.zip&&pp0.clear&&pp0.run&&pp0.fresh,'PathPlanner: Edit, Download, Clear and Run wait for an auto; New auto stays available');
  const files=[];for(const [sub,n] of [['autos','Fixture Drive.auto'],['paths','Neutral Loop.path']])files.push([n,await fs.readFile(new URL(sub+'/'+n,PPLIB),'utf8')]);
  const pp1=await page.evaluate(async files=>{await ppaImport(files.map(([n,t])=>new File([t],n)),false);ppaUi();return {sel:PPA.sel,info:!!document.querySelector('#ppInfo .pp-empty'),edit:$('ppEdit').disabled,zip:$('ppZip').disabled,clear:$('ppClear').disabled};},files);
  console.log('pathplanner imported',JSON.stringify(pp1));
  ok(pp1.sel==='Fixture Drive'&&!pp1.info&&!pp1.edit&&!pp1.zip&&!pp1.clear,'PathPlanner: with an auto imported, its details replace the note and Edit, Download and Clear come back');
  await page.evaluate(()=>{window.confirm=()=>true;$('ppClear').click();});   // it asks first
  // 3. the robot picker
  await page.evaluate(()=>{closeMenu&&closeMenu();openMenu();nav('robots');});await page.waitForTimeout(800);
  const rb=await page.evaluate(()=>{const g=$('rGrid'),tiles=[...g.querySelectorAll('.rtile')],add=g.querySelector('.radd');if(!add)return {add:false};const a=add.getBoundingClientRect(),last=tiles.at(-1).getBoundingClientRect(),cs=getComputedStyle(add);
    return {add:true,last:g.lastElementChild===add,tiles:tiles.length,besideLast:Math.abs(a.top-last.top)<2&&a.left>last.right,newRow:a.top>last.bottom-2&&Math.abs(a.left-tiles[0].getBoundingClientRect().left)<2,roster:ROSTER.length,w:Math.round(a.width),lastW:Math.round(last.width),border:cs.borderTopStyle,text:add.textContent};});
  await page.click('#rGrid .radd');const where=await page.evaluate(()=>mScreen);
  console.log('robots',JSON.stringify({...rb,where}));
  ok(rb.add&&rb.last&&rb.tiles===rb.roster,'the robot picker ends with an Add your robot tile');
  ok((rb.besideLast||rb.newRow)&&Math.abs(rb.w-rb.lastW)<2,'laptop: it fills the slot after the last robot (beside it, or the next row when that row is full), the same width');
  ok(rb.border==='dashed'&&/Add your robot/.test(rb.text||''),'it is drawn as a dashed "Add your robot" slot');
  ok(where==='rimport','it opens the robot import screen (went to '+where+')');
  await ctx.close();}
// a phone: the Replays button keeps its size; the add tile is in the grid
{const {ctx,page}=await open(400,890,true);
  await page.evaluate(()=>nav('replays'));await page.waitForFunction(()=>document.querySelector('#rpList .rp-empty-go'),null,{timeout:10000});
  const h=await page.evaluate(()=>Math.round(document.querySelector('#rpList .rp-empty-go').getBoundingClientRect().height));
  await page.evaluate(()=>{closeMenu&&closeMenu();openMenu();nav('robots');});await page.waitForTimeout(800);
  const add=await page.evaluate(()=>{const a=document.querySelector('#rGrid .radd');if(!a)return null;a.scrollIntoView({block:'center'});const r=a.getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height),seen:r.top>=0&&r.bottom<=innerHeight};});
  console.log('phone',JSON.stringify({button:h,add}));
  ok(h>=36&&h<=60,'phone: "Play a match" keeps its size ('+h+' px tall)');ok(add&&add.seen&&add.w>100&&add.h>100,'phone: the Add your robot tile is in the grid');
  await ctx.close();}
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS empty screens: Replays, PathPlanner and the robot picker say what goes there and offer the next step ERRORS []');process.exit(ck.length||errs.length?1:0);
