// Finite UI-state fixture, exercising the shipped utility module. No timers/RAF.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const events=new Map(),microtasks=[],animations=[],openedDialogs=[];
function element(name){return {name,style:{transformOrigin:''},dataset:{},hidden:true,offsetParent:{},
 getBoundingClientRect:()=>({left:100,top:80,width:400,height:240}),
 animate(frames,timing){const animation={frames,timing,cancelled:false,cancel(){this.cancelled=true;}};animations.push({element:this,animation});return animation;},
 matches:selector=>selector==='dialog.builder-export-help'};}
const help=element('help'),name=element('name'),notice=element('toast'),dialog=element('builder');
const nameRoot={hidden:true},calls=[];
const reducedMotion={matches:false,addEventListener(type,callback){events.set('reduced:'+type,callback);}};
const context={console,queueMicrotask:callback=>microtasks.push(callback),reducedMotion,
 navigationMotionTokens:{enterEase:'cubic-bezier(.16,1,.3,1)',peerEase:'cubic-bezier(.45,0,.55,1)'},
 menuOpen:true,helpOpen:false,planOpen:false,settingsOpen:()=>false,
 document:{hidden:false,getElementById:id=>id==='nameDlg'?nameRoot:id==='toast'?notice:null,
 querySelector:selector=>selector==='#help .card'?help:selector==='#nameDlg form'?name:null,
 querySelectorAll:()=>openedDialogs,
 addEventListener(type,callback){events.set('document:'+type,callback);}},
 addEventListener(type,callback){events.set('window:'+type,callback);},
 openHelp(){context.helpOpen=true;calls.push('openHelp');return 'help opened';},closeHelp(){context.helpOpen=false;calls.push('closeHelp');},
 openNameDlg(){nameRoot.hidden=false;calls.push('openName');return 'name opened';},closeNameDlg(){nameRoot.hidden=true;calls.push('closeName');},
 toast(message,warn){notice.textContent=message;calls.push({message,warn});return 'toast unchanged';}
};context.window=context;vm.createContext(context);vm.runInContext(fs.readFileSync('src/motion-controls.js','utf8'),context);
const flush=()=>{while(microtasks.length)microtasks.shift()();};
assert.equal(context.openHelp(),'help opened');assert.ok(animations.at(-1).animation.frames.every(frame=>frame.transform===undefined),'Shortcut without a source fades instead of inventing an anchor');
const first=animations.at(-1).animation;context.closeHelp();assert.equal(first.cancelled,true);assert.equal(help.dataset.utilityMotion,undefined);
const trigger={offsetParent:{},getBoundingClientRect:()=>({left:24,top:40,width:80,height:48}),closest:selector=>selector==='button'?trigger:null};
events.get('document:click')({target:trigger});assert.equal(context.openNameDlg(),'name opened');
assert.equal(animations.at(-1).animation.frames[0].transform,'scale(.95)');assert.equal(name.style.transformOrigin,'-36px -16px','Origin follows actual clicked source center');assert.equal(animations.at(-1).animation.timing.duration,160);
flush();context.closeNameDlg();assert.equal(name.style.transformOrigin,'','Closing restores original styles and cancels the reveal');
context.openNameDlg();assert.equal(name.dataset.utilityMotion,'fade','A later unrelated opening cannot reuse the old trigger');context.closeNameDlg();
const builderTrigger={...trigger,closest:selector=>selector==='button'||selector==='#scr-rimport'?builderTrigger:null};
events.get('document:click')({target:builderTrigger});openedDialogs.push(dialog);flush();assert.equal(dialog.dataset.utilityMotion,'trigger-reveal','Actual native Builder dialog reveal is anchored without patching showModal');
events.get('document:close')({target:dialog});assert.equal(dialog.dataset.utilityMotion,undefined);
assert.equal(context.toast('Room code copied'),'toast unchanged');assert.equal(notice.dataset.utilityMotion,'success');assert.equal(animations.at(-1).animation.timing.duration,220);
const pulse=animations.at(-1).animation,previous=animations.length;context.toast('Could not copy',true);assert.equal(pulse.cancelled,true);assert.equal(animations.length,previous,'Warning never pulses as success');assert.equal(notice.dataset.utilityMotion,undefined);
context.toast('Loading the replay…');assert.equal(animations.length,previous,'Neutral status never claims success');
context.menuOpen=false;context.toast('Goal met: Gates');assert.equal(animations.length,previous,'Gameplay toast outside utility UI is untouched');
context.menuOpen=true;context.toast('Goal met again: Gates');assert.equal(notice.dataset.utilityMotion,'success');
events.get('document:click')({target:trigger});context.openHelp();flush();
reducedMotion.matches=true;events.get('reduced:change')();assert.equal(help.dataset.utilityMotion,undefined);assert.equal(notice.dataset.utilityMotion,undefined);
context.closeHelp();const count=animations.length;context.openHelp();context.toast('Room code copied');assert.equal(animations.length,count,'Reduced motion keeps real state changes immediate, with no movement');
assert.equal(context.helpOpen,true);assert.equal(notice.textContent,'Room code copied');
assert.ok(!/setInterval\(|setTimeout\(|requestAnimationFrame\(/.test(fs.readFileSync('src/motion-controls.js','utf8')),'No new timers, polling or frame callbacks');
console.log('UTILITY MOTION VERIFIED: actual anchors, interrupted cleanup, exact original handlers/messages, classified success only, no gameplay pulse, reduced motion and no timers.');
