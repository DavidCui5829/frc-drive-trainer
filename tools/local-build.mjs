import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe');
const runtime=process.env.PYTHON || (fs.existsSync(bundled)?bundled:'python3');
const result=spawnSync(runtime,['build.py'],{stdio:'inherit'});
if(result.error)throw result.error;
if(result.status!==0)process.exit(result.status||1);
for(const file of ['dist/index.html','dist/standalone.html','dist/vercel/index.html','dist/vercel-cf/index.html']){
  if(fs.statSync(file).size<10000)throw Error('Incomplete build: '+file);
}
console.log('LOCAL BUILD VERIFIED');
