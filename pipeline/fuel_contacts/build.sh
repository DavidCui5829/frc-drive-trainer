#!/usr/bin/env bash
# Builds src/fuel_contacts.js from contacts.c (clang 18 with the wasm32 target and wasm-ld). The result is checked in, so
# neither build.py nor Cloudflare needs a compiler.
set -eu
cd "$(dirname "$0")"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
clang --target=wasm32 -O3 -msimd128 -mnontrapping-fptoint -mbulk-memory -ffp-contract=off -fno-builtin -nostdlib -fvisibility=hidden -Wall -Wno-unused-function \
  -Wl,--no-entry -Wl,--export-dynamic -Wl,--import-memory -Wl,--allow-undefined -Wl,--strip-all -Wl,-z,stack-size=8192 -Wl,--initial-memory=393216 -Wl,--max-memory=393216 contacts.c -o "$T/c.wasm"
python3 - "$T/c.wasm" <<'PY'
import base64, sys
b = open(sys.argv[1], 'rb').read()
open('../../src/fuel_contacts.js', 'w').write("""/* Built by pipeline/fuel_contacts/build.sh from contacts.c: do not edit here. Floor fuel contacts in WebAssembly (stepFuel in
   sim_src.html). window.FUEL_CONTACTS stays null where the browser cannot run it (no SIMD); the sim then uses its own
   JavaScript, which gives the same bits. */
window.FUEL_CONTACTS=(()=>{try{
  const memory=new WebAssembly.Memory({initial:6,maximum:6}),bytes=Uint8Array.from(atob('""" + base64.b64encode(b).decode() + """'),c=>c.charCodeAt(0));
  const E=new WebAssembly.Instance(new WebAssembly.Module(bytes),{env:{memory,js_hypot:(a,b)=>Math.hypot(a,b)}}).exports;
  const i32=(name,n)=>new Int32Array(memory.buffer,E[name].value,n),f64=name=>new Float64Array(memory.buffer,E[name].value,1024);
  return {on:true,cap:1024,init:E.init,grid:E.grid,solve:E.solve,i32,active:i32('g_active',1024),awake:i32('g_awake',1024),dirty:i32('g_dirty',1024),
    nactive:i32('g_nactive',1),nawake:i32('g_nawake',1),ndirty:i32('g_ndirty',1),x:f64('f_x'),y:f64('f_y'),z:f64('f_z'),vx:f64('f_vx'),vy:f64('f_vy'),vz:f64('f_vz'),sl:f64('f_sl')};
}catch(e){return null;}})();
""")
print(len(b), 'bytes')
PY
