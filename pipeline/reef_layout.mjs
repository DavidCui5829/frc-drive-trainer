// REEFSCAPE (FRC 2025) field layout from the official field CAD: reef branches and troughs, coral stations, processors,
// barge nets and cages, staged marks, starting lines, driver stations. Merges into the JSON written by build_field.mjs
// (tags + coral/algae positions) and adds the collision grid it was built for.
//
// usage: node reef_layout.mjs <reefscape field.glb (CAD axes)> <build_field json> <out json> [--wpilib <2025-reefscape-welded.json>]
//   [--res --x0 --y0 --nx --ny]  (grid; defaults to the reefscape grid in field_games.mjs)
// CAD axes: x toward the blue alliance wall, y toward the scoring table side, z up, metres, origin at field centre
// (the same frame as WPILib's 2025 field JSON and as field_m.json for REBUILT).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import fs from 'fs';
import { parseArgs, game, gridFrom, REEF_CAGE } from './field_games.mjs';

const {pos,opt}=parseArgs(process.argv.slice(2));
const [glbPath,buildJson,outPath]=pos;
const GRID=gridFrom(game('reefscape'),opt);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco3d.createDecoderModule()});
const doc=await io.read(glbPath);
const R=v=>Array.isArray(v)?v.map(R):+v.toFixed(4);

// every mesh node: {name, el (top-level element), v (world vertices, flat)}
const parts=[];const t=[0,0,0];
for(const g of doc.getRoot().listScenes()[0].listChildren())for(const el of g.listChildren()){const elName=el.getName();
  el.traverse(c=>{const m=c.getMesh();if(!m)return;const w=c.getWorldMatrix();const vs=[];
    for(const p of m.listPrimitives()){const a=p.getAttribute('POSITION');for(let i=0;i<a.getCount();i++){a.getElement(i,t);vs.push(w[0]*t[0]+w[4]*t[1]+w[8]*t[2]+w[12],w[1]*t[0]+w[5]*t[1]+w[9]*t[2]+w[13],w[2]*t[0]+w[6]*t[1]+w[10]*t[2]+w[14]);}}
    parts.push({name:c.getName(),el:elName,v:Float64Array.from(vs)});});}
const find=(nameRe,elRe)=>parts.filter(p=>nameRe.test(p.name)&&(!elRe||elRe.test(p.el)));
const bbox=v=>{const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<v.length;i+=3)for(let k=0;k<3;k++){if(v[i+k]<mn[k])mn[k]=v[i+k];if(v[i+k]>mx[k])mx[k]=v[i+k];}return {mn,mx,c:[0,1,2].map(k=>(mn[k]+mx[k])/2)};};
const mean=v=>{const s=[0,0,0];for(let i=0;i<v.length;i+=3)for(let k=0;k<3;k++)s[k]+=v[i+k];return s.map(x=>x/(v.length/3));};
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);};
const filt=(v,f)=>{const o=[];for(let i=0;i<v.length;i+=3){const p=[v[i],v[i+1],v[i+2]];if(f(p))o.push(...p);}return Float64Array.from(o);};
// principal axis (largest variance) of a point set, by power iteration on the covariance
function axis(v,smallest=false){const c=mean(v);const C=[[0,0,0],[0,0,0],[0,0,0]];for(let i=0;i<v.length;i+=3){const d=[v[i]-c[0],v[i+1]-c[1],v[i+2]-c[2]];for(let a=0;a<3;a++)for(let b=0;b<3;b++)C[a][b]+=d[a]*d[b];}
  const tr=C[0][0]+C[1][1]+C[2][2];const M=smallest?C.map((r,a)=>r.map((x,b)=>(a===b?tr:0)-x)):C;
  let e=[0.577,0.577,0.577];for(let it=0;it<200;it++){e=norm([0,1,2].map(a=>dot(M[a],e)));}return e;}
const notes=[];

// ---- field size, alliance walls, driver stations
const plates=find(/^FE-00004-01$/,/^FE-2025-03$/);
const wallX=Math.min(...plates.map(p=>Math.min(...[...filt(p.v,()=>true)].filter((_,i)=>i%3===0).map(Math.abs))));
const rails=find(/^FE-0000[89]$|^FE-00010$/,/^FE-2025-02/);
const railY=Math.min(...rails.map(p=>{let m=1e9;for(let i=1;i<p.v.length;i+=3)m=Math.min(m,Math.abs(p.v[i]));return m;}));
const ds={blue:[],red:[]};for(const p of plates){const b=bbox(p.v);(b.c[0]>0?ds.blue:ds.red).push(b.c[1]);}
ds.blue.sort((a,b)=>a-b);ds.red.sort((a,b)=>b-a);   // station 1 = driver's left: blue drivers face -x (left = -y), red face +x (left = +y)
notes.push('driverStations: centre y of the diamond-plate base (FE-00004-01) of each driver station in the CAD; station 1 is the driver\'s left (blue: -y, red: +y).');
notes.push('The official STEP has no driver-station polycarbonate panels above the diamond plate (manual 5.6: 107 cm transparent sheet, top rail at ~1.98 m); only the plate, shelf and top rail are modelled.');

// ---- tags (from build_field) for face/station lookups
const B=JSON.parse(fs.readFileSync(buildJson,'utf8'));
const tagPos=new Map();for(const tg of B.tags){const a=tagPos.get(tg.id)||[];a.push(tg.c);tagPos.set(tg.id,a);}
const tagC=id=>{const a=tagPos.get(id);return [0,1,2].map(k=>a.reduce((s,c)=>s+c[k],0)/a.length);};
const tagIdsIn=elRe=>{const ids=new Set();for(const p of find(/^FE-00083-Vinyl_FE-00083-ID\d+-Vinyl$/,elRe))ids.add(+p.name.match(/ID(\d+)/)[1]);return [...ids];};

// ---- reefs
const ALL={blue:{sgn:1,el:/^GE-25300_Blue$/},red:{sgn:-1,el:/^GE-25300_Red$/}};
const reef={};let maxTilt=0;
const ang=(p,c,sgn)=>{let a=Math.atan2(sgn*(p[1]-c[1]),sgn*(p[0]-c[0]))*180/Math.PI;if(a<=-30)a+=360;return a;};
for(const [al,{sgn,el}] of Object.entries(ALL)){
  const base=find(/^GE-25303$/,el)[0];const C=bbox(base.v).c;
  const pipes=find(/^GE-25301-02$/,el).map(p=>{const lo=filt(p.v,q=>q[2]<0.3);return {p,xy:mean(lo),caps:[]};});
  const caps=find(/^GE-25301-03$/,el);const bent=find(/^GE-25301-01$/,el);
  if(pipes.length!==12||caps.length!==36)throw new Error(al+' reef: expected 12 pipes and 36 caps, got '+pipes.length+'/'+caps.length);
  for(const cp of caps){const cc=mean(cp.v);let best=null,bd=1e9;for(const pp of pipes){const d=Math.hypot(cc[0]-pp.xy[0],cc[1]-pp.xy[1]);if(d<bd){bd=d;best=pp;}}best.caps.push({cp,cc});}
  pipes.forEach(pp=>{pp.a=ang(pp.xy,C,sgn);});pipes.sort((a,b)=>a.a-b.a);
  const branches={};
  pipes.forEach((pp,i)=>{const L='ABCDEFGHIJKL'[i];if(pp.caps.length!==3)throw new Error('pipe '+L+' has '+pp.caps.length+' caps');pp.caps.sort((a,b)=>a.cc[2]-b.cc[2]);
    const lv={};pp.caps.forEach(({cp,cc},k)=>{
      // pipe axis at the cap: straight cylinders are tessellated as end rings only, so the axis runs from the far ring of the
      // straight segment to the ring under the cap (L2/L3: the straight bent branch piece; L4: the vertical top of the scoring pipe)
      let src=null;if(k<2){let bd=1e9;for(const b of bent){const bc=bbox(b.v);const d=Math.hypot(...sub(bc.c,cc));if(d<bd){bd=d;src=b;}}}else src=pp.p;
      const tipRing=mean(filt(src.v,q=>Math.hypot(...sub(q,cc))<0.045));let far;
      if(k<2){let dm=0;for(let i=0;i<src.v.length;i+=3)dm=Math.max(dm,Math.hypot(src.v[i]-cc[0],src.v[i+1]-cc[1],src.v[i+2]-cc[2]));far=mean(filt(src.v,q=>Math.hypot(...sub(q,cc))>dm-0.03));}
      else{const seg=filt(src.v,q=>Math.hypot(q[0]-tipRing[0],q[1]-tipRing[1])<0.03&&q[2]<tipRing[2]-0.05);let zm=1e9;for(let i=2;i<seg.length;i+=3)zm=Math.min(zm,seg[i]);far=mean(filt(seg,q=>q[2]<zm+0.01));}
      // the far ring is cut obliquely at the weld, which tilts the estimate by 1-4 deg: snap to the manual's geometry
      // (L4 vertical, L2/L3 35 deg up) keeping the measured horizontal heading
      const est=norm(sub(tipRing,far));const hz=norm([est[0],est[1],0]);const s35=Math.sin(35*Math.PI/180),c35=Math.cos(35*Math.PI/180);
      const dir=k===2?[0,0,1]:[hz[0]*c35,hz[1]*c35,s35];
      maxTilt=Math.max(maxTilt,Math.acos(Math.min(1,dot(est,dir)))*180/Math.PI);
      let ext=-1e9;for(let i=0;i<cp.v.length;i+=3)ext=Math.max(ext,dot(sub([cp.v[i],cp.v[i+1],cp.v[i+2]],cc),dir));
      lv['L'+(k+2)]={tip:R(add(cc,mul(dir,ext))),dir:R(dir)};});
    branches[L]={pipe:R([pp.xy[0],pp.xy[1]]),...lv};});
  // faces: tags sorted the same way; face i carries branches 2i, 2i+1
  const ids=tagIdsIn(el).map(id=>({id,c:tagC(id)}));ids.forEach(o=>o.a=ang(o.c,C,sgn));ids.sort((a,b)=>a.a-b.a);
  if(ids.length!==6)throw new Error(al+' reef tags '+ids.length);
  const bumpers=find(/^GE-25302$/,el).map(p=>({p,c:mean(p.v)}));
  const faces=ids.map((o,i)=>{const n=norm([o.c[0]-C[0],o.c[1]-C[1],0]);const tan=[-n[1],n[0],0];
    const bp=bumpers.reduce((b,x)=>dot(sub(x.c,C),n)>dot(sub(b.c,C),n)?x:b);
    const zt=bbox(bp.p.v).mx[2];const top=filt(bp.p.v,q=>q[2]>zt-0.004);let fo=-1e9;for(let k=0;k<top.length;k+=3)fo=Math.max(fo,dot([top[k]-C[0],top[k+1]-C[1],0],n));
    const edge=filt(top,q=>dot([q[0]-C[0],q[1]-C[1],0],n)>fo-0.01);const ts=[];for(let k=0;k<edge.length;k+=3)ts.push(dot([edge[k],edge[k+1],0],tan));
    const ec=mean(edge);
    return {tag:o.id,branches:['ABCDEFGHIJKL'[2*i],'ABCDEFGHIJKL'[2*i+1]],normal:R(n),trough:{centre:R([ec[0],ec[1],zt]),normal:R(n),length:R(Math.max(...ts)-Math.min(...ts)),top:R(zt)}};});
  reef[al]={centre:R([C[0],C[1]]),tags:faces.map(f=>f.tag),faces,branches};
}
notes.push('Reef branch letters A-L follow the game manual (Figure 5-8, FMS tracking): A/B are on the face toward the alliance\'s own driver stations (A on the drivers\' left) and the letters run counterclockwise seen from above. Positions are from the CAD scoring pipes (GE-25301-02/-01) and pipe caps (GE-25301-03).');
notes.push('Branch dir: unit pipe axis out of the tip, set from the game manual (L4 vertical, L2/L3 35 deg up) with the horizontal heading measured in the CAD; the CAD estimate differed by at most '+maxTilt.toFixed(1)+' deg. Branch tip = outer end of the pipe cap along that axis. trough = top front edge of the reef bumper plastic (GE-25302, manual: 46 cm), centre at that edge, length along the face.');

// ---- coral stations
const stations=[];
for(const el of [...new Set(parts.filter(p=>/^GE-25000_/.test(p.el)).map(p=>p.el))]){
  const al=/Blue/.test(el)?'blue':'red';const side=/ 1 Corner/.test(el)?'left':'right';const re=new RegExp('^'+el.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$');
  const tid=tagIdsIn(re)[0];const tv=find(/^FE-00083-Vinyl_FE-00083-ID\d+-Vinyl$/,re)[0];let n=axis(tv.v,true);n=norm([n[0],n[1],0]);const tc=tagC(tid);if(dot(n,tc)>0)n=mul(n,-1);
  const front=find(/^GE-25008$/,re)[0];let off=-1e9;for(let i=0;i<front.v.length;i+=3)off=Math.max(off,dot([front.v[i],front.v[i+1],0],n));
  const ramp=find(/^GE-25014$/,re)[0];const rb=bbox(ramp.v);const lip=filt(ramp.v,q=>q[2]<rb.mn[2]+0.02),high=filt(ramp.v,q=>q[2]>rb.mx[2]-0.02);
  const top=bbox(find(/^GE-25009$/,re)[0].v).mn[2];const bot=rb.mn[2];
  const lc=mean(lip);const c=add([lc[0],lc[1],0],mul(n,off-dot([lc[0],lc[1],0],n)));
  const tan=[-n[1],n[0],0];const ts=[];for(let k=0;k<lip.length;k+=3)ts.push(dot([lip[k],lip[k+1],0],tan));
  stations.push({alliance:al,side,tag:tid,opening:R([c[0],c[1],(bot+top)/2]),bottom:R(bot),top:R(top),width:R(Math.max(...ts)-Math.min(...ts)),inward:R(n),chute:R(norm(sub(mean(lip),mean(high))))});
}
stations.sort((a,b)=>(a.alliance+a.side).localeCompare(b.alliance+b.side));
notes.push('stations: side left/right = the corner by driver station 1/3 (CAD "1 Corner"/"3 Corner"). opening = centre of the chute exit in the field-side plane of the front plastic; bottom = lowest edge of the chute ramp (GE-25014), top = bottom of the upper front plastic (GE-25009); inward = horizontal normal into the field; chute = downhill direction along the ramp.');

// ---- processors (opening in GE-25119, in each guardrail)
const processor={};
for(const [al,elRe] of [['blue',/^FE-2025-02_Blue$/],['red',/^FE-2025-02_Red$/]]){
  const p=find(/^GE-25119$/,elRe)[0];const b=bbox(p.v);
  // the processor tag: nearest tag in the (fixed) build_field list; the CAD labels both processor tags ID16
  const tid=[...tagPos.keys()].reduce((a,id)=>Math.hypot(...sub(tagC(id),b.c).slice(0,2))<Math.hypot(...sub(tagC(a),b.c).slice(0,2))?id:a);
  // the opening is framed by the processor weldment: full-height beams (GE-25120-06) left/right, crossbars (GE-25120-05) below/above
  const beams=find(/^GE-25120-06/,elRe).map(x=>bbox(x.v)).sort((a,b)=>a.c[0]-b.c[0]);const bars=find(/^GE-25120-05$/,elRe).map(x=>bbox(x.v)).sort((a,b)=>a.c[2]-b.c[2]);
  const x0=beams[0].mx[0],x1=beams[beams.length-1].mn[0],z0=bars[0].mx[2],z1=bars[1].mn[2];
  const ny=b.c[1]>0?-1:1;const yFace=ny<0?b.mn[1]:b.mx[1];
  processor[al]={tag:tid,opening:R([(x0+x1)/2,yFace,(z0+z1)/2]),width:R(x1-x0),height:R(z1-z0),bottom:R(z0),normal:[0,ny,0]};
  // which alliance owns it: the processor's tag (blue 16, red 3) must agree with the guardrail name
}
notes.push('processor: opening = the gap framed by the processor weldment (GE-25120-06 beams, GE-25120-05 crossbars), in the field-side plane of the opening panel GE-25119; normal points into the field (manual: 71 x 51 cm, 18 cm above the carpet).');

// ---- barge: nets and cages
const nets=find(/^GE-25228$/,/^GE-25200$/),tubes=find(/^GE-2521[67]$/,/^GE-25200$/);
const barge={nets:{},cages:[]};
for(const nt of nets){const b=bbox(nt.v);const half=b.c[1]<0?-1:1;const al=half<0?'blue':'red';
  let zr=-1e9,xmin=1e9,xmax=-1e9;for(const tb of tubes){const tbb=bbox(tb.v);if(Math.sign(tbb.c[1])!==half)continue;zr=Math.max(zr,tbb.mx[2]);xmin=Math.min(xmin,tbb.mn[0]);xmax=Math.max(xmax,tbb.mx[0]);}
  barge.nets[al]={min:R([xmin,b.mn[1],b.mn[2]]),max:R([xmax,b.mx[1],zr])};}
/* CG1 (docs/REEFSCAPE_DECISIONS.md): every cage hangs DEEP, as the CAD's outer cages (manual 5.4.1: deep cages hang on 19
   links of 1/4 in chain, bottom 3 1/8 in above the carpet; the CAD's middle cages are staged shallow, bottom ~77 cm). The
   reference assembly is the outer red cage nearest the centre (field_games.mjs REEF_CAGE, the same one build_field writes to
   cage_reef.glb); each cage keeps its CAD x/y and takes the reference's heights. barge.cage: the reference's shape and mass
   for the sim's cage physics (pivot, plates, pipes; mass and moment of inertia about the pivot from the parts' sizes,
   steel 7850 kg/m^3, 1 in Schedule 40 pipe per the manual). */
const cageP=parts.filter(p=>p.el==='GE-25200'&&REEF_CAGE.part(bbox(p.v))).map(p=>({name:p.name,b:bbox(p.v)}));
const refP=cageP.filter(p=>REEF_CAGE.ref(p.b)),isFr=re=>p=>re.test(p.name);
{const plates=refP.filter(isFr(/^GE-2520[12]-0[12]$/)).sort((a,b)=>a.b.mn[2]-b.b.mn[2]),pipes=refP.filter(isFr(/^GE-2520[12]-03$/)),cab=refP.filter(isFr(REEF_CAGE.carabiner)).sort((a,b)=>a.b.mn[2]-b.b.mn[2]);
  if(plates.length!==2||pipes.length!==4||cab.length!==2)throw new Error('cage reference: plates '+plates.length+' pipes '+pipes.length+' carabiners '+cab.length);
  const cx=plates[0].b.c[0],cy=plates[0].b.c[1],pz=cab[1].b.mx[2]-REEF_CAGE.pivotDrop,top=plates[1].b.mx[2],bot=plates[0].b.mn[2];
  const RHO=7850,IN=0.0254,OD=1.315*IN,ID=OD-2*0.133*IN;let m=0,mz=0,I=0;   // I: about a level axis through the pivot
  const add=(mass,zc,Ic)=>{m+=mass;mz+=mass*(pz-zc);I+=Ic+mass*(pz-zc)*(pz-zc);};
  for(const p of plates){const e=[0,1,2].map(k=>p.b.mx[k]-p.b.mn[k]),ms=RHO*e[0]*e[1]*e[2];add(ms,p.b.c[2],ms*(e[0]*e[0]+e[2]*e[2])/12);}
  const pipeOff=pipes.reduce((s,p)=>s+Math.abs(p.b.c[0]-cx),0)/4,pipeR=pipes.reduce((s,p)=>s+(p.b.mx[0]-p.b.mn[0])/2,0)/4;
  for(const p of pipes){const Lp=p.b.mx[2]-p.b.mn[2],ms=RHO*Math.PI/4*(OD*OD-ID*ID)*Lp;add(ms,p.b.c[2],ms*(Lp*Lp/12+pipeOff*pipeOff));}
  // chain (19 links of 1/4 in Grade 43, about 1.1 lb/ft) from the top carabiner to the bottom one; carabiners and the eyebolt, about 0.1 / 0.15 kg
  const cz0=cab[0].b.mx[2],cz1=cab[1].b.mn[2],cl=cz1-cz0,cm=1.1*0.4536/0.3048*cl;add(cm,(cz0+cz1)/2,cm*cl*cl/12);
  for(const c of cab)add(0.1,c.b.c[2],0);const eb=refP.find(isFr(/eyebolt/));if(eb)add(0.15,eb.b.c[2],0);
  barge.cage={pivotZ:R(pz),top:R(top),bottom:R(bot),plateHalf:R((plates[0].b.mx[0]-plates[0].b.mn[0])/2),plateT:R(plates[0].b.mx[2]-plates[0].b.mn[2]),
    pipeOff:R(pipeOff),pipeR:R(pipeR),mass:+m.toFixed(2),com:R(mz/m),inertia:+I.toFixed(3)};
  // every cage: its own frame's x/y (bottom plate centre), the reference's heights
  for(const [al,re] of [['red',/^GE-25201-01$/],['blue',/^GE-25202-01$/]])for(const bp of cageP.filter(isFr(re))){const c=bp.b.c;
    barge.cages.push({alliance:al,pos:R([c[0],c[1],top]),bottom:R(bot),pivot:R([c[0],c[1],pz]),deep:true,cadBottom:R(bp.b.mn[2])});}
  void cy;}
barge.cages.sort((a,b)=>a.alliance.localeCompare(b.alliance)||Math.abs(a.pos[1])-Math.abs(b.pos[1]));
const truss=bbox(Float64Array.from(parts.filter(p=>p.el==='GE-25200'&&bbox(p.v).mn[2]>1.45&&bbox(p.v).mn[2]<1.6).flatMap(p=>[...p.v])));
barge.trussBottom=R(truss.mn[2]);
notes.push('barge.nets: box above each NET (GE-25228): x between the net tubes, y along the net, z from the lowest point of the net to the top of the net tubes. Alliance assignment (blue net on the -y half, over the blue cages and ribs GE-25213; red on +y with ribs GE-25214) is inferred from the CAD colours, not stated in the manual: verify.');
notes.push('barge.cages: every cage DEEP (CG1): pos = centre of the top of the cage top plate, bottom = underside of the cage bottom plate, pivot = where the top carabiner hangs in the barge eye nut, all at the heights of the outer (deep) cages in the CAD; x/y from the frame of each cage; cadBottom = the bottom as staged in the CAD (middle cages shallow there, ~77 cm). barge.cage: the reference cage (plates, pipes; mass in kg, com = centre of mass below the pivot, inertia in kg m^2 about a level axis through the pivot, estimated from the part sizes: steel plates and 1 in Schedule 40 pipe, 1/4 in chain). Cages are left out of fieldmap_reef.png and field_reef.glb (they swing: the sim simulates them and draws cage_reef.glb).');

// ---- staged marks, starting lines
const marks=parts.filter(p=>p.el==='Game Piece Tape').map(p=>{const b=bbox(p.v);return {alliance:b.c[0]>0?'blue':'red',pos:R([b.c[0],b.c[1],0])};}).sort((a,b)=>a.alliance.localeCompare(b.alliance)||a.pos[1]-b.pos[1]);
const lines=parts.filter(p=>p.el==='tape_AutoLine').map(p=>bbox(p.v));
const startLine={};for(const b of lines)startLine[b.c[0]>0?'blue':'red']=R(b.c[0]);
const startLineEdges={};for(const b of lines)startLineEdges[b.c[0]>0?'blue':'red']=R([b.mn[0],b.mx[0]]);
notes.push('marks: centres of the 6 CORAL MARK tapes ("Game Piece Tape"); each has a CORAL standing on it with an ALGAE on top (manual 6.3.4). startLine: centre x of each ROBOT STARTING LINE tape (2 in wide; edges in startLineEdges).');

// ---- AprilTag cross-check against WPILib's 2025 welded layout
let tagCheck=null;
// without --wpilib, the tag check already in <out json> is kept (it depends only on the tags, which this script does not change)
if(!opt.wpilib&&fs.existsSync(outPath)){try{const o=JSON.parse(fs.readFileSync(outPath,'utf8'));tagCheck=o.tagCheck||null;const tn=tagCheck&&(o.notes||[]).find(n=>/^tags: /.test(n));if(tn)notes.push(tn);}catch{}}
if(opt.wpilib){const W=JSON.parse(fs.readFileSync(opt.wpilib,'utf8'));let mx=0,worst=null;const per={};
  for(const t of W.tags||W['field-tags']){if(!tagPos.has(t.ID)){per[t.ID]=null;continue;}const c=tagC(t.ID);const p=t.pose.translation;const e=Math.hypot(c[0]-p.x,c[1]-p.y,c[2]-p.z);per[t.ID]=R(e);if(e>mx){mx=e;worst=t.ID;}}
  tagCheck={source:opt.wpilib.split(/[\\/]/).pop(),maxError:R(mx),worstId:worst,perTag:per};
  notes.push('tags: centre of each tag vinyl in the CAD (front and back face listed, as in field_m.json); tagCheck compares their mean with WPILib 2025-reefscape-welded.json (the front faces alone agree within '+(()=>{let m=0;for(const t of W.tags||W["field-tags"]){const p=t.pose.translation;const a=B.tags.filter(x=>x.id===t.ID);if(a.length)m=Math.max(m,Math.min(...a.map(x=>Math.hypot(x.c[0]-p.x,x.c[1]-p.y,x.c[2]-p.z))));}return (m*1000).toFixed(1);})()+' mm).');}

notes.unshift('Frame: x toward the blue alliance wall, y toward the scoring table side, z up, metres, origin at field centre (same as WPILib 2025 field JSON and field_m.json). field.L/W = between the alliance-wall diamond plates and between the guardrail panels.');
notes.push('The CAD labels the red processor AprilTag ID16 (the blue guardrail assembly is reused); build_field renames it to ID 3 (game manual, WPILib).');
notes.push('coral/algae: every game piece in the CAD (126 coral: 6 on the marks, 120 in the four human-player coral holders; 18 algae: 12 on the reefs, 6 on the marks), centres in CAD axes (build_field writes pieces with x negated, as field_m.json fuel; converted back here).');
const out={game:'reefscape',source:'FIRST 2025 REEFSCAPE field CAD (FE-2025.STEP, welded perimeter)',
  grid:GRID,field:{L:R(2*wallX),W:R(2*railY)},allianceWallX:{blue:R(wallX),red:R(-wallX)},driverStations:{blue:R(ds.blue),red:R(ds.red)},
  tags:B.tags,tagCheck,reef,stations,processor,barge,marks,startLine,startLineEdges,coral:B.coral.map(p=>[-p[0],p[1],p[2]]),algae:B.algae.map(p=>[-p[0],p[1],p[2]]),notes};
fs.writeFileSync(outPath,JSON.stringify(out));
console.log('field',out.field,'walls',out.allianceWallX,'ds',out.driverStations);
console.log('reef blue centre',reef.blue.centre,'tags',reef.blue.tags,'| red',reef.red.centre,reef.red.tags);
for(const L of 'ABCL')console.log('blue',L,JSON.stringify(reef.blue.branches[L]));
console.log('blue face0',JSON.stringify(reef.blue.faces[0]));
console.log('stations',JSON.stringify(stations));console.log('processor',JSON.stringify(processor));
console.log('nets',JSON.stringify(barge.nets),'truss bottom',barge.trussBottom);console.log('cages',JSON.stringify(barge.cages));
console.log('marks',JSON.stringify(marks),'startLine',JSON.stringify(startLine));
if(tagCheck)console.log('tag check max error',tagCheck.maxError,'m (id',tagCheck.worstId+')');
console.log(outPath,fs.statSync(outPath).size,'bytes');
