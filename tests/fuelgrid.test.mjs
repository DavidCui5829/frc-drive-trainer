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
// Recompute positions/order and freeze awake membership BEFORE each pass, never from a sleep timer changed mid-pass.
function reference(rows,steps){const c=vm.createContext({});vm.runInContext('const BALL_R=.075;'+globals+`;globalThis.run=(rows,steps)=>{
  for(let s=0;s<steps;s++)for(let pass=0;pass<3;pass++){const n=rows.length,key=rows.map(o=>Math.min(GW-2,Math.max(1,((o.x/GCELL)|0)+1))*GH+Math.min(GH-2,Math.max(1,((o.y/GCELL)|0)+1)));
    const ord=[...rows.keys()].sort((a,b)=>key[a]-key[b]||a-b),pos=new Array(n);ord.forEach((i,p)=>pos[i]=p);
    const R2=4*BALL_R*BALL_R,aw=ord.filter(i=>!(rows[i].sl>0.4)),scheduled=new Set(aw);
    for(const ia of aw){const p=pos[ia];
      for(const off of GOFF9)for(const ic of ord){if(key[ic]!==key[ia]+off||ic===ia)continue;const q=pos[ic];if(scheduled.has(ic)&&q<p)continue;
        if(q<p)fuelPair(rows[ic],rows[ia],pass,R2);else fuelPair(rows[ia],rows[ic],pass,R2);}}}
  return JSON.stringify(rows);};`,c);return c.run(rows,steps);}
function create(block){const c=vm.createContext({});vm.runInContext('const BALL_R=.075;'+globals+`;const trace=[],pair=fuelPair;
fuelPair=(a,b,pass,r)=>{if(a.id!==undefined&&b.id!==undefined)trace.push([a.id,b.id,pass]);return pair(a,b,pass,r);};
function contacts(){const full=true,dt0=0.002,bots=[],sd=null;`+block+`};globalThis.run=(rows,steps)=>{trace.length=0;GL.length=0;GL.push(...rows);for(let i=0;i<steps;i++)contacts();return JSON.stringify(GL);};
globalThis.trace=trace;globalThis.finalGrid=()=>GL.every((o,i)=>GKEY[i]===Math.min(GW-2,Math.max(1,((o.x/GCELL)|0)+1))*GH+Math.min(GH-2,Math.max(1,((o.y/GCELL)|0)+1)))&&GLP.every((o,i)=>o===GL[i]);
globalThis.stack=rows=>{STK_O.length=STK_P.length=0;for(const o of rows)if(o.z>.095){STK_O.push(o);STK_P.push(o.x,o.y,o.z);}return run(rows,1);};
globalThis.support=fuelOnFuel;`,c);
  c.run.trace=c.trace;c.run.finalGrid=c.finalGrid;c.run.stack=c.stack;c.run.support=c.support;return c.run;}
const actual=create(block);
// A sleeping ball earlier in cell order wakes when the moving rightmost ball hits it. On pass 1 it must
// contact the sleeping ball on its left, without waiting for the next fuel step. The previous schedule missed it.
const wake=[{id:0,x:1.01,y:1,z:.075,vx:0,vy:0,sl:1},{id:1,x:1.15,y:1,z:.075,vx:0,vy:0,sl:1},{id:2,x:1.29,y:1,z:.075,vx:-1,vy:0,sl:0}];
const awake=JSON.parse(actual(wake,1));assert.ok(actual.trace.some(([a,b,pass])=>a===0&&b===1&&pass===1),'newly woken earlier ball must contact its other neighbour in the next pass');
assert.equal(awake[0].sl,0,'the contact chain wakes the next sleeping ball');assert.ok(awake[0].vx<0,'normal impulse reaches the next ball during this solve');assert.ok(actual.finalGrid(),'final grid indexes separated positions');
// No forces or initial velocities: resolving an overlapping supported pile must not manufacture kinetic energy.
// The removed position/dt feedback gave a resting upper ball horizontal speed solely from the penetration repair.
const resting=JSON.parse(actual.stack([{x:1,y:1,z:.18,vx:0,vy:0,vz:0,sl:0},{x:1.1,y:1,z:.075,vx:0,vy:0,vz:0,sl:0}]));
assert.ok(resting.some(o=>o.x!==1&&o.x!==1.1),'fixture exercises position repair');
assert.ok(resting.every(o=>o.vx===0&&o.vy===0&&o.vz===0),'position-only stack repair must add no velocity');
// Removing that feedback must preserve gravity-driven rolling off a ball, rather than freezing the supported fuel.
const lower={x:0,y:0,z:.075,vx:0,vy:0,vz:0},upper={x:.035,y:0,z:.075+Math.sqrt(.15**2-.035**2),vx:0,vy:0,vz:0};
for(let i=0;i<50;i++){upper.vz-=9.81*.004;upper.x+=upper.vx*.004;upper.z+=upper.vz*.004;actual.support(upper,lower,0);}
assert.ok(upper.x>.045&&upper.vx>0,'tangential gravity still rolls fuel off its support');
let seed=34821;const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
let cases=0;
for(const n of [0,1,2,4,40,456,1400,0,8,456])for(let trial=0;trial<6;trial++){
 const rows=[];for(let i=0;i<n;i++){const crowded=trial%2===0;rows.push({x:random()*(crowded?1.2:17)-.2,y:random()*(crowded?1.2:8.5)-.2,vx:(random()-.5)*3,vy:(random()-.5)*3,sl:random()>.5?1:0});}
 const expected=reference(structuredClone(rows),4),result=actual(structuredClone(rows),4);assert.equal(result,expected,`sparse grid differs from the plain reference for ${n} fuel, trial ${trial}`);assert.ok(actual.finalGrid(),`stale grid after ${n} fuel, trial ${trial}`);cases++;
}
const section=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));
const gridContext=vm.createContext({assert,random});
vm.runInContext(`
const BALL_R=.075,L=16.54,W=8.07,FMAP={NX:840,NY:420,RES:.02},FGX=16.67,FGY=8.235;   // REBUILT grid origin (sim: FGX/FGY)
${section('const FIELD_TILE_SHIFT=','function loadFieldMap(')}
${section('function gridAt(','// A swept intake point')}
${globals}
const sd=new Float32Array(FMAP.NX*FMAP.NY).fill(.6);
const obstacleX=16.67-(433+.5)*.02,obstacleY=8.235-(189+.5)*.02;
sd[189*FMAP.NX+433]=.1;sd.minTiles=fieldTiles(sd,false);
const clear=fuelPinClearCells(sd),cell=(x,y)=>(((x/GCELL)|0)+1)*GH+((y/GCELL)|0)+1;
assert.equal(fuelPinClearCells(sd),clear);
assert.equal(clear[cell(4,4)],1);
assert.equal(clear[cell(.2,4)],0);
assert.equal(clear[cell(obstacleX,obstacleY)],0);
let checked=0;
for(let i=0;i<10000;i++){
 const x=random()*L,y=random()*W;
 if(!clear[cell(x,y)])continue;
 assert.ok(Math.min(x,L-x,y,W-y)>.35&&gridAt(sd,x,y,-.5)>.35);
 checked++;
}
assert.ok(checked>5000);
`,gridContext);
console.log(`PASS sparse fuel grid: stack projection, wake chain, final indexing, ${cases} exact reference comparisons and conservative pin cells ERRORS []`);
