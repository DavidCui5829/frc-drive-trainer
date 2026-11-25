/* Sibling workspaces replace one another; only detail pages add history. */
const workspaceRoutes=['single','drills','plan','multi','online'];
const workspaceTabs=[['Practice','single'],['Drills','drills'],['Training plan','plan']];
for(const id of ['onRob','lbyRobs'])document.getElementById(id)?.setAttribute('aria-label','Robot');
document.getElementById('onAll').setAttribute('aria-label','Alliance');
function makeWorkspaceTabs(current){
 const tabs=document.createElement('nav');tabs.className='elastic-tabs';tabs.setAttribute('aria-label','Singleplayer training');
 for(const [label,target] of workspaceTabs){const button=document.createElement('button');button.type='button';button.textContent=label;if(current===target)button.setAttribute('aria-current','page');button.onclick=()=>nav(target);if(FM==='reefscape'&&target==='plan'){button.setAttribute('aria-disabled','true');button.title='Not in REEFSCAPE yet';}tabs.appendChild(button);}
 return tabs;
}
document.querySelector('#scr-single>.elastic-tabs').replaceWith(makeWorkspaceTabs('single'));
document.querySelector('#scr-single>.mh').textContent='Practice';
const planHeader=trainingPlanCard.querySelector('.phead');
const planBrand=document.createElement('div');planBrand.className='workspace-brand';planBrand.textContent='Drive Trainer  |  '+(FM==='reefscape'?'2025 Reefscape':'2026 Rebuilt');planHeader.before(planBrand);
planHeader.after(makeWorkspaceTabs('plan'));
const planBack=planHeader.querySelector('button');planBack.textContent='Back';trainingPlanFooter.prepend(planBack);
const originalWorkspaceClosePlan=closePlan;
closePlan=function(){originalWorkspaceClosePlan();if(menuOpen)nav('home',false);};
const workspaceNav=nav;
let workspaceAnimation;
nav=function(screen,push){
 const from=planOpen?'plan':mScreen;
 if(planOpen&&screen!=='plan')originalWorkspaceClosePlan();
 if(screen==='back'&&workspaceRoutes.includes(from)){screen='home';push=false;mStack.length=0;}
 if(workspaceRoutes.includes(screen)){
  mStack.length=0;mStack.push('home');push=false;
  if(screen==='plan')workspaceNav('drills',false);
 }
 workspaceNav(screen,push);
 const to=planOpen?'plan':mScreen;
 if(from!==to&&(workspaceRoutes.includes(from)||workspaceRoutes.includes(to))){
  workspaceAnimation?.cancel();
  const surface=planOpen?trainingPlanCard:activeMenuSurface();
  if(!reducedMotion.matches)workspaceAnimation=surface.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'cubic-bezier(.2,.7,.2,1)'});
  if(document.getElementById('nameDlg').hidden&&document.querySelector('.home-menu').dataset.homeInput==='navigation')focusControl(surface.querySelector('[aria-current="page"]')||surface.querySelector('button'));
 }
};window.nav=nav;
