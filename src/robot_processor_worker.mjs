import {optimizeRobot,encodeRobot} from './robot_processing.mjs';
import './robot_cad.js';
let input,options;
const progress=(stage,done,total)=>self.postMessage({type:'progress',stage,done,total});
self.onmessage=async({data:m})=>{
  try{
    if(m.type==='rollers'){const fields=m.groups.map(g=>({name:g.name,rest:g.rest,rollers:RobotIntake.rollers(g.parts)}));self.postMessage({type:'result',fields});return;}
    if(m.type==='interior'){const fields=[];for(const g of m.groups){const F=RobotInterior.build(g.parts);if(F)fields.push({...F,name:g.name,rest:g.rest});}self.postMessage({type:'result',fields},fields.map(f=>f.d.buffer));return;}
    if(m.type==='start'){options=m.options;input={fixed:[],mech:options.mechs.map(()=>[]),A:[],B:[]};return;}
    if(m.type==='append'){for(const r of m.records){const target=r.list==='mech'?input.mech[r.owner]:input[r.list];delete r.list;delete r.owner;target.push(r);}return;}
    if(m.type!=='run')return;
    if(options.action==='motions'||options.action==='poses'){
      progress('Finding moving parts',0,1);const r=options.action==='motions'?RobotCAD.diffMotions(input.A,options.motions):RobotCAD.diffPoses(input.A,input.B),transfer=[];
      for(const g of r.groups||[])for(const p of g.parts){p.tris=Uint32Array.from(p.tris);transfer.push(p.tris.buffer);}self.postMessage({type:'result',result:r},transfer);return;
    }
    const r=await optimizeRobot(input,options,progress);input=null;
    progress('Loading model compression',0,1);importScripts(options.encoderJS);const response=await fetch(options.encoderWasm);if(!response.ok)throw new Error('Could not load the model encoder');
    const encoder=await DracoEncoderModule({wasmBinary:await response.arrayBuffer()}),glb=await encodeRobot(r,options,encoder,progress);
    self.postMessage({type:'result',result:{glb,tris:r.tris,meas:r.meas,S:options.slots,rawSize:r.meshes.reduce((s,m)=>s+m.V.byteLength+m.N.byteLength+m.ix.byteLength,0)}},[glb]);
  }catch(e){self.postMessage({type:'error',message:e.message||String(e)});}
};
