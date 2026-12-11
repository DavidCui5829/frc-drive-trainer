// A cached local outline must invalidate for mechanism pose, profile samples, pivot and appendage dimensions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync(process.argv[2]||new URL('../src/sim_src.html',import.meta.url),'utf8');
const code=name=>{const a=src.indexOf('function '+name+'('),b=src.indexOf('\nfunction ',a+1);assert.ok(a>=0&&b>a);return src.slice(a,b);};
const context=vm.createContext({});
vm.runInContext(`const FL={trenchClear:.5652};const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));let samples=[[.1,.2,.4,.1,.2,.5,.1,.2,.6,.1,.2,.7,.1,.2,.8]];let playerMesh={};let RS={hoodDeg:30,turret:0};let RP={kind:'turret',shot:{hoodMin:10,hoodMax:50},turret:{x:.2,y:-.1}};function hoodProfile(){return samples;}
${code('hoodPts')}
${code('appPoints')}
globalThis.get=()=>hoodPts();globalThis.change=code=>eval(code);globalThis.app=b=>appPoints(b);`,context);
const plain=x=>JSON.parse(JSON.stringify(x));
const first=context.get();assert.ok(first.length===1&&first[0].every((v,i)=>Math.abs(v-[.3,.1,.6][i])<1e-12));
assert.equal(context.get(),first,'unchanged hood pose reuses its samples');
context.change('RS.hoodDeg=40');const raised=context.get();assert.equal(raised,first,'changed pose recomputes into the existing output pool');assert.ok(Math.abs(raised[0][2]-.7)<1e-12);
context.change('RS.turret=Math.PI/2');const turned=context.get();assert.ok(Math.abs(turned[0][0])<1e-12&&Math.abs(turned[0][1])<1e-12);
context.change('RP.turret.x=.25');const pivot=context.get();assert.equal(pivot,turned,'changed pivot reuses the output array');assert.ok(Math.abs(pivot[0][0]-.05)<1e-12);
context.change('samples=[[.3,.2,.4,.3,.2,.5,.3,.2,.6,.3,.2,.7,.3,.2,.8]]');const profile=context.get();assert.equal(profile,pivot,'changed profile recomputes pooled coordinates');assert.ok(Math.abs(profile[0][1]-.2)<1e-12);
context.change('RS.hoodDeg=10');assert.deepEqual(plain(context.get()),[]);
const b={app:{x0:.4,x1:.7,hw:.3,hwW:.34}},a=context.app(b);assert.equal(context.app(b),a);b.app={...b.app};assert.equal(context.app(b),a,'new appendage object with same dimensions reuses its outline');
b.app.x1=.8;const extended=context.app(b);assert.notEqual(extended,a);assert.ok(extended.every(p=>p[0]<=.8+1e-9));b.app.hwW=.4;assert.notEqual(context.app(b),extended);b.app.x0=.3;assert.ok(context.app(b).some(p=>p[0]===.3));
console.log('PASS hood/intake outline cache invalidation ERRORS []');
