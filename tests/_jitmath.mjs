// TEMPORARY: Math results in each V8 tier (forced with flags) against the generic builtin call.
import { chromium } from 'playwright';
const variants={default:'',maglevOnly:'--no-turbofan',noMaglev:'--no-maglev',sparkplugOnly:'--no-maglev --no-turbofan',interpOnly:'--no-sparkplug --no-maglev --no-turbofan'};
for(const [name,flags] of Object.entries(variants)){const b=await chromium.launch({args:flags?['--js-flags='+flags]:[]});const p=await b.newPage();
  const out=await p.evaluate(()=>{const N=200000,xs=new Float64Array(N),ys=new Float64Array(N);let s=777;const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
    for(let i=0;i<N;i++){xs[i]=(r()-.5)*1000*Math.pow(10,-4*r());ys[i]=(r()-.5)*100*Math.pow(10,-4*r());}
    const res={};
    const tests={hypot:[(x,y)=>Math.hypot(x,y),(x,y)=>Reflect.apply(Math.hypot,null,[x,y])],sin:[x=>Math.sin(x),x=>Reflect.apply(Math.sin,null,[x])],
      cos:[x=>Math.cos(x),x=>Reflect.apply(Math.cos,null,[x])],atan2:[(x,y)=>Math.atan2(x,y),(x,y)=>Reflect.apply(Math.atan2,null,[x,y])],
      tanh:[x=>Math.tanh(x/50),x=>Reflect.apply(Math.tanh,null,[x/50])],exp:[x=>Math.exp(x/200),x=>Reflect.apply(Math.exp,null,[x/200])]};
    for(const [k,[hotF,coldF]] of Object.entries(tests)){const cold=new Float64Array(N);for(let i=0;i<N;i++)cold[i]=coldF(xs[i],ys[i]);
      const passes=[];for(let w=0;w<6;w++){let d=0;for(let i=0;i<N;i++){const v=hotF(xs[i],ys[i]);if(!Object.is(v,cold[i]))d++;}passes.push(d);}res[k]=passes;}
    return res;});
  console.log(name.padEnd(14),JSON.stringify(out));await b.close();}
