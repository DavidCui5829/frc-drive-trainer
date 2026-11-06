// Reviewed client contacts and field markings must preserve host physics, UI and room protocols.
// Exact reversible hunks cover client-side fuel contacts and the requested visual centerline;
// no simulation region is exempted from comparison.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const baseline='9b142f177c5e84bdae446925a390bca25e62248e';
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/net-bumper-gameplay-scope.json',import.meta.url),'utf8'));
assert.equal(fixture.baseline,baseline);
assert.equal(fixture.file,'src/sim_src.html');
const normalize=s=>s.replaceAll('\r\n','\n');
const execute=promisify(execFile);
const git=async args=>(await execute('git',args,{encoding:'utf8',maxBuffer:15000000})).stdout;
const original=async file=>normalize(await git(['show',`${baseline}:${file}`]));
const source=normalize(fs.readFileSync(fixture.file,'utf8'));
const before=await original(fixture.file);
function undoApprovedChanges(actual){
 for(const change of fixture.changes){
  assert.equal(actual.split(change.after).length,2,`Approved change must occur exactly once: ${change.reason}`);
  actual=actual.replace(change.after,change.before);
 }
 return actual;
}
function checkSimulation(actual){
 assert.equal(undoApprovedChanges(actual),before,'Simulation changed outside the exact reviewed presentation hunks');
}
checkSimulation(source);

// Validate fixture application in both directions; overlapping hunks cannot hide a change.
let expected=before;
for(const change of fixture.changes){
 assert.equal(expected.split(change.before).length,2,`Baseline hunk must occur exactly once: ${change.reason}`);
 expected=expected.replace(change.before,change.after);
}
assert.equal(expected,source);

// A future drive, input, collision or packet edit must trip this gate.
for(const marker of ['function physBot(','function netInQueue(','function circleVsBot(','function setCam(']){
 assert.ok(source.includes(marker),`Missing protected source marker: ${marker}`);
 assert.throws(()=>checkSimulation(source.replace(marker,`/* unintended gameplay change */${marker}`)),assert.AssertionError,`Scope gate must reject edits near ${marker}`);
}

const protectedFiles=(await git(['ls-tree','-r','--name-only',baseline,'src'])).trim().split('\n')
 .filter(file=>file!==fixture.file&&file!=='src/changelog.json');
protectedFiles.push('server/dedicated.mjs');
for(const file of protectedFiles){
 assert.equal(normalize(fs.readFileSync(file,'utf8')),await original(file),`${file} changed outside the reviewed presentation scope`);
}
console.log(`MULTIPLAYER SOURCE SCOPE VERIFIED: ${fixture.changes.length} exact presentation hunks; ${protectedFiles.length} unchanged gameplay/import/server modules; mutation controls passed`);
