// Game modes stay plug-ins (docs/GAME_MODES.md), and comments never hide code. No browser; node tests/gamemodes.test.mjs
// For every src/games/*.js (the _template too):
//   1. it registers cleanly: registerGame() (the core's own registry code, run in a sandbox) accepts it, its id is its
//      file name, every robot has a menu card and a matching key, defaultRobot is one of them, hooks are functions
//   2. the core never names it: no top-level name of the game's file and not its id appear in src/sim_src.html, so
//      the core reaches a game only through its hooks
//   3. it has a test, tests/<id>.mjs, run by tests/run_all.sh
// And across the core, src/*.js and src/games/*.js: no // comment on a line of code holds code itself (a trailing
// // comment swallowed code added after it four times: replay clean-up, a substation wall, a scoring pose, a fuel check).
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const root=new URL('..',import.meta.url).pathname,read=f=>fs.readFileSync(root+f,'utf8');
const core=read('src/sim_src.html'),suite=read('tests/run_all.sh'),fails=[];
const i=core.indexOf('const GAMES={},GAME_HOOKS='),j=core.indexOf('/*__GAMES__*/');
assert.ok(i>0&&j>i,'the core has the game registry before its /*__GAMES__*/ placeholder');
const registry=core.slice(i,j);
const hookDefaults=vm.runInNewContext(registry+';GAME_HOOKS',{});
const games=fs.readdirSync(root+'src/games').filter(f=>f.endsWith('.js')).sort();
assert.ok(games.some(f=>!f.startsWith('_')),'at least one game mode');
for(const f of games){
  const src=read('src/games/'+f),template=f.startsWith('_');
  // 1. registers cleanly. Top-level code may read the saved settings and constants only; everything else is lazy
  const ctx={S:{field:''},window:{},L:16.54,W:8.07,IN:0.0254,TAU:2*Math.PI,match:{},GAME:{score:{}}};
  try{vm.runInNewContext(registry+'\n'+src+'\nthis.__G=GAMES;',ctx,{filename:f});}catch(e){fails.push(f+': does not load on its own ('+e.message+')');continue;}
  const ids=Object.keys(ctx.__G);if(ids.length!==1){fails.push(f+': registers '+ids.length+' games');continue;}
  const g=ctx.__G[ids[0]],id=g.id;
  if(!template&&id!==f.slice(0,-3))fails.push(f+': id '+id+' is not its file name');
  if(!/^[a-z][a-z0-9]{1,11}$/.test(id))fails.push(f+': id '+id+' is not short lower-case letters and digits');
  const keys=Object.keys(g.robots);if(!keys.length)fails.push(f+': no robots');
  if(!g.robots[g.defaultRobot])fails.push(f+': defaultRobot '+g.defaultRobot+' is not one of its robots');
  for(const k of keys){if(g.robots[k].key!==k)fails.push(`${f}: robot ${k} has key ${g.robots[k].key}`);const I=g.info[k];if(!I||!I.num||!I.name)fails.push(`${f}: robot ${k} has no menu card (info.${k}.num/name)`);}
  for(const [k,v] of Object.entries(hookDefaults))if(v===null&&g[k]!==null&&typeof g[k]!=='function')fails.push(`${f}: hook ${k} is not a function`);
  if(!Array.isArray(g.blockedScreens)||!Array.isArray(g.padTakes))fails.push(f+': blockedScreens and padTakes are lists');
  // 2. the core never names it
  const names=new Set();for(const m of src.matchAll(/^(?:function\s+([A-Za-z_$][\w$]*)|const\s+([A-Za-z_$][\w$]*)\s*=)/gm))names.add(m[1]||m[2]);
  for(const n of names)if(new RegExp('(?<![\\w$])'+n.replace(/\$/g,'\\$')+'(?![\\w$])').test(core))fails.push(`the core names ${n} from ${f}: reach it through a hook`);
  if(!template&&(core.includes(`'${id}'`)||core.includes(`"${id}"`)))fails.push(`the core names the game '${id}': use GM and its hooks`);
  // 3. it has a test in the suite
  if(!template){if(!fs.existsSync(root+'tests/'+id+'.mjs'))fails.push(f+': no tests/'+id+'.mjs');else if(!suite.includes('tests/'+id+'.mjs'))fails.push(f+': tests/'+id+'.mjs is not in tests/run_all.sh');}
}
// comments that hold code: a // comment after code on a line whose text has a statement in it
function swallowed(file,text){const out=[];text.split('\n').forEach((line,n)=>{let q=null,esc=false;
  for(let k=0;k<line.length-1;k++){const c=line[k];if(esc){esc=false;continue;}if(c==='\\'){esc=true;continue;}
    if(q){if(c===q)q=null;continue;}if(c==='"'||c==="'"||c==='`'){q=c;continue;}
    if(c==='/'&&line[k+1]==='*'){const e=line.indexOf('*/',k+2);if(e<0)break;k=e+1;continue;}
    if(c==='/'&&line[k+1]==='/'){if(line[k-1]===':'||!line.slice(0,k).trim())break;   // a URL, or a comment line of its own
      const com=line.slice(k+2);
      if(/\b(if|for|while|switch)\(|[;}]\s*(const|let|var)\s+[\w$]+\s*=|[;}]\s*[A-Za-z_$][\w$.]*\(|\)\s*\{|=>\s*\{|[\w$]\([^()]*\);/.test(com))out.push(`${file}:${n+1}: //${com.slice(0,90)}`);
      break;}}});return out;}
const sources=['src/sim_src.html',...fs.readdirSync(root+'src').filter(f=>f.endsWith('.js')).map(f=>'src/'+f),...games.map(f=>'src/games/'+f)];
for(const f of sources)fails.push(...swallowed(f,read(f)).map(s=>'a comment holds code: '+s));
console.log(fails.length?'FAIL '+fails.join('\n  '):`PASS game modes: ${games.length} files register cleanly, the core names none of them, each has its test; no comment hides code in ${sources.length} sources ERRORS []`);
process.exit(fails.length?1:0);
