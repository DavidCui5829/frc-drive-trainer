// The sparse fuel broad phase preserves the dense grid's exact contact order and numerical results.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(process.argv[2]||new URL('../src/sim_src.html',import.meta.url),'utf8');
const a=source.indexOf('const GCELL='),b=source.indexOf('function stepBallsRebuilt(',a),start=source.indexOf('  if(full){const n=GL.length;',b),end=source.indexOf('  // fuel still more than 2 cm',start);
assert.ok(a>=0&&b>a&&start>b&&end>start,'locate the real fuel grid implementation');
const globals=source.slice(a,b),block=source.slice(start,end),sparse=globals.includes('GACTIVE');
assert.ok(sparse,'the optimized grid must be active');
const denseBlock=block.replace(/if\(full\)\{const n=GL.length;[\s\S]*?const R2=4\*BALL_R\*BALL_R;/,`if(full){const n=GL.length;const dense=true;if(GORD.length<n){GORD=new Int32Array(n*2);GKEY=new Int32Array(n*2);}GSTART.fill(0);
for(let i=0;i<n;i++){const o=GL[i],gx=Math.min(GW-2,Math.max(1,((o.x/GCELL)|0)+1)),gy=Math.min(GH-2,Math.max(1,((o.y/GCELL)|0)+1)),k=gx*GH+gy;GKEY[i]=k;GSTART[k+1]++;}
for(let k=0;k<GW*GH;k++)GSTART[k+1]+=GSTART[k];GCUR.set(GSTART);for(let i=0;i<n;i++)GORD[GCUR[GKEY[i]]++]=i;
const R2=4*BALL_R*BALL_R;`)
.replace('for(const k of GACTIVE){const a0=GSTART[k],a1=GEND[k];','for(let k=0;k<GW*GH;k++){const a0=GSTART[k],a1=GSTART[k+1];if(a0===a1)continue;')
.replace('const nk=k+GOFF[f],b1=GEND[nk];if(!b1)continue;const b0=GSTART[nk];','const nk=k+GOFF[f],b0=GSTART[nk],b1=GSTART[nk+1];if(b0===b1)continue;');
function create(block){const c=vm.createContext({});vm.runInContext('const BALL_R=.075;'+globals+';function contacts(){const full=true;'+block+'};globalThis.run=(rows,steps)=>{GL.length=0;GL.push(...rows);for(let i=0;i<steps;i++)contacts();return JSON.stringify(GL);};',c);return c.run;}
const actual=create(block),reference=create(denseBlock);
let seed=34821;const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
let cases=0;
for(const n of [0,1,2,4,40,456,1400,0,8,456])for(let trial=0;trial<6;trial++){
 const rows=[];for(let i=0;i<n;i++){const crowded=trial%2===0;rows.push({x:random()*(crowded?1.2:17)-.2,y:random()*(crowded?1.2:8.5)-.2,vx:(random()-.5)*3,vy:(random()-.5)*3,sl:random()>.5?1:0});}
 const expected=reference(structuredClone(rows),4),result=actual(structuredClone(rows),4);assert.equal(result,expected,`contact order/results changed for ${n} fuel, trial ${trial}`);cases++;
}
console.log(`PASS sparse fuel grid: ${cases} exact dense-grid comparisons, including empty/reset/growth ERRORS []`);
