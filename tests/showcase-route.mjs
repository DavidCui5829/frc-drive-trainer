// Analytic presentation route: no physics, lift, tilt or collision calls.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync('src/home-showcase.js','utf8');
const start=source.indexOf('function showcaseDriveRoute('),end=source.indexOf('\nfunction applyShowcaseDrive()',start);
assert.ok(start>=0&&end>start,'Pure showcase route exists');
const context={Math};vm.createContext(context);vm.runInContext(source.slice(start,end),context);
const route=(phase,t)=>context.showcaseDriveRoute({x:2.1,y:2.4,height:0},phase,t);
const close=(a,b,tolerance=1e-9)=>assert.ok(Math.abs(a-b)<tolerance,`${a} differs from ${b}`);
const footprint=[{key:'5829',hx:.44,hy:.44},{key:'9995',hx:.4085,hy:.472}].map(robot=>({...robot,ex:robot.hx*Math.cos(.45)+robot.hy*Math.sin(.45),ey:robot.hx*Math.sin(.45)+robot.hy*Math.cos(.45)}));
let previous=route('leaving',0),minimumLaneMargin=Infinity;
for(let i=0;i<=10000;i++){
 const point=route('leaving',i/10000);close(point.height,0);
 assert.ok(point.x>=2.1-1e-9&&point.x<=6.5+1e-9,'Stay inside field along x');
 assert.ok(point.y>=1.285/2-1e-9&&point.y<=2.4+1e-9,'No perimeter crossing');
 assert.ok(Math.hypot(point.x-previous.x,point.y-previous.y)<.001,'Continuous calm route');
 for(const robot of footprint){
   assert.ok(point.x-robot.ex>0&&point.x+robot.ex<16.54&&point.y-robot.ey>0&&point.y+robot.ey<8.07,'Entire stock bumper footprint remains inside perimeter');
   if(point.x+robot.ex>=4.03&&point.x-robot.ex<=5.22){
     assert.ok(point.y+robot.ey<1.285,'Entire footprint crosses trench lane without overlapping bump');
     minimumLaneMargin=Math.min(minimumLaneMargin,point.y-robot.ey,1.285-point.y-robot.ey);
   }
 }
 previous=point;
}
close(route('leaving',1).x,6.5);close(route('leaving',1).y,1.285/2);
for(let i=0;i<=1000;i++){const point=route('entering',i/1000);close(point.x,2.1);close(point.height,0);assert.ok(point.y>=2.4-1e-9&&point.y<=6.7+1e-9);}
for(const phase of ['holding','idle']){const point=route(phase,.5);close(point.x,2.1);close(point.y,2.4);close(point.height,0);}
const apply=source.slice(end,source.indexOf('\nfunction advanceShowcaseTurn',end));
assert.ok(!/bump\s*=|bump\(|height\s*\+=|\.step\(|collision/.test(apply),'No bump interaction, lift or collision work');
assert.match(apply,/rotation\.set\(0,menuStartAngle,0\)/,'Fixed heading with no pitch/roll');
console.log('SHOWCASE ROUTE VERIFIED '+JSON.stringify({samples:11002,trenchCenterY:1.285/2,minimumStockBumperLaneMarginM:minimumLaneMargin,groundHeightM:0}));
