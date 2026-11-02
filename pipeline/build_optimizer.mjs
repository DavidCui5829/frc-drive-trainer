// Rebuild the checked-in browser optimizer and CAD worker after changing their sources. Uses existing dependencies.
import { build } from '../cf/node_modules/esbuild/lib/main.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
await build({ entryPoints: [path.join(root, 'src/robot_optimizer.mjs')], outfile: path.join(root, 'assets/robot_optimizer.js'), bundle: true, minify: true, platform: 'browser', format: 'iife', target: 'es2020', external: ['node:*'], banner: { js: '/*! glTF Transform, meshoptimizer and dependencies: see robot_optimizer.LICENSE.txt */' } });
await build({ entryPoints: [path.join(root,'src/robot_processor_worker.mjs')], outfile:path.join(root,'assets/robot_processor.js'),bundle:true,minify:true,platform:'browser',format:'iife',target:'es2020',external:['node:*'],banner:{js:'/*! CAD processor: third-party notices in robot_optimizer.LICENSE.txt */'} });
for (const file of ['robot_optimizer.js','robot_processor.js']) if ((await fs.readFile(path.join(root,'assets',file),'utf8')).includes('node:fs')) throw new Error(file+' unexpectedly includes NodeIO');
for (const [from, to] of [['draco_encoder_gltf_nodejs.js', 'robot_encoder.js'], ['draco_encoder.wasm', 'robot_encoder.wasm']]) {
  const target=path.join(root, 'assets', to);await fs.copyFile(path.join(root, 'node_modules/draco3dgltf', from), target);await fs.chmod(target, 0o644);
}
const encoder = path.join(root, 'assets/robot_encoder.js');
await fs.writeFile(encoder, '/*! Draco, Copyright 2016 The Draco Authors, Apache-2.0: see robot_optimizer.LICENSE.txt */\n' + await fs.readFile(encoder, 'utf8'));
console.log('Built local Draco optimizer with the feature-preserving simplifier and copied its encoder assets.');
