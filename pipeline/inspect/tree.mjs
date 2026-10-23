import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const doc=await io.read(process.argv[2]);const re=new RegExp(process.argv[3]||'.','i');
const out=new Map();
function walk(n,path){const nm=n.getName();const p=[...path,nm];if(re.test(nm)){const k=p.slice(0,-1).map(s=>s.replace(/ <\d+>$/,'')).join(' / ')+' >> '+nm.replace(/ <\d+>$/,'');out.set(k,(out.get(k)||0)+1);}for(const c of n.listChildren())walk(c,p);}
for(const n of doc.getRoot().listScenes()[0].listChildren())walk(n,[]);
for(const [k,v] of out)console.log(v,'x',k.slice(0,300));
// top level children names
console.log('TOP:',doc.getRoot().listScenes()[0].listChildren().map(n=>n.getName()).slice(0,60).join(' | '));
