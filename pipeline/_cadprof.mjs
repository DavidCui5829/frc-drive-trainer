// profile the importer's core on real CAD: load, transform, pieces, measure; and what part names the exports carry
import { loadCad, measure } from '/home/user/xav/pipeline/import/measure.mjs';

const src=process.argv[2],t=()=>performance.now();let a=t();
const cad=await loadCad(src,src.endsWith('.glb')?{rotations:[{axis:'x',degrees:0}]}:{});const tLoad=t()-a;
let nodes=0,meshes=0,tris=0;const names=new Map();
for(const p of cad.parts){for(const n of p.doc.getRoot().listNodes()){nodes++;const m=n.getMesh();if(m){meshes++;for(const pr of m.listPrimitives()){const ix=pr.getIndices();tris+=(ix?ix.getCount():pr.getAttribute('POSITION').getCount())/3;}}
  const nm=(n.getName()||'').replace(/<\d+>|\d+$/g,'').trim();if(nm)names.set(nm,(names.get(nm)||0)+1);}}
a=t();const M=measure(cad);const tMeasure=t()-a;
// pieces over every mesh (what the editor does for meshes with no named parent)
a=t();let pc=0;
for(const p of cad.parts)for(const n of p.doc.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;for(const pr of m.listPrimitives()){const V=pr.getAttribute('POSITION').getArray(),ix=pr.getIndices();const P=RobotCAD.pieces(V instanceof Float32Array?V:Float32Array.from(V),ix?ix.getArray():null);pc+=P.count;}}
const tPieces=t()-a;
console.log(JSON.stringify({src:src.split('/').slice(-2).join('/'),files:cad.parts.length,nodes,meshes,tris:Math.round(tris),pieces:pc,ms:{load:Math.round(tLoad),measure:Math.round(tMeasure),pieces:Math.round(tPieces)},modX:M.modX&&+M.modX.toFixed(3),notes:M.notes}));
console.log('names:',[...names].sort((x,y)=>y[1]-x[1]).slice(0,40).map(([k,v])=>k+(v>1?'×'+v:'')).join(' | '));
