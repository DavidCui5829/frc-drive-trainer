/* Elastic drill launcher: reuse every original action and its attached handler. */
const drillsScreen=document.getElementById('scr-drills');
drillsScreen.classList.remove('scene-panel');
drillsScreen.classList.add('elastic-screen','drills-workspace');
const drillsTabs=document.createElement('nav');
drillsTabs.className='elastic-tabs';drillsTabs.setAttribute('aria-label','Singleplayer training');
for(const [label,target] of [['Practice','single'],['Drills','drills'],['Training plan','plan']]){
  const button=document.createElement('button');button.type='button';button.textContent=label;
  if(target==='drills')button.setAttribute('aria-current','page');
  button.onclick=()=>nav(target);drillsTabs.appendChild(button);
}
drillsScreen.querySelector('.mh').after(drillsTabs);
const drillsGrid=drillsScreen.querySelector('.dgrid');
drillsGrid.classList.add('drills-body');
const drillActions=new Map([...drillsGrid.querySelectorAll('[data-go]')].map(button=>[button.dataset.go,button]));
for(const [title,keys] of [['Precision & control',['targets','snaps','aim']],['Match skills',['gates','cycles','calls']]]){
  const widget=document.createElement('section');widget.className='elastic-widget drills-widget';
  const heading=document.createElement('h3');heading.className='widget-title';heading.textContent=title;
  const body=document.createElement('div');body.className='drills-actions';
  for(const key of keys){
    const button=drillActions.get(key),action=document.createElement('span');
    action.className='drill-start';action.textContent='Start';action.setAttribute('aria-hidden','true');
    button.appendChild(action);body.appendChild(button);
  }
  widget.append(heading,body);drillsGrid.appendChild(widget);
}
const curriculum=drillActions.get('plan');curriculum.classList.add('drills-curriculum');
// Keep the menu input route active while the training workspace is open.
// The legacy drill launcher closed it first, sending controller buttons to gameplay.
curriculum.onclick=()=>nav('plan');
const curriculumAction=document.createElement('span');curriculumAction.className='drill-start';curriculumAction.textContent='Open plan';curriculumAction.setAttribute('aria-hidden','true');
curriculum.appendChild(curriculumAction);drillsGrid.appendChild(curriculum);
// Personal bests on each drill card (BEST: saved on this device when a drill finishes, the same numbers as the drill's
// "New best" message) and the training plan's progress. Refreshed whenever the Drills screen opens: a few text writes.
const drillBestText={targets:v=>'Best '+v.toFixed(2)+' s per target',gates:v=>'Best lap '+v.toFixed(2)+' s',aim:v=>'Best lap '+v.toFixed(2)+' s',
  snaps:v=>'Best '+v.toFixed(2)+' s per snap',cycles:v=>'Best '+v.toFixed(2)+' s per cycle',calls:v=>'Best '+v.toFixed(2)+' s per call'};
const drillBestLines=new Map();
for(const [key,button] of drillActions){const line=document.createElement('small');line.className='drill-best';button.querySelector('.drill-start').before(line);drillBestLines.set(key,line);}
function syncDrillBests(){
  for(const [key,line] of drillBestLines){let text,has;
    if(key==='plan'){const tasks=PLAN.flatMap(level=>level.tasks),met=tasks.filter(task=>PLAN_DONE[task.id]).length;has=met>0;text=has?met+' of '+tasks.length+' goals met':'No goals met yet';}
    else{const v=BEST[key];has=typeof v==='number'&&Number.isFinite(v);text=has?drillBestText[key](v):'No best yet';}
    if(line.textContent!==text)line.textContent=text;line.classList.toggle('none',!has);}
}
syncDrillBests();
const drillsBestNav=nav;
nav=function(screen,push){const result=drillsBestNav.apply(this,arguments);if(mScreen==='drills')syncDrillBests();return result;};window.nav=nav;
const drillsStatus=document.createElement('div');drillsStatus.className='elastic-status';
drillsStatus.innerHTML='<span><b>Drive Trainer</b> · 2026 REBUILT</span><span class="input-hint">D-pad Navigate · A Select · B Back · LB/RB Tabs</span><span>Singleplayer training</span>';
drillsScreen.appendChild(drillsStatus);
