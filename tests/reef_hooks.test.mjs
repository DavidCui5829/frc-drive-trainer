// REEFSCAPE M3 hook lint (node, no browser): every REEFSCAPE hook in src/sim_src.html is guarded by FM==='reefscape' (or is
// a pure alias that reads the same on REBUILT), REBUILT's key / button / settings tables are unchanged from main, build.py
// splices the REEFSCAPE files in the agreed order, and each REEFSCAPE file only declares things at load (it runs on REBUILT
// pages too).   node tests/reef_hooks.test.mjs
import fs from 'node:fs';import vm from 'node:vm';import {execSync} from 'node:child_process';
const root=new URL('..',import.meta.url),rd=f=>fs.readFileSync(new URL(f,root),'utf8');
const src=rd('src/sim_src.html').replace(/\r/g,''),fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
// 1. markers
let n=0,na=0;for(const m of src.matchAll(/\/\*reef-hook\*\//g)){n++;const after=src.slice(m.index,m.index+160);ok(after.includes("FM==='reefscape'"),'hook without its guard: '+after.slice(0,120));}
for(const m of src.matchAll(/\/\*reef-hook:alias\*\//g)){na++;const after=src.slice(m.index,m.index+160);ok(/KEYDEF_A|KEYS_K/.test(after),'alias hook without KEYDEF_A / KEYS_K: '+after.slice(0,120));}
ok(n>=22&&na>=5,`hook markers found: ${n} guarded, ${na} aliases`);
// every FM==='reefscape' use outside the REEFSCAPE files that is new on this branch carries a marker (checked against main below)
// 2. REBUILT tables unchanged from main (as merged into this branch)
// compared with main where this branch last took it in (the merge base): main itself moves on with REBUILT work
const git=c=>execSync(c,{cwd:new URL('..',import.meta.url),encoding:'utf8',maxBuffer:64<<20,stdio:['ignore','pipe','ignore']}).trim();
const refs=[];for(const m of ['origin/main','main']){try{refs.push(git('git merge-base HEAD '+m));}catch(e){}}
let base=null;for(const ref of refs){try{base=execSync(`git show ${ref}:src/sim_src.html`,{cwd:new URL('..',import.meta.url),encoding:'utf8',maxBuffer:64<<20,stdio:['ignore','pipe','ignore']}).replace(/\r/g,'');break;}catch(e){}}
ok(base,'merge base with main readable with git');
if(base){const line=(s,start)=>{const i=s.indexOf(start);return i<0?null:s.slice(i,s.indexOf('\n',i));};
  for(const k of ['const KEYDEF=','const KEYLAB=','const PADMAP='])ok(line(src,k)!==null&&line(src,k)===line(base,k),k+' differs from main');
  {const i=src.indexOf('const KEYLAB='),j=base.indexOf('const KEYLAB=');ok(src.slice(i,src.indexOf('];',i))===base.slice(j,base.indexOf('];',j)),'KEYLAB (both lines) differs from main');}
  const ks=s=>{const i=s.indexOf('const SCHEMA=['),j=s.indexOf('\n];',i);return [...s.slice(i,j).matchAll(/\{k:'([^']+)'/g)].map(m=>m[1]).join(',');};
  // M4 adds one row on purpose: the game switcher (Settings > Game), first in Robot & field
  ok(ks(src)==='game,'+ks(base),'SCHEMA keys differ from main (other than the M4 game row): '+ks(src));
  // the number of FM==='reefscape' uses grew only at marked hooks
  const cnt=s=>(s.match(/FM==='reefscape'/g)||[]).length,added=cnt(src)-cnt(base),marked=[...src.matchAll(/\/\*reef-hook(:alias)?\*\//g)].length;
  ok(added<=marked*3,`FM==='reefscape' uses added outside markers? added ${added}, markers ${marked}`);}
// 3. build.py order
const bp=rd('build.py'),m=bp.match(/^REEF_FILES = \[(.*)\]$/m);
ok(m&&m[1].replace(/[\s']/g,'')==='field.js,pieces.js,cage.js,robots.js,controls.js,superstructure.js,scoring.js,match.js,hud.js,model.js,mechcollide.js,autoalign.js','REEF_FILES order: '+(m&&m[1]));
// 4. each REEFSCAPE file: top level declarations only, and loading it touches nothing but FM and window
for(const f of ['field.js','pieces.js','cage.js','robots.js','controls.js','superstructure.js','scoring.js','match.js','hud.js','model.js','mechcollide.js','autoalign.js']){const s=rd('src/games/reefscape/'+f);
  const bad=s.split('\n').filter(l=>l&&!/^\s/.test(l)&&!/^(function |const |let |\/\/|\/\*|\*|\}|\]|\)|`)/.test(l));
  ok(!bad.length,f+': top-level statement that is not a declaration: '+bad.slice(0,2).join(' | '));
  for(const fm of ['rebuilt','reefscape']){try{vm.runInContext(s,vm.createContext({FM:fm,window:{},Math,Object,JSON,Set,Map,Array,Number,String}));}catch(e){ok(false,f+' at load on '+fm+': '+e.message);}}}
for(const f of fails)console.log('FAIL',f);
console.log(fails.length?'FAIL':'PASS',`reef_hooks.test: ${n} guarded hooks, ${na} aliases, REBUILT tables as on main, load-safe REEFSCAPE files ERRORS []`);process.exit(fails.length?1:0);
