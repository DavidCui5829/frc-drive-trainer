// Robot model audit (2026-12-18): how much of each connected CAD piece survives simplification. The field's batch clustering had
// cut holes in thin plates (the driver-station shelves); build_robot.mjs simplifies each mesh and clusters any over 3,000
// triangles to half, so every piece is checked the same way: seeded samples on its surface before simplification, each one
// counted when the simplified mesh of the same node (any material) passes within TOL. Used by build_robot.mjs with AUDIT=<json>.
const TOL=+(process.env.AUDIT_TOL||0.003),MIN_DIAG=+(process.env.AUDIT_MIN||0.03);
const mul=(m,v)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]];
function meshTris(node){const m=node.getWorldMatrix(),T=[],v=[0,0,0];for(const p of node.getMesh().listPrimitives()){const pa=p.getAttribute('POSITION'),ix=p.getIndices();if(!pa||!ix)continue;
  const P=[];for(let i=0;i<pa.getCount();i++){pa.getElement(i,v);P.push(mul(m,v));}const I=ix.getArray();for(let i=0;i+2<I.length;i+=3)T.push([P[I[i]],P[I[i+1]],P[I[i+2]],p.getMaterial()?.getName()||'']);}return T;}
export function auditSnapshot(doc){const snap=[];for(const node of doc.getRoot().listNodes())if(node.getMesh())snap.push({node,name:node.getName(),tris:meshTris(node)});return snap;}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function d2(p,a,b,c){const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2_=dot(ac,ap);if(d1<=0&&d2_<=0)return dot(ap,ap);const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return dot(bp,bp);
  const vc=d1*d4-d3*d2_;if(vc<=0&&d1>=0&&d3<=0){const v=d1/(d1-d3),q=[a[0]+v*ab[0]-p[0],a[1]+v*ab[1]-p[1],a[2]+v*ab[2]-p[2]];return dot(q,q);}const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return dot(cp,cp);
  const vb=d5*d2_-d1*d6;if(vb<=0&&d2_>=0&&d6<=0){const w=d2_/(d2_-d6),q=[a[0]+w*ac[0]-p[0],a[1]+w*ac[1]-p[1],a[2]+w*ac[2]-p[2]];return dot(q,q);}const va=d3*d6-d5*d4;
  if(va<=0&&d4-d3>=0&&d5-d6>=0){const w=(d4-d3)/((d4-d3)+(d5-d6)),q=[b[0]+w*(c[0]-b[0])-p[0],b[1]+w*(c[1]-b[1])-p[1],b[2]+w*(c[2]-b[2])-p[2]];return dot(q,q);}
  const den=1/(va+vb+vc),v=vb*den,w=vc*den,q=[a[0]+ab[0]*v+ac[0]*w-p[0],a[1]+ab[1]*v+ac[1]*w-p[1],a[2]+ab[2]*v+ac[2]*w-p[2]];return dot(q,q);}
export function auditReport(snap){let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;const rows=[];let pieces=0;
  for(const {node,name,tris} of snap){const after=node.getMesh()?meshTris(node):[];const C=0.01,grid=new Map(),key=(i,j,k)=>i+','+j+','+k;
    for(const t of after){const lo=[0,1,2].map(a=>Math.floor((Math.min(t[0][a],t[1][a],t[2][a])-TOL)/C)),hi=[0,1,2].map(a=>Math.floor((Math.max(t[0][a],t[1][a],t[2][a])+TOL)/C));
      for(let i=lo[0];i<=hi[0];i++)for(let j=lo[1];j<=hi[1];j++)for(let k=lo[2];k<=hi[2];k++){const K=key(i,j,k);(grid.get(K)||grid.set(K,[]).get(K)).push(t);}}
    const near=p=>{const L=grid.get(key(Math.floor(p[0]/C),Math.floor(p[1]/C),Math.floor(p[2]/C)));if(!L)return false;for(const t of L)if(d2(p,t[0],t[1],t[2])<TOL*TOL)return true;return false;};
    // connected pieces of the source (shared corner positions to 0.1 mm)
    const id=new Map(),par=[];const vid=p=>{const k=Math.round(p[0]*1e4)+','+Math.round(p[1]*1e4)+','+Math.round(p[2]*1e4);if(!id.has(k)){id.set(k,par.length);par.push(par.length);}return id.get(k);};
    const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x];}return x;};const tv=tris.map(t=>[vid(t[0]),vid(t[1]),vid(t[2])]);for(const [a,b,c] of tv){par[f(a)]=f(b);par[f(b)]=f(c);}
    const groups=new Map();tris.forEach((t,i)=>{const r=f(tv[i][0]);(groups.get(r)||groups.set(r,[]).get(r)).push(t);});
    for(const g of groups.values()){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];let area=0;const cum=[];for(const t of g){for(const p of t.slice(0,3))for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],p[a]);hi[a]=Math.max(hi[a],p[a]);}
        const u=sub(t[1],t[0]),w=sub(t[2],t[0]);area+=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2;cum.push(area);}
      const diag=Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);if(diag<MIN_DIAG||!(area>0))continue;pieces++;
      const N=Math.max(30,Math.min(300,Math.round(area*20000)));let ok=0;
      for(let s=0;s<N;s++){const r=rnd()*area;let a=0,b=cum.length-1;while(a<b){const m=(a+b)>>1;if(cum[m]<r)a=m+1;else b=m;}const t=g[a];let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v;}
        if(near([0,1,2].map(k=>t[0][k]+u*(t[1][k]-t[0][k])+v*(t[2][k]-t[0][k]))))ok++;}
      rows.push({node:name,cover:+(ok/N).toFixed(3),diag:+diag.toFixed(3),areaCm2:+(area*1e4).toFixed(1),mat:g[0][3],at:lo.map((x,k)=>+((x+hi[k])/2).toFixed(3)),tris:g.length});}}
  rows.sort((a,b)=>a.cover-b.cover);return {pieces,tol:TOL,minDiag:MIN_DIAG,rows};}
