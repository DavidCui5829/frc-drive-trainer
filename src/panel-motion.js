/* Neutral workspace transitions use visible geometry, never a hidden home origin. */
let neutralPanelMotion=null,neutralPanelMotionSerial=0,neutralPanelNavDepth=0;
function neutralPanelRect(element){
  if(!element||element.hidden||!element.isConnected)return null;
  const rect=element.getBoundingClientRect();
  if(!(rect.width>0&&rect.height>0))return null;
  return {left:rect.left,top:rect.top,width:rect.width,height:rect.height,right:rect.right,bottom:rect.bottom};
}
function neutralPanelSurface(){
  if(settingsOpen())return {element:document.querySelector('#drawer .settings-window'),kind:'settings'};
  if(!menuOpen)return null;
  const current=document.getElementById('scr-'+mScreen);
  if(current?.matches('.scene-panel:not(.elastic-screen)'))return {element:current,kind:'panel'};
  if(current?.matches('.multiplayer-entry,.compact-room-card'))return {element:current,kind:'card'};
  if(!home.hidden&&!home.querySelector('.home-menu').hidden)return {element:homeSubmenu.hidden?homeList:homeSubmenu,kind:'card'};
  return null;
}
function captureNeutralPanelSurface(useProxy=true){
  if(useProxy&&neutralPanelMotion?.proxy?.isConnected){
    const rect=neutralPanelRect(neutralPanelMotion.proxy);
    if(rect)return {element:neutralPanelMotion.proxy,kind:neutralPanelMotion.toKind,rect,color:getComputedStyle(neutralPanelMotion.proxy).backgroundColor};
  }
  const surface=neutralPanelSurface();if(!surface)return null;
  const rect=neutralPanelRect(surface.element);if(!rect)return null;
  const background=getComputedStyle(surface.element).backgroundColor;
  return {...surface,rect,color:background==='rgba(0, 0, 0, 0)'?(surface.kind==='card'?'#242528':'#191a1d'):background};
}
function cancelNeutralPanelMotion(){
  const motion=neutralPanelMotion;neutralPanelMotion=null;
  if(!motion)return;
  for(const animation of motion.animations)animation.cancel();
  motion.proxy?.remove();
  if(motion.target)delete motion.target.dataset.panelMotion;
}
function createNeutralPanelProxy(from,to){
  const proxy=document.createElement('div');proxy.id='panelMorph';proxy.className='panel-morph';proxy.setAttribute('aria-hidden','true');proxy.inert=true;
  proxy.dataset.from=JSON.stringify(from.rect);proxy.dataset.to=JSON.stringify(to?.rect||null);
  proxy.dataset.fromKind=from.kind;proxy.dataset.toKind=to?.kind||'none';
  proxy.dataset.layoutId='navigation-surface';
  Object.assign(proxy.style,{left:from.rect.left+'px',top:from.rect.top+'px',width:from.rect.width+'px',height:from.rect.height+'px',background:from.color});
  document.body.appendChild(proxy);return proxy;
}
function animateNeutralPanelSurfaces(from,to){
  cancelNeutralPanelMotion();
  if(reducedMotion.matches)return;
  const neutral=surface=>surface&&(surface.kind==='panel'||surface.kind==='settings');
  if(!neutral(from)&&!neutral(to))return; // Existing home/connection-card transitions own this case.
  if(from&&to&&from.element===to.element&&Math.abs(from.rect.width-to.rect.width)<1&&Math.abs(from.rect.height-to.rect.height)<1)return;
  const serial=++neutralPanelMotionSerial,animations=[],motion={serial,animations,target:to?.element||null,proxy:null,toKind:to?.kind||'none'};
  neutralPanelMotion=motion;
  const closing=!!from&&(!to||!neutral(to));
  const peer=neutral(from)&&neutral(to);
  const duration=closing?navigationMotionTokens.exitDuration:peer?navigationMotionTokens.peerDuration:navigationMotionTokens.entryDuration;
  const easing=closing?navigationMotionTokens.exitEase:peer?navigationMotionTokens.peerEase:navigationMotionTokens.enterEase;
  if(to)to.element.dataset.layoutId='navigation-surface';
  const finish=()=>{if(neutralPanelMotion?.serial===serial)cancelNeutralPanelMotion();};
  if(!from){
    if(!to){cancelNeutralPanelMotion();return;}
    to.element.dataset.panelMotion='fade';
    const animation=to.element.animate([{opacity:0},{opacity:1}],{duration,easing});
    animations.push(animation);animation.onfinish=finish;return;
  }
  const proxy=createNeutralPanelProxy(from,to);motion.proxy=proxy;
  if(!to){
    const animation=proxy.animate([{opacity:1},{opacity:0}],{duration,easing});
    animations.push(animation);animation.onfinish=finish;return;
  }
  const geometry=rect=>({left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
  const shape=proxy.animate([
    {...geometry(from.rect),background:from.color,opacity:1,offset:0},
    {...geometry(to.rect),background:to.color,opacity:.25,offset:.8},
    {...geometry(to.rect),background:to.color,opacity:0,offset:1}
  ],{duration,easing});
  to.element.dataset.panelMotion=neutral(to)?'expand':'contract';
  const inset=(top,right,bottom,left)=>`inset(${top}px ${right}px ${bottom}px ${left}px round 14px)`;
  const reveal=closing?inset(0,0,0,0):inset(Math.max(0,from.rect.top-to.rect.top),Math.max(0,to.rect.right-from.rect.right),Math.max(0,to.rect.bottom-from.rect.bottom),Math.max(0,from.rect.left-to.rect.left));
  const content=to.element.animate([{opacity:.05,clipPath:reveal,offset:0},{opacity:.7,offset:.35},{opacity:1,clipPath:inset(0,0,0,0),offset:1}],{duration,easing});
  animations.push(shape,content);shape.onfinish=finish;
}
const neutralPanelBaseNav=nav;
nav=function(screen,push){
  const outer=neutralPanelNavDepth===0,from=outer?captureNeutralPanelSurface():null;
  neutralPanelNavDepth++;
  let result;
  try{result=neutralPanelBaseNav(screen,push);}finally{neutralPanelNavDepth--;}
  if(outer)animateNeutralPanelSurfaces(from,captureNeutralPanelSurface(false));
  return result;
};window.nav=nav;
const neutralPanelBaseOpenSettings=openSettings,neutralPanelBaseCloseSettings=closeSettings;
openSettings=function(...args){
  if(neutralPanelNavDepth)return neutralPanelBaseOpenSettings.apply(this,args);
  const from=captureNeutralPanelSurface();const result=neutralPanelBaseOpenSettings.apply(this,args);
  animateNeutralPanelSurfaces(from,captureNeutralPanelSurface(false));return result;
};window.openSettings=openSettings;
closeSettings=function(...args){
  if(neutralPanelNavDepth)return neutralPanelBaseCloseSettings.apply(this,args);
  const from=captureNeutralPanelSurface();const result=neutralPanelBaseCloseSettings.apply(this,args);
  animateNeutralPanelSurfaces(from,captureNeutralPanelSurface(false));return result;
};window.closeSettings=closeSettings;
reducedMotion.addEventListener('change',cancelNeutralPanelMotion);
addEventListener('resize',cancelNeutralPanelMotion);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelNeutralPanelMotion();});
