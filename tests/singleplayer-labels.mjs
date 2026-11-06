// Run the real presentation module in a mutation-aware DOM fixture. No browser or service calls.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {performance} from 'node:perf_hooks';
const observers=[];
function record(change){for(const observer of observers)for(const [root,options] of observer.roots){if((root===change.target||options.subtree&&root.contains(change.target))&&options[change.type]&&(change.type!=='attributes'||options.attributeFilter.includes(change.attributeName))){observer.records.push(change);break;}}}
class Text{
 constructor(value){this.nodeType=3;this.value=value;this.parentElement=null;}
 get nodeValue(){return this.value;}set nodeValue(value){this.value=value;record({type:'characterData',target:this});}
 get nextSibling(){const siblings=this.parentElement?.children||[];return siblings[siblings.indexOf(this)+1]||null;}
}
class Element{
 constructor(tag='div',id=''){this.nodeType=1;this.tag=tag;this.id=id;this.children=[];this.parentElement=null;this.attributes=new Map();}
 contains(node){for(let current=node;current;current=current.parentElement)if(current===this)return true;return false;}
 matches(selector){if(selector.includes(' ')){const parts=selector.split(' ');return this.matches(parts.at(-1))&&!!this.parentElement?.closest(parts.slice(0,-1).join(' '));}if(selector.startsWith('#'))return this.id===selector.slice(1);if(selector.startsWith('.'))return (this.attributes.get('class')||'').split(' ').includes(selector.slice(1));if(selector.startsWith('['))return this.attributes.has(selector.slice(1,-1));return this.tag===selector;}
 closest(selectors){for(let current=this;current;current=current.parentElement)if(selectors.split(',').some(selector=>current.matches(selector)))return current;return null;}
 getAttribute(name){return this.attributes.get(name)??null;}setAttribute(name,value){this.attributes.set(name,String(value));record({type:'attributes',attributeName:name,target:this});}
 get firstChild(){return this.children[0]||null;}get nextSibling(){const siblings=this.parentElement?.children||[];return siblings[siblings.indexOf(this)+1]||null;}
 append(...nodes){for(const node of nodes){node.parentElement=this;this.children.push(node);}record({type:'childList',target:this,addedNodes:nodes});}
}
class Observer{
 constructor(callback){this.callback=callback;this.roots=[];this.records=[];observers.push(this);}
 observe(root,options){this.roots.push([root,options]);}
}
function flush(){let batches=0;while(observers.some(observer=>observer.records.length)){assert.ok(++batches<10,'Observer must settle without a mutation loop');for(const observer of observers){if(observer.records.length)observer.callback(observer.records.splice(0));}}}
const roots=Object.fromEntries(['menu','drawer','results','pauseMenu','help','plan','nameDlg','bcast'].map(id=>[id,new Element('section',id)]));
const button=new Element('button');button.setAttribute('data-b','match');const nested=new Element('b');const initialText=new Text('Practice match');nested.append(initialText);button.append(nested);let clicked=0;button.onclick=()=>clicked++;roots.menu.append(button);
const input=new Element('input');input.value='Practice Match';input.setAttribute('placeholder','Practice match name');roots.menu.append(input);
const ignored=new Element('script');const code=new Text('Practice match');ignored.append(code);roots.menu.append(ignored);
const driver=new Element('div','lbMe');const driverText=new Text('Practice Match');driver.append(driverText);roots.menu.append(driver);
const score=new Element('b');const scoreText=new Text('123');score.append(scoreText);roots.bcast.append(score);
const canvasCalls=[],context={fillText(...args){canvasCalls.push({receiver:this,args});return 'native-result';}};
const sim={match:{on:true,t:125,phase:'teleop'},score:{blue:123,red:77},mode:'match'};
const LB_BOARDS={match:{n:'Practice match',hi:true,u:'pts'},match2v0:{n:'2v0',team:2}},RP_MODE={single:'Single player',split:'Splitscreen',multi:'Multiplayer'};
const sandbox={window:{},document:{getElementById:id=>roots[id]||null},Node:{TEXT_NODE:3,ELEMENT_NODE:1},MutationObserver:Observer,LB_BOARDS,RP_MODE,ovC:{getContext:()=>context},ovKey:'old-overlay',sim};
vm.createContext(sandbox);const beforeState=JSON.stringify(sim),beforeKeys=Object.keys(LB_BOARDS);vm.runInContext(fs.readFileSync('src/singleplayer-labels.js','utf8'),sandbox);
assert.equal(initialText.nodeValue,'Singleplayer');assert.equal(nested.parentElement,button,'Existing nested markup retained');button.onclick();assert.equal(clicked,1,'Existing button handler retained');assert.equal(button.getAttribute('data-b'),'match','Leaderboard board ID retained');
assert.equal(input.value,'Practice Match','User-entered input value remains unchanged');assert.equal(input.getAttribute('placeholder'),'Singleplayer name');assert.equal(code.nodeValue,'Practice match','Script source is never edited');assert.equal(driverText.nodeValue,'Practice Match','User driver name is not renamed');
assert.deepEqual(Object.keys(LB_BOARDS),beforeKeys);assert.equal(LB_BOARDS.match.n,'Singleplayer');assert.equal(RP_MODE.single,'Singleplayer');assert.equal(RP_MODE.multi,'Multiplayer');assert.equal(JSON.stringify(sim),beforeState);
const dynamic=[['menu','Leaderboard: Practice Match'],['drawer','Practice match AUTO (0:20)'],['results','Practice Match 12 · Final'],['pauseMenu','Practice match paused'],['help','Free drive starts here; a practice match moves it onto the line.'],['plan','Three practice matches'],['menu','No replays yet. Every practice match you play is recorded here.']];
for(const [id,value] of dynamic){const node=new Element(),text=new Text(value);node.append(text);roots[id].append(node);flush();assert.ok(!/practice[\s-]+match(?:es)?\b/i.test(text.nodeValue),id+' dynamic labels updated');}
const aria=new Element('button');roots.menu.append(aria);flush();aria.setAttribute('aria-label','Start Practice Match');aria.setAttribute('title','Practice matches');flush();assert.equal(aria.getAttribute('aria-label'),'Start Singleplayer');assert.equal(aria.getAttribute('title'),'Singleplayer sessions');
const hint=new Text('The alliance that scores more fuel in AUTO has its hub OFF in Shift 1 (manual 6.4).');roots.drawer.append(hint);flush();assert.equal(hint.nodeValue,'The alliance that scores more fuel in AUTO has its hub OFF in the first alternating shift.');
assert.equal(context.fillText('Practice Match · Team 5829',10,20,300),'native-result');assert.equal(canvasCalls.at(-1).args[0],'Singleplayer · Team 5829');assert.equal(canvasCalls.at(-1).args[3],300);assert.equal(canvasCalls.at(-1).receiver,context,'Canvas receiver preserved');context.fillText('123',1,2);assert.equal(canvasCalls.at(-1).args[0],'123');assert.equal(sandbox.ovKey,'','Cached arena overlay invalidated once');
const labels=sandbox.window.SingleplayerLabels;assert.equal(labels.rename('Every practice match is recorded.'),'Every Singleplayer session is recorded.');assert.equal(labels.rename('Play an online practice match.'),'Play an online match.');assert.equal(labels.rename('Generic practice field'),'Generic practice field');
flush();const before=labels.stats;for(let i=0;i<1000;i++){scoreText.nodeValue=String(i);flush();}assert.deepEqual(labels.stats,before,'Frame-updated scoreboard outside watched UI roots does no observer work');
const target=new Text('Singleplayer');roots.drawer.append(target);flush();const start=performance.now();for(let i=0;i<100;i++){target.nodeValue='Practice Match';flush();}const elapsed=performance.now()-start;
assert.ok(labels.stats.textNodesVisited-before.textNodesVisited<=205,'Dynamic text patch visits changed nodes only');assert.equal(JSON.stringify(sim),beforeState,'Timing/scoring/mode state unchanged');
console.log('SINGLEPLAYER LABELS VERIFIED '+JSON.stringify({dynamicRoots:dynamic.length,scoreUpdatesIgnored:1000,changedLabelUpdates:100,changedLabelTotalMs:elapsed,stats:labels.stats}));
