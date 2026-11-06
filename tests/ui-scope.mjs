// Original simulation and HUD remain identical; one UI-only startup prompt is deferred to menu entry.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const baseline=execFileSync('git',['show','origin/main:src/sim_src.html'],{encoding:'utf8',maxBuffer:10000000}).replaceAll('\r\n','\n');
const current=fs.readFileSync('src/sim_src.html','utf8').replaceAll('\r\n','\n');
const startupPrompt='if(!S.driverName&&!S.askedName&&(!navigator.webdriver||window.__nameTest))setTimeout(openNameDlg,500);';
assert.equal(baseline.split(startupPrompt).length,2,'Expected original startup prompt');
assert.ok(!current.includes(startupPrompt),'Startup prompt must be deferred to mode entry');
const scripts=source=>[...source.replace(startupPrompt,'').matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/g)].map(m=>m[0]);
assert.deepEqual(scripts(current),scripts(baseline),'Original simulation scripts changed');
const css=source=>source.slice(source.indexOf('<style>'),source.indexOf('</style>')).replace('/* __MENU_STYLES__ */\n','');
assert.equal(css(current),css(baseline),'Original simulation/HUD styles changed');
const hud=source=>source.slice(source.indexOf('<div id="stage"'),source.indexOf('<div id="drawer"'));
assert.equal(hud(current),hud(baseline),'Driving HUD markup changed');
for(const file of ['src/robot_import.js','src/robot_room.js','src/robot_editor.js','src/robot_cad.js']){
  assert.equal(fs.readFileSync(file,'utf8').replaceAll('\r\n','\n'),execFileSync('git',['show','origin/main:'+file],{encoding:'utf8',maxBuffer:10000000}).replaceAll('\r\n','\n'));
}
// Positive control: the script comparison must detect a changed simulation statement.
assert.notDeepEqual(scripts(current.replace('let mScreen=','let alteredScreen=')),scripts(baseline));
console.log('UI SCOPE VERIFIED');
