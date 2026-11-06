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
const drillsStatus=document.createElement('div');drillsStatus.className='elastic-status';
drillsStatus.innerHTML='<span><b>Drive Trainer</b> · 2026 REBUILT</span><span class="input-hint">D-pad Navigate · A Select · B Back · LB/RB Tabs</span><span>Singleplayer training</span>';
drillsScreen.appendChild(drillsStatus);
