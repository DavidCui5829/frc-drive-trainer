// Exercise the presentation bridge against the original update presenter.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const original=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const presenter=original.match(/function updShow\(\)\{[^\n]+\}/)?.[0];
assert.ok(presenter,'Original update presenter exists');
const bridge=fs.readFileSync(new URL('../src/update-defer.js',import.meta.url),'utf8');
const nodes={updDlg:{hidden:true},updBan:{hidden:true}};
const context=vm.createContext({
  UPD:{newer:false,saving:0},match:{on:false,over:false},REP:{video:null},
  document:{getElementById:id=>nodes[id]},$ :id=>nodes[id]
});
vm.runInContext(presenter+'\n'+bridge,context);
const refresh=()=>{vm.runInContext('updShow()',context);return [nodes.updDlg.hidden,nodes.updBan.hidden];};
assert.deepEqual(refresh(),[true,true],'No update: no notice');
context.UPD.newer=true;context.match.on=true;
assert.deepEqual(refresh(),[true,true],'Update detected during match: both notices defer');
assert.equal(context.UPD.newer,true,'Detection persists while deferred');
context.match.phase='post';
assert.deepEqual(refresh(),[true,true],'Final scoring still belongs to active match');
context.match.over=true;context.UPD.saving=1;
assert.deepEqual(refresh(),[true,false],'Original save guard remains after match finishes');
context.UPD.saving=0;
assert.deepEqual(refresh(),[false,true],'After match and save: mandatory reload prompt');
context.match.over=false;context.match.on=true;
assert.deepEqual(refresh(),[true,true],'Even an already-visible notice clears during active match');
context.match.on=false;
assert.deepEqual(refresh(),[false,true],'Quit active match: prompt now appears');
context.REP.video={};
assert.deepEqual(refresh(),[true,false],'Original video guard remains');
context.REP.video=null;
assert.deepEqual(refresh(),[false,true],'Menu or online room between matches: immediate prompt');
assert.equal(context.UPD.newer,true,'Version state never cleared');
console.log('UPDATE DEFERRAL VERIFIED');
