import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../src/sim_src.html', import.meta.url), 'utf8');
const section = (from, to) => source.slice(source.indexOf(from), source.indexOf(to, source.indexOf(from)));
const context = vm.createContext({ assert });
vm.runInContext(`
const ONL={rtt:42,inQ:10},RS={deploy:0,slide:0,push:0,hoodDeg:10,hood:0,turret:0,want:false};
let RP={intake:{type:'slapdown'},kind:'dumper',shot:{hoodMin:10,hoodMax:60}},drawn;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),importedRobot=()=>false,slapRateNow=()=>1/.28;
const IMPORT_PUSH_X=2,PUSH_M_PER_ROT=.305/18.497;
${source.match(/^const MECH_POSE=.*$/m)[0]}
function updateNet(){}
function animateMechanisms(){drawn={...RS};}
${section('function animateComps(', 'function animateMechanisms(')}
${section('function netMechLead(', '/* puts the scene')}
function row(deploy,slide=0,ack=9,age=0){const r=[];r[18]=deploy;r[19]=slide;r[20]=30;r[21]=1;r[31]=ack;r[32]=age;return r;}
const view=()=>ONL.mech.view;

// First press has a local render pose on the first frame. The buffered/fuel pose stays at rest.
RS.want=true;
netMechLead(16,.016,row(0),true);
assert.ok(view().deploy>.05&&view().deploy<.06);
assert.equal(view().hoodDeg,30);
assert.equal(view().turret,1);
animateComps(null,view());
assert.equal(drawn.deploy,view().deploy);
assert.equal(drawn.hoodDeg,30);
assert.equal(RS.deploy,0);
assert.equal(RS.hoodDeg,10);

// Releasing the intake button keeps the 5829 arm deploying. Retraction is its own action.
RS.want=false;
netMechLead(32,.016,row(0),true);
assert.ok(view().deploy>.1);
assert.equal(view().slide,0);
netMechLead(48,.016,row(.2,.1,10,.01),true);
assert.equal(view().deploy,.2);
assert.equal(view().slide,.1);
RS.retract=true;
netMechLead(64,.016,row(.2,.1,10,.01),true);
assert.ok(view().deploy<.15);
netMechLead(80,.016,row(.2,.1),false);
assert.equal(view().deploy,.2);

// An acknowledged command which stays blocked returns to the host angle promptly.
ONL.mech=null;RS.want=true;RS.retract=false;
netMechLead(100,.016,row(0),true);
netMechLead(132,.016,row(0),true);
const peak=view().deploy;
netMechLead(148,.016,row(0,0,10,.05),true);
assert.ok(view().deploy<peak);
for(let t=164;t<300;t+=16)netMechLead(t,.016,row(0,0,11,.06),true);
assert.equal(view().deploy,0);

// The linear intake ramps from rest, with coherent local slide and push presentation.
RP={kind:'turret',intake:{type:'slide'},push:{ext:.3,ret:.12}};
netMechLead(300,.016,row(0),true);
assert.ok(view().deploy>0&&view().deploy<.002);
assert.equal(view().slide,view().deploy);
assert.equal(view().push,.3*view().deploy);
RS.want=false;RS.retract=true;
netMechLead(316,.016,row(.4,.4),true);
assert.equal(view().deploy,.4);
`, context);
console.log('PASS first input preview, host reconciliation, disabled controls, fresh shooter pose and rendering isolation ERRORS []');
