import assert from 'node:assert/strict';
import '../src/robot_intake.js';
const I=globalThis.RobotIntake;
for(const [bx,bz] of [[.343,.45],[.349,.315],[.322,.3]]){
 const T=I.channel({ax:.65,az:.075,bx,bz,y0:-.24,y1:.24});assert.ok(T&&T.ux<0&&T.uz>0);assert.ok(Math.abs(T.ux*T.nx+T.uz*T.nz)<1e-12);
 const far={hx:1,hy:0,hz:.075,hvx:0,hvy:0,hvz:0};assert.equal(I.contact(far,T,.002,true,10.6),false);assert.equal(far.hvz,0);assert.equal(I.atInlet(far,T),false);
 const rear={hx:bx,hy:0,hz:.075};assert.equal(I.atInlet(rear,T),false,'fuel under the robot cannot be collected through the hopper wall');
 const outside={hx:T.ax,hy:.4,hz:.075};assert.equal(I.atInlet(outside,T),false);
 function run(active){const o={hx:T.ax-.004,hy:0,hz:.075,hvx:0,hvy:0,hvz:0};let highest=.075,maxStep=0;for(let i=0;i<1000;i++){const x=o.hx,z=o.hz;o.hvz-=9.81*.002;o.hx+=o.hvx*.002;o.hz+=o.hvz*.002;I.contact(o,T,.002,active,10.6);if(o.hz<.075){o.hz=.075;o.hvz=Math.max(0,o.hvz);}maxStep=Math.max(maxStep,Math.hypot(o.hx-x,o.hz-z));highest=Math.max(highest,o.hz);assert.ok([o.hx,o.hz,o.hvx,o.hvz].every(Number.isFinite));if(I.progress(o,T)>=T.length)return {reached:true,highest,maxStep};}return {reached:false,highest,maxStep};}
 const on=run(true),off=run(false);assert.ok(on.reached&&on.highest>bz-.02,JSON.stringify({bx,bz,on,off}));assert.ok(on.maxStep<.002*10.6,'travel per step stays below the roller surface-speed distance');assert.ok(!off.reached&&off.highest<.09,'stopped rollers cannot lift fuel');
}
const loose={hx:.51,hy:0,hz:.075,hvx:-.6,hvy:0,hvz:0},waiting={hx:.46,hy:0,hz:.195,hvx:0,hvy:0,hvz:0};assert.ok(I.fuelContact(loose,waiting,true));assert.equal(loose.hz,.075);assert.equal(loose.hvz,0);assert.ok(waiting.hx<.46&&waiting.hz>.195&&waiting.hvx<0&&waiting.hvz>0);
const a={hx:0,hy:0,hz:0,hvx:1,hvy:0,hvz:0},b={hx:.14,hy:0,hz:0,hvx:0,hvy:0,hvz:0};I.fuelContact(a,b);assert.ok(Math.abs(a.hvx+b.hvx-1)<1e-12);assert.ok(Math.abs(b.hx-a.hx-.15)<1e-12);
// Actual 9995 regression: contact pressure put admitted fuel 3.5 cm below its sloping guide. It was then
// classified as outside and released halfway up the intake. Repair only normal penetration/closing speed.
{
 const T=I.channel({ax:.64175,az:.075,bx:.322,bz:.3,y0:-.265,y1:.265}),o={hx:.4204489919129706,hy:.08248729208260147,hz:.1876981436626908,hvx:-5.1880769408079095,hvy:.12832843553374346,hvz:.9425798528625446};
 assert.equal(I.near(o,T),false);const p=I.progress(o,T),along=o.hvx*T.ux+o.hvz*T.uz,energy=o.hvx**2+o.hvy**2+o.hvz**2;
 assert.ok(I.confine(o,T));assert.ok(I.near(o,T),'pressure cannot become a false channel exit');
 assert.ok(Math.abs(I.height(o,T)+I.SQUEEZE)<1e-12);assert.ok(Math.abs(I.progress(o,T)-p)<1e-12,'guide correction cannot teleport along the intake');
 assert.ok(Math.abs(o.hvx*T.ux+o.hvz*T.uz-along)<1e-12,'roller-direction velocity is preserved');
 assert.ok(o.hvx**2+o.hvy**2+o.hvz**2<=energy+1e-12,'passive guide cannot add energy');
 const escaped={hx:T.ax+.2,hy:0,hz:.075,hvx:1,hvy:0,hvz:0},before={...escaped};assert.equal(I.confine(escaped,T),false);assert.deepEqual(escaped,before,'fuel physically past the mouth remains free');
}
// Roller traction converges to surface speed, with finite acceleration; it must also brake fuel faster than the roller.
for(const drive of [4,5.3,6.5])for(const initial of [0,2*drive+3]){
 const T=I.channel({ax:1,az:.075,bx:0,bz:.075,y0:-.24,y1:.24}),o={hx:.9,hy:0,hz:.075,hvx:-initial,hvy:0,hvz:0};
 for(let i=0;i<200;i++){const before=o.hvx;I.contact(o,T,.002,true,2*drive);assert.ok(Math.abs(o.hvx-before)<=150*.002+1e-9,'roller traction remains finite (150 m/s^2)');}
 assert.ok(Math.abs(-o.hvx-2*drive)<1e-9,'roller reaches twice the configured drivetrain maximum');
 const v=o.hvx;I.contact(o,T,.002,false,2*drive);assert.equal(o.hvx,v,'unpowered rollers do not drive fuel');
}
console.log('PASS universal intake slope, contact-only drive, stopped motor, rear/side rejection, continuity and queue pressure');
