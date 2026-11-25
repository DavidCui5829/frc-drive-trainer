/* Training-plan presentation only: retain original rows, goal tracking and Start handlers. */
const trainingPlanRoot=document.getElementById('plan');
const trainingPlanCard=trainingPlanRoot.querySelector('.card');
trainingPlanRoot.classList.add('elastic-plan');
trainingPlanRoot.setAttribute('role','dialog');
trainingPlanRoot.setAttribute('aria-modal','true');
trainingPlanRoot.setAttribute('aria-labelledby','trainingPlanHeading');
// The legacy document click handler blurs every button, including synthetic
// controller/keyboard clicks. Keep focus for repeat activation and navigation;
// leave real pointer clicks and actions that close this workspace unchanged.
trainingPlanRoot.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(event.detail===0&&planOpen&&button&&trainingPlanRoot.contains(button)&&button.offsetParent!==null)focusControl(button);
});
trainingPlanCard.querySelector('h1').id='trainingPlanHeading';
const trainingPlanTabs=document.createElement('nav');
trainingPlanTabs.className='plan-level-tabs';
trainingPlanTabs.setAttribute('aria-label','Training levels');
document.getElementById('planBody').before(trainingPlanTabs);
const trainingPlanFooter=document.createElement('footer');
trainingPlanFooter.className='plan-footer';
const trainingPlanProgress=document.createElement('span');
trainingPlanProgress.className='plan-progress';
trainingPlanFooter.appendChild(trainingPlanProgress);
const trainingPlanGuide=document.createElement('div');
trainingPlanGuide.className='plan-guide';
const trainingPlanSummary=document.createElement('button');
trainingPlanSummary.type='button';
trainingPlanSummary.className='plan-guide-toggle';
trainingPlanSummary.textContent='Session guide';
trainingPlanSummary.setAttribute('aria-expanded','false');
trainingPlanSummary.setAttribute('aria-controls','trainingPlanGuideBody');
trainingPlanGuide.appendChild(trainingPlanSummary);
const trainingPlanGuideBody=document.createElement('div');
trainingPlanGuideBody.id='trainingPlanGuideBody';trainingPlanGuideBody.hidden=true;
for(const paragraph of [...trainingPlanCard.querySelectorAll(':scope > .sub')])trainingPlanGuideBody.appendChild(paragraph);
trainingPlanGuide.appendChild(trainingPlanGuideBody);
trainingPlanSummary.onclick=()=>{
  const open=trainingPlanGuideBody.hidden;
  trainingPlanGuideBody.hidden=!open;
  trainingPlanGuide.dataset.open=String(open);
  trainingPlanSummary.setAttribute('aria-expanded',String(open));
};
trainingPlanFooter.appendChild(trainingPlanGuide);
trainingPlanCard.appendChild(trainingPlanFooter);
let trainingPlanLevel=0;
function selectTrainingPlanLevel(index,focus=false){
  const levels=[...document.querySelectorAll('#planBody > .lvl')];
  trainingPlanLevel=(index+levels.length)%levels.length;
  levels.forEach((level,i)=>{level.hidden=i!==trainingPlanLevel;});
  [...trainingPlanTabs.children].forEach((button,i)=>button.setAttribute('aria-pressed',String(i===trainingPlanLevel)));
  if(focus)focusControl(trainingPlanTabs.children[trainingPlanLevel]);
}
const buildOriginalTrainingPlan=buildPlan;
buildPlan=function(){
  buildOriginalTrainingPlan();
  const levels=[...document.querySelectorAll('#planBody > .lvl')];
  trainingPlanTabs.replaceChildren();
  levels.forEach((level,index)=>{
    const button=document.createElement('button');
    button.type='button';button.textContent='Level '+(index+1);
    button.setAttribute('aria-label',level.querySelector('h3').textContent);
    button.onclick=()=>selectTrainingPlanLevel(index);
    trainingPlanTabs.appendChild(button);
    for(const row of level.querySelectorAll('.task')){
      const status=row.firstElementChild;
      status.setAttribute('aria-label',status.classList.contains('ok')?'Goal met':'Goal not yet met');
      // Original onclick launches the real task first; then dismiss its menu presentation.
      row.querySelector('[data-task]').addEventListener('click',()=>{if(menuOpen&&!planOpen)closeMenu();});
    }
  });
  const tasks=document.querySelectorAll('#planBody .task');
  const completed=document.querySelectorAll('#planBody .task > .ok').length;
  trainingPlanProgress.textContent=completed+' / '+tasks.length+' goals met';
  selectTrainingPlanLevel(Math.min(trainingPlanLevel,levels.length-1));
};
const trainingPlanMenuPad=menuPad;
menuPad=function(edge){
  if(planOpen&&(edge(4)||edge(5))){selectTrainingPlanLevel(trainingPlanLevel+(edge(4)?-1:1),true);return;}
  trainingPlanMenuPad(edge);
};
// REEFSCAPE: the training plan is built from REBUILT drills. Whenever the plan is shown (nav('plan'), the Drills tab or a
// shortcut) it holds one honest state; the plan's own Back button (#closePlan) closes it. REBUILT and practice pages skip this.
if(FM==='reefscape'){
  buildPlan=function(){
    const note=document.createElement('p');note.className='sub plan-not-yet';note.setAttribute('role','note');
    note.textContent='The training plan uses REBUILT drills; it is not in REEFSCAPE yet.';
    document.getElementById('planBody').replaceChildren(note);
    trainingPlanTabs.replaceChildren();trainingPlanTabs.hidden=true;
    trainingPlanProgress.textContent='';trainingPlanGuide.hidden=true;
  };
  openPlan=function(){buildPlan();planOpen=true;document.getElementById('plan').hidden=false;};
}
