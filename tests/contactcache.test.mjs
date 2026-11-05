import assert from 'node:assert/strict';
import '../src/robot_contacts.js';
const C=RobotContacts;
const bot=(x,th=0)=>({x,y:1,th,vx:2,vy:.1,w:.2,m:50,I:5,hx:.4,hy:.35,tz:.02,pitch:.1,roll:-.03});
const a=bot(0,.2),b=bot(.7,-.1);
a.parts=[C.rect('bumper',-.4,.4,-.35,.35,.03,.16)];b.parts=[{...a.parts[0]}];
function check(){const A={...a,parts:a.parts.map(p=>({...p}))},B={...b,parts:b.parts.map(p=>({...p}))};
  delete A._contactWorld;delete B._contactWorld;C.collide(A,B);C.collide(a,b);
  for(const k of ['x','y','vx','vy','w'])for(const [p,q]of [[a,A],[b,B]])assert.ok(Math.abs(p[k]-q[k])<1e-10,'cached and fresh contacts agree for '+k);
}
for(let i=0;i<80;i++){a.x=0;b.x=.65+i%3*.01;a.th+=.012;b.pitch+=.001;a.tz=i%2*.01;if(i%5===0)a.parts[0].x1+=.001;check();}
const shapes=a._contactWorld.shapes;C.collide(a,b);assert.equal(a._contactWorld.shapes,shapes,'shape storage is reused');
a.parts=[C.rect('thin hopper',-.3,.7,-.003,.003,.2,.5)];a.x=0;b.x=.5;b.th=Math.PI/2;check();
const f=bot(0),g=bot(.7);check();C.collide(f,g);f.x=0;g.x=.85;f.hx=.5;C.collide(f,g);assert.ok(f.x<0,'fallback geometry follows dimension changes');
console.log('PASS cached robot shape transforms, terrain, in-place geometry edits and fallback dimensions');
