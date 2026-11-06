// UI/lobby work preserves the simulation/editor, apart from the owner-requested ranked-camera eligibility patch.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const baseline='6bd83c9';
const cameraPatch=JSON.parse(fs.readFileSync(new URL('./fixtures/leaderboard-camera-scope.json',import.meta.url),'utf8'));
for(const file of ['src/sim_src.html','src/robot_room_browser.js','src/robot_room.js','src/robot_import.js','src/robot_editor.js','src/robot_cad.js','src/robot_contacts.js','src/robot_intake.js']){
 const before=execFileSync('git',['show',`${baseline}:${file}`],{encoding:'utf8',maxBuffer:15000000}).replaceAll('\r\n','\n');
 let actual=fs.readFileSync(file,'utf8').replaceAll('\r\n','\n');
 if(file==='src/sim_src.html')for(const change of cameraPatch){
   assert.equal(actual.split(change.after).length,2,'Approved camera change must occur exactly once');
   actual=actual.replace(change.after,change.before);
 }
 assert.equal(actual,before,`${file} changed outside the UI/lobby and approved ranked-camera scope`);
}
console.log('MULTIPLAYER SOURCE SCOPE VERIFIED');
