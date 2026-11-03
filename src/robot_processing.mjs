// DOM-free CAD processing shared by the browser worker and Node regression/profiling tools.
import {Document, WebIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression} from '@gltf-transform/extensions';
import {MeshoptSimplifier as MS} from 'meshoptimizer-v1';
import './robot_cad.js';
import './robot_interior.js';
const RC=globalThis.RobotCAD;
const colorKey=c=>c.slice(0,3).map(v=>(+v).toFixed(2)).join(',');

export async function optimizeRobot(input, options, progress=()=>{}) {
  await MS.ready;
  const {fixed,mech}=input,meas=RC.measure(fixed,mech.flat()),sorted=RC.sortChassis(fixed,meas),buckets=new Map();
  const add=(group,key,color,V,ix,twoSided)=>{if(!ix.length)return;const id=group+'|'+key;let b=buckets.get(id);if(!b)buckets.set(id,b={group,key,color,parts:[],n:0,twoSided:false});b.parts.push({V,ix});b.n+=ix.length;b.twoSided||=!!twoSided;};
  const ck=c=>(c[3]<.99?'t_':'c_')+c.slice(0,3).map(v=>Math.round(v*100)).join('_');
  /* only the bumper's own fabric colour becomes the bumper (recoloured per alliance in the sim); lettering and anything
     else in the bumper band keeps its own colour, so the team's numbers and their style stay as in the CAD */
  const bk=sorted.bumperColor?sorted.bumperColor.map(v=>v.toFixed(3)).join(','):null,isFab=c=>!bk||(c||[.5,.5,.5]).slice(0,3).map(v=>(+v).toFixed(3)).join(',')===bk;
  /* a flopper (what stands above the trench opening over the hopper) is its own node so the sim can move it */
  const FL=options.flopper,flopSplit=(V,ix)=>{if(!FL)return [ix,null];const a=[],b=[];for(let t=0;t<ix.length;t+=3){let x=0,y=0,z=0;for(let k=0;k<3;k++){const q=ix[t+k]*3;x+=V[q];y+=V[q+1];z+=V[q+2];}x/=3;y/=3;z/=-3;
      (y>FL.t&&x>=FL.x0&&x<=FL.x1&&z>=FL.y0&&z<=FL.y1?b:a).push(ix[t],ix[t+1],ix[t+2]);}return [Uint32Array.from(a),b.length?Uint32Array.from(b):null];};
  fixed.forEach((r,i)=>{const [kp,fl]=flopSplit(r.V,sorted.parts[i].keep);add('chassis',ck(r.color),r.color,r.V,kp,r.twoSided);if(fl)add('chassis','flop_'+ck(r.color),r.color,r.V,fl,r.twoSided);if(isFab(r.color))add('chassis','bumper',[...(sorted.bumperColor||[.1,.1,.1]),1],r.V,sorted.parts[i].bumper,r.twoSided);else{const B=meas.bumper,V=r.V,ix=sorted.parts[i].bumper,lt=[],ot=[];   // lettering: on the bumper's outer face (9128's digits are flat decals on it); never reduced past recognition
    for(let t=0;t<ix.length;t+=3){let x=0,z=0;for(let k=0;k<3;k++){x+=V[ix[t+k]*3];z+=V[ix[t+k]*3+2];}x/=3;z/=3;const face=B&&(x<B.x0+0.012||x>B.x1-0.012||z<B.z0+0.012||z>B.z1-0.012);(face?lt:ot).push(ix[t],ix[t+1],ix[t+2]);}
    add('chassis','letter_'+ck(r.color),r.color,V,Uint32Array.from(lt),r.twoSided);add('chassis',ck(r.color),r.color,V,Uint32Array.from(ot),r.twoSided);}});
  // a flopper riding on a sliding mechanism (9128's cage on its hopper slide) is split from it too: it slides with it, and squashes
  mech.forEach((list,i)=>{const lin=['hopper','slide','linear'].includes(options.mechs&&options.mechs[i]&&options.mechs[i].type);list.forEach(r=>{const [kp,fl]=lin?flopSplit(r.V,r.ix):[r.ix,null];add('m'+i,ck(r.color),r.color,r.V,kp,r.twoSided);if(fl)add('m'+i,'flop_'+ck(r.color),r.color,r.V,fl,r.twoSided);});});
  const welded=[];let done=0;
  for(const b of buckets.values()){
    progress('Joining CAD parts',++done,buckets.size);
    // Keep indexing through the join: expanding every triangle to three fresh vertices multiplied weld work/memory.
    const P=new Float32Array(b.parts.reduce((s,p)=>s+p.V.length,0)),I=new Uint32Array(b.n);let o=0,j=0;
    for(const {V,ix} of b.parts){P.set(V,o);const base=o/3;for(const k of ix)I[j++]=base+k;o+=V.length;}
    b.parts=null;const w=RC.weld(P,I,1e-4);if(w.ix.length)welded.push({b,w});
  }
  const ratio=Math.min(.95,(options.budget||150000)/welded.reduce((s,g)=>s+g.w.ix.length/3,0)),geometry=[];done=0;let tris=0;
  for(const {b,w} of welded){
    progress('Reducing detail and protecting plates',++done,welded.length);
    // Meshoptimizer preserves open-boundary topology itself. Locking *every* border vertex prevents redundant CAD
    // edge segments from collapsing. Keep explicit plate corners and hole extrema, with a fixed 2.5 mm error budget.
    const I=w.ix.length>300&&!b.key.startsWith('letter_')?MS.simplifyWithAttributes(w.ix,w.V,3,new Float32Array(0),0,[],RC.plateLocks(w.V,w.ix),Math.max(36,Math.floor(w.ix.length*ratio/3)*3),.0025,['ErrorAbsolute'])[0]:w.ix;
    if(I.length){tris+=I.length/3;geometry.push({b,w,I});}
  }
  if(tris>options.maxTris){
    for(const g of geometry){g.baseI=g.I;const f=RC.plateFeatures(g.w.V,g.I);g.locks=f.locks;for(let t=0;t<f.faces.length;t++)if(f.faces[t])for(let k=0;k<3;k++)g.locks[g.I[t*3+k]]=1;}
    for(const error of [.004,.006]){tris=0;for(const g of geometry){if(g.b.key.startsWith('letter_')){tris+=g.I.length/3;continue;}g.I=MS.simplifyWithAttributes(g.baseI,g.w.V,3,new Float32Array(0),0,[],g.locks,Math.min(g.baseI.length,Math.max(36,Math.floor(g.baseI.length*.65/3)*3)),error,['ErrorAbsolute'])[0];tris+=g.I.length/3;}if(tris<=options.maxTris)break;}
  }
  /* still too many (some exports split every part into one mesh per face and their protected plate edges add up: 9128's
     smaller export kept 656 k): reduce further without the plate protection, a few mm of error, rather than refuse the
     robot; the shape stays, fine plate detail goes first */
  /* collapses across the open face borders are allowed (Permissive; not Prune, which dropped the bumper lettering); as
     the very last resort, clustering by position (sloppy) */
  if(tris>options.maxTris){for(const error of [.006,.01,.016]){const target=options.maxTris/Math.max(1,tris)*0.95;let n=0;for(const g of geometry){if(g.b.key.startsWith('letter_')){n+=g.I.length/3;continue;}const src=g.baseI||g.I;g.I=MS.simplifyWithAttributes(src,g.w.V,3,new Float32Array(0),0,[],null,Math.min(src.length,Math.max(36,Math.floor(src.length*target/3)*3)),error,['ErrorAbsolute','Permissive'])[0];n+=g.I.length/3;}tris=n;if(tris<=options.maxTris)break;}}
  if(tris>options.maxTris){const target=options.maxTris/Math.max(1,tris)*0.9;let n=0;for(const g of geometry){if(g.I.length<300||g.b.key.startsWith('letter_')){n+=g.I.length/3;continue;}g.I=MS.simplifySloppy(g.I,g.w.V,3,null,Math.max(36,Math.floor(g.I.length*target/3)*3),0.01)[0];n+=g.I.length/3;}tris=n;}
  if(tris>options.maxTris)throw new Error('The model still has '+Math.round(tris/1000)+' k triangles with its plates protected (limit '+Math.round(options.maxTris/1000)+' k). Remove small CAD detail before importing.');
  done=0;const meshes=geometry.map(({b,w,I})=>{progress('Preparing surfaces',++done,geometry.length);return {...b,...RC.creaseNormals(w.V,I,38)};});
  return {meshes,tris,meas};
}

export async function encodeRobot(result, options, encoder, progress=()=>{}) {
  progress('Encoding the simulator model',0,1);
  const doc=new Document(),buffer=doc.createBuffer(),scene=doc.createScene(),root=doc.createNode('robot'),chassis=doc.createNode('chassis');scene.addChild(root);root.addChild(chassis);
  const nodes=[];
  options.slots.forEach((s,i)=>{if(!s||!result.meshes.some(m=>m.group==='m'+i))return;const pv=options.mechs[i].pivot,g=doc.createNode(s.name),inner=doc.createNode(s.name+'_geo');let outer=g;
    if(s.sign)g.setExtras({sign:s.sign});if(s.mirror){outer=doc.createNode(s.name+'_rev').setScale([-1,1,1]);outer.addChild(g);inner.setScale([-1,1,1]);}
    inner.setTranslation([s.mirror?pv[0]:-pv[0],-pv[1],-pv[2]]);g.addChild(inner);nodes[i]={g,inner,outer,pv,parent:s.parent};
  });
  nodes.forEach(n=>{if(!n)return;const p=n.parent>=0&&nodes[n.parent];n.outer.setTranslation(p?n.pv.map((v,i)=>v-p.pv[i]):n.pv);(p?p.g:root).addChild(n.outer);});
  const materials=new Map(),clear=new Set(options.clear||[]);
  let flopNode=null;
  for(const m of result.meshes){const i=m.group==='chassis'?-1:+m.group.slice(1);let target=i<0?chassis:nodes[i]?.inner;if(!target)continue;
    if(i<0&&m.key.startsWith('flop_')){if(!flopNode){flopNode=doc.createNode('flopper');chassis.addChild(flopNode);}target=flopNode;}
    else if(i>=0&&m.key.startsWith('flop_')){const n=nodes[i];if(!n.flop){n.flop=doc.createNode('flopper_'+i);n.inner.addChild(n.flop);}target=n.flop;}
    let material=materials.get(m.key);if(!material){const tr=clear.has(colorKey(m.color));material=doc.createMaterial(m.key).setBaseColorFactor([...m.color.slice(0,3),tr?.32:1]).setMetallicFactor(0).setRoughnessFactor(tr?.15:.6).setDoubleSided(!!(tr||m.twoSided)).setExtras({riColor:colorKey(m.color),riTwoSided:!!m.twoSided});if(tr)material.setAlphaMode('BLEND');materials.set(m.key,material);}else if(m.twoSided){material.setDoubleSided(true);material.setExtras({...material.getExtras(),riTwoSided:true});}
    const pos=doc.createAccessor().setBuffer(buffer).setType('VEC3').setArray(m.V),normal=doc.createAccessor().setBuffer(buffer).setType('VEC3').setArray(m.N),index=doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(m.V.length/3<65536?Uint16Array.from(m.ix):m.ix);
    const primitive=doc.createPrimitive().setAttribute('POSITION',pos).setAttribute('NORMAL',normal).setIndices(index).setMaterial(material);target.addChild(doc.createNode(m.key).setMesh(doc.createMesh(m.key).addPrimitive(primitive)));
  }
  const io=new WebIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({'draco3d.encoder':encoder});
  const fieldGroups=new Map();for(const mesh of result.meshes){if(mesh.key==='bumper')continue;let L=fieldGroups.get(mesh.group);if(!L)fieldGroups.set(mesh.group,L=[]);L.push(mesh);}
  const interior=[];for(const [group,parts] of fieldGroups){progress('Building CAD fuel contacts',interior.length,fieldGroups.size);const F=RobotInterior.build(parts);if(F){const node=group==='chassis'?chassis:nodes[+group.slice(1)]?.g;if(node)interior.push({...await RobotInterior.pack(F),name:node.getName(),rest:Array.from(node.getWorldMatrix())});}}
  doc.getRoot().setExtras({riInterior:interior});
  doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({encodeSpeed:5,decodeSpeed:7,quantizationBits:{POSITION:16,NORMAL:12,TEX_COORD:14,COLOR:10,GENERIC:12}});
  const bytes=await io.writeBinary(doc);return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
}
