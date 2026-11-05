// This UI/lobby work preserves the simulation and editor exactly as pulled.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const baseline='6bd83c9';
for(const file of ['src/sim_src.html','src/robot_room_browser.js','src/robot_room.js','src/robot_import.js','src/robot_editor.js','src/robot_cad.js','src/robot_contacts.js','src/robot_intake.js']){
 const before=execFileSync('git',['show',`${baseline}:${file}`],{encoding:'utf8',maxBuffer:15000000}).replaceAll('\r\n','\n');
 assert.equal(fs.readFileSync(file,'utf8').replaceAll('\r\n','\n'),before,`${file} changed outside the UI/lobby scope`);
}
console.log('MULTIPLAYER SOURCE SCOPE VERIFIED');
