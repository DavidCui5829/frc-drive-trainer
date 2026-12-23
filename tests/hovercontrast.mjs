// Every button's text can be read, also while the pointer is on it (2026-12-23): the selected auto turned dark on dark under the pointer, because the hover rule changed the background of a selected row and not
// its text. Each button of every menu screen and of the settings is put in the hover state through the browser's own switch, and its text's contrast with what is behind it must be 3:1 (disabled ones: not looked at).
//   node tests/hovercontrast.mjs [dist]
import { chromium } from 'playwright';import path from 'node:path';
const dir=path.resolve(process.argv[2]||'dist'),V=path.resolve('tests/vendor')+'/',errs=[],b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:1366,height:768}});
p.on('pageerror',e=>errs.push(e.message));
await p.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:V+f,contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await p.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',gfx:'low',driverName:'x',autoMode:'off'}));});
await p.goto('file://'+dir+'/index.html',{waitUntil:'commit'});await p.waitForFunction(()=>(window.__robotLoaded||window.__cadLoaded)&&LD.done&&FMAP.ready,null,{timeout:150000});
await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation:none!important}'});
/* a small PathPlanner project, so that the autos' screen has a row, selected */
await p.evaluate(()=>{window.__noDraw=1;const wp=(x,y,nx,ny,px,py)=>({anchor:{x,y},prevControl:px==null?null:{x:px,y:py},nextControl:nx==null?null:{x:nx,y:ny},isLocked:false,linkedName:null});
  window.__pp=[['A.path',{version:'2025.0',waypoints:[wp(2,2,3,2),wp(4,3,null,null,3,3)],rotationTargets:[],constraintZones:[],pointTowardsZones:[],eventMarkers:[],globalConstraints:{maxVelocity:3,maxAcceleration:3,maxAngularVelocity:540,maxAngularAcceleration:720,nominalVoltage:12,unlimited:false},goalEndState:{velocity:0,rotation:0},reversed:false,folder:null,idealStartingState:{velocity:0,rotation:0},useDefaultConstraints:false}],
    ['Demo.auto',{version:'2025.0',command:{type:'sequential',data:{commands:[{type:'path',data:{pathName:'A'}}]}},resetOdom:true,folder:'Folder',choreoAuto:false}]].map(([n,j])=>({name:n,mimeType:'application/json',buffer:JSON.stringify(j)}));});
const pp=(await p.evaluate(()=>window.__pp)).map(f=>({...f,buffer:Buffer.from(f.buffer)}));
const cdp=await p.context().newCDPSession(p);await cdp.send('DOM.enable');await cdp.send('CSS.enable');
const measure=()=>p.evaluate(()=>{const rgb=s=>{const m=s.match(/[\d.]+/g).map(Number);return [m[0],m[1],m[2],m[3]===undefined?1:m[3]];},lum=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*f[0]+.7152*f[1]+.0722*f[2];};
  const out=[];for(const e of document.querySelectorAll('[data-hc]')){const walk=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;while((n=walk.nextNode())){if(!n.textContent.trim())continue;const t=n.parentElement;if(!t.offsetParent)continue;const g=getComputedStyle(t);if(g.visibility==='hidden'||+g.opacity<.2)continue;
      let under=[0,0,0,0],picture=false;for(let q=t;q&&under[3]<.999;q=q.parentElement){const s=getComputedStyle(q);if(/gradient|url/.test(s.backgroundImage)){picture=true;break;}const c=rgb(s.backgroundColor),k=c[3]*(1-under[3]);under=[0,1,2].map(i=>under[i]+c[i]*k).concat(under[3]+k);}
      if(picture)continue;const back=[0,1,2].map(i=>under[i]+20*(1-under[3])),c=rgb(g.color),a=c[3]*+g.opacity,ink=[0,1,2].map(i=>c[i]*a+back[i]*(1-a)),A=lum(ink),B=lum(back);
      out.push([e.dataset.hc,n.textContent.trim().slice(0,28),+((Math.max(A,B)+.05)/(Math.min(A,B)+.05)).toFixed(2),(e.getAttribute('aria-pressed')==='true'||e.getAttribute('aria-selected')==='true'||/\b(on|go|sel)\b/.test(e.className))?'selected':'']);}}return out;});
const bad=new Map();let looked=0;
async function look(name){await p.waitForTimeout(150);
  const n=await p.evaluate(()=>{document.querySelectorAll('[data-hc]').forEach(e=>e.removeAttribute('data-hc'));let i=0;for(const e of document.querySelectorAll('button,a[href],[role=tab],summary,select')){if(!e.offsetParent||e.disabled||e.closest('[inert],[hidden]'))continue;const r=e.getBoundingClientRect();if(r.width<4||r.height<4)continue;e.dataset.hc=i++;}return i;});
  const {root}=await cdp.send('DOM.getDocument',{depth:0}),{nodeIds}=await cdp.send('DOM.querySelectorAll',{nodeId:root.nodeId,selector:'[data-hc]'});
  for(const state of ['','hover']){if(state)for(const nodeId of nodeIds)await cdp.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:['hover']});
    for(const [i,text,c,sel] of await measure()){looked++;if(c<3)bad.set(name+' | '+text+' | '+(state||'plain')+(sel?' '+sel:''),c);}}
  for(const nodeId of nodeIds)await cdp.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:[]});return n;}
for(const s of ['home','solo','multiplayer','robot','robots','leader','replays','drills','autos','rimport','news','rules']){if(!await p.evaluate(s=>{if(!document.getElementById('scr-'+s))return false;nav(s);return true;},s))continue;
  if(s==='autos'){await p.setInputFiles('#ppFilesIn',pp).catch(()=>errs.push('no file input for paths'));await p.waitForFunction(()=>document.querySelector('.pprow[aria-pressed=true]'),null,{timeout:8000}).catch(()=>errs.push('no auto in the list'));}
  await look(s);}
await p.evaluate(()=>nav('settings'));for(const t of await p.evaluate(()=>[...document.querySelectorAll('#setTabs [data-tab]')].map(e=>e.dataset.tab))){await p.evaluate(t=>document.querySelector('#setTabs [data-tab="'+t+'"]').click(),t);await look('settings '+t);}
for(const [k,c] of bad)console.log('  '+c+':1  '+k);
console.log((bad.size||looked<400?'FAIL ':'PASS ')+bad.size+' of '+looked+' button texts cannot be read (contrast under 3:1), plain and under the pointer');console.log('ERRORS',JSON.stringify(errs));await b.close();
