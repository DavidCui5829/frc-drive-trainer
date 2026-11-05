// DOM/WAAPI contract fixture: geometry origins, reverse navigation and cancellation.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
class Node{
  constructor(id,kind,rect){this.id=id;this.kind=kind;this.rect=rect;this.hidden=false;this.isConnected=true;this.dataset={};this.style={};this.animations=[];this.attributes={};}
  getBoundingClientRect(){if(this.hidden||!this.isConnected)return {left:0,top:0,width:0,height:0,right:0,bottom:0};const r=this.kind==='proxy'?{left:parseFloat(this.style.left),top:parseFloat(this.style.top),width:parseFloat(this.style.width),height:parseFloat(this.style.height)}:this.rect;return {...r,right:r.left+r.width,bottom:r.top+r.height};}
  matches(selector){return this.kind==='panel'&&selector.includes('scene-panel')||this.kind==='card'&&selector.includes('multiplayer-entry');}
  querySelector(){return homeCard;}
  setAttribute(name,value){this.attributes[name]=value;}
  animate(frames,options){const animation={frames,options,playState:'running',cancel(){this.playState='idle';},finish(){this.playState='finished';this.onfinish?.();}};this.animations.push(animation);return animation;}
  getAnimations(){return this.animations.filter(animation=>animation.playState==='running');}
  remove(){this.isConnected=false;}
}
const homeRect={left:40,top:400,width:304,height:348},panelRect={left:72,top:48,width:1120,height:804};
const home=new Node('scr-home','home',homeRect),homeCard=new Node('homeCard','card',homeRect),homeList=new Node('homeList','card',homeRect),homeSubmenu=new Node('homeSubmenu','card',homeRect);homeSubmenu.hidden=true;
const settings=new Node('settingsWindow','settings',{left:160,top:48,width:980,height:804});settings.hidden=true;
const leader=new Node('scr-leader','panel',panelRect),replays=new Node('scr-replays','panel',panelRect);leader.hidden=replays.hidden=true;
const online=new Node('scr-online-menu','card',{left:40,top:180,width:440,height:568});online.hidden=true;
const nodes=new Map([home,homeList,homeSubmenu,leader,replays,online].map(node=>[node.id,node]));
const body={children:[],appendChild(node){this.children.push(node);node.isConnected=true;}};
const document={hidden:false,body,activeElement:{id:'existingFocus'},getElementById:id=>nodes.get(id),querySelector:()=>settings,createElement:()=>new Node('','proxy',null),addEventListener(){}};
const reducedMotion={matches:false,addEventListener(){}};
const context=vm.createContext({document,home,homeList,homeSubmenu,reducedMotion,console,getComputedStyle:node=>({backgroundColor:node.style.background|| (node.kind==='card'?'#242528':'#191a1d')}),addEventListener(){}});context.window=context;
vm.runInContext(`var menuOpen=true,mScreen='home',settingsFlag=false;function settingsOpen(){return settingsFlag;}function openSettings(){settingsFlag=true;document.querySelector().hidden=false;}function closeSettings(){settingsFlag=false;document.querySelector().hidden=true;}function nav(screen){if(screen==='settings'){openSettings();return;}if(screen==='back')screen='home';mScreen=screen;for(const id of ['scr-home','scr-leader','scr-replays','scr-online-menu'])document.getElementById(id).hidden=id!=='scr-'+screen;}`,context);
const motionTokens=fs.readFileSync('src/menu-ui.js','utf8').match(/const navigationMotionTokens=Object\.freeze\([^\n]+\);/)[0];
vm.runInContext(motionTokens,context);
const module=fs.readFileSync('src/panel-motion.js','utf8');vm.runInContext(module,context);
const run=source=>vm.runInContext(source,context),proxy=()=>body.children.find(node=>node.id==='panelMorph'&&node.isConnected);
const focus=document.activeElement;
run('nav("leader")');let first=proxy();assert.ok(first);assert.deepEqual(JSON.parse(first.dataset.from),{...homeRect,right:344,bottom:748});assert.equal(first.dataset.toKind,'panel');assert.equal(leader.dataset.panelMotion,'expand');assert.equal(first.getAnimations()[0].frames.length,3);assert.equal(first.getAnimations()[0].options.duration,280);assert.equal(first.dataset.layoutId,'navigation-surface');assert.equal(leader.getAnimations()[0].frames[1].opacity,.7,'Content overlaps the geometry early instead of stalling');assert.ok(leader.getAnimations()[0].frames[0].clipPath.startsWith('inset('),'Real content reveals from the trigger mask');assert.equal(document.activeElement,focus,'Motion never steals existing focus');
first.getAnimations()[0].finish();assert.equal(proxy(),undefined);assert.equal(leader.dataset.panelMotion,undefined,'Completion clears target metadata');
run('nav("back")');let reverse=proxy();assert.ok(reverse);assert.equal(reverse.dataset.fromKind,'panel');assert.equal(JSON.parse(reverse.dataset.to).width,304);assert.equal(homeList.dataset.panelMotion,'contract');assert.equal(reverse.animations[0].options.duration,224,'Exit is20% shorter than280ms entry');assert.notEqual(reverse.animations[0].options.easing,first.animations[0].options.easing,'Exit uses direction-appropriate easing');
Object.assign(reverse.style,{left:'64px',top:'80px',width:'640px',height:'720px'});
run('nav("replays")');const interrupted=proxy();assert.notEqual(interrupted,reverse);assert.equal(reverse.isConnected,false);assert.equal(JSON.parse(interrupted.dataset.from).width,640,'Rapid navigation starts at actual visible in-progress geometry');
reverse.animations[0].onfinish();assert.equal(proxy(),interrupted,'Stale completion cannot remove the newest transition');interrupted.animations[0].finish();assert.equal(proxy(),undefined);
run('menuOpen=false;document.getElementById("scr-home").hidden=true;openSettings()');assert.equal(proxy(),undefined,'Settings opened from pause has no invented home origin');assert.equal(settings.dataset.panelMotion,'fade');settings.getAnimations()[0].finish();
run('closeSettings()');assert.equal(proxy().dataset.toKind,'none','Pause settings closes with an in-place fade');proxy().animations[0].finish();
run('menuOpen=true;nav("home")');reducedMotion.matches=true;run('nav("leader")');assert.equal(proxy(),undefined);assert.equal(leader.getAnimations().length,0,'Reduced motion performs no animation');
reducedMotion.matches=false;run('nav("home");nav("online-menu");openSettings()');assert.equal(JSON.parse(proxy().dataset.from).width,440,'Settings uses the visible Online card origin');proxy().animations[0].finish();run('closeSettings()');assert.equal(JSON.parse(proxy().dataset.to).width,440,'Settings returns to its actual originating card');proxy().animations[0].finish();
assert.ok(!/requestAnimationFrame|setInterval|setTimeout/.test(module),'No independent frame loop or polling');
console.log('PANEL MOTION VERIFIED: visible card origins, reverse, rapid interruption, pause fade, reduced motion and focus preservation');
