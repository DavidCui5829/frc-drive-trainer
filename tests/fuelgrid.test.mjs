// The sparse fuel broad phase (awake fuel only, 2026-11-13) gives exactly the contacts, in exactly the order, of the same rules
// written plainly without grid bookkeeping: empty, single, crowded, sparse, growing and reset scenes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(process.argv[2]||new URL('../src/sim_src.html',import.meta.url),'utf8');
const a=source.indexOf('const GCELL='),b=source.indexOf('function stepBallsRebuilt(',a),start=source.indexOf('  if(full){const n=GL.length;',b),end=source.indexOf('  // fuel still more than 2 cm',start);
assert.ok(a>=0&&b>a&&start>b&&end>start,'locate the real fuel grid implementation');
const globals=source.slice(a,b),block=source.slice(start,end),sparse=globals.includes('GACTIVE');
assert.ok(sparse,'the optimized grid must be active');
// Reference: the same contact rules written plainly, with no grid bookkeeping. Balls in grid order (cell, then the order they
// came in); in each of the three passes every awake ball (sl <= 0.4), in that order, takes the balls in the 3x3 cells around
// it (cell offsets in GOFF9 order), skipping itself and any awake ball earlier in the order (that one took the pair).
function reference(rows,steps){const c=vm.createContext({});vm.runInContext('const BALL_R=.075;'+globals+`;globalThis.run=(rows,steps)=>{
  for(let s=0;s<steps;s++){const n=rows.length,key=rows.map(o=>Math.min(GW-2,Math.max(1,((o.x/GCELL)|0)+1))*GH+Math.min(GH-2,Math.max(1,((o.y/GCELL)|0)+1)));
    const ord=[...rows.keys()].sort((a,b)=>key[a]-key[b]||a-b),pos=new Array(n);ord.forEach((i,p)=>pos[i]=p);
    const R2=4*BALL_R*BALL_R,aw=ord.filter(i=>!(rows[i].sl>0.4));
    for(let pass=0;pass<3;pass++)for(const ia of aw){const p=pos[ia];
      for(const off of GOFF9)for(const ic of ord){if(key[ic]!==key[ia]+off||ic===ia)continue;const q=pos[ic];if(!(rows[ic].sl>0.4)&&q<p)continue;
        if(q<p)fuelPair(rows[ic],rows[ia],pass,R2);else fuelPair(rows[ia],rows[ic],pass,R2);}}}
  return JSON.stringify(rows);};`,c);return c.run(rows,steps);}
function create(block){const c=vm.createContext({});vm.runInContext('const BALL_R=.075;'+globals+';function contacts(){const full=true,dt0=0.002;'+block+'};globalThis.run=(rows,steps)=>{GL.length=0;GL.push(...rows);for(let i=0;i<steps;i++)contacts();return JSON.stringify(GL);};',c);return c.run;}
const actual=create(block);
let seed=34821;const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
let cases=0;
for(const n of [0,1,2,4,40,456,1400,0,8,456])for(let trial=0;trial<6;trial++){
 const rows=[];for(let i=0;i<n;i++){const crowded=trial%2===0;rows.push({x:random()*(crowded?1.2:17)-.2,y:random()*(crowded?1.2:8.5)-.2,vx:(random()-.5)*3,vy:(random()-.5)*3,sl:random()>.5?1:0});}
 const expected=reference(structuredClone(rows),4),result=actual(structuredClone(rows),4);assert.equal(result,expected,`sparse grid differs from the plain reference for ${n} fuel, trial ${trial}`);cases++;
}
console.log(`PASS sparse fuel grid: ${cases} exact comparisons with the plain reference, including empty/reset/growth ERRORS []`);
