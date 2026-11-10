/* Both declared CAD poses and identity are required before a new robot proceeds. */
const builderGateEditor=window.__ri;
const builderGateScreen=document.getElementById('scr-rimport');
if(builderGateEditor&&builderGateScreen){
 const acceptedSources=new WeakMap(),identities=new WeakMap();
 let pendingSource=null,pendingStowed=false,gateMessage='',messageSource=null,intakeStarted=false,stowedError='';
 const state=()=>builderGateEditor.E;
 const intake=document.createElement('section');intake.id='builderIntake';intake.className='builder-intake';
 const identity=document.createElement('div');identity.className='builder-identity-fields';
 function identityField(label,id){const wrap=document.createElement('label');wrap.textContent=label;const input=document.createElement('input');input.id=id;input.required=true;wrap.append(input);identity.append(wrap);return input;}
 const team=identityField('Team number','builderTeamNumber');team.inputMode='numeric';team.pattern='[0-9]{1,5}';team.maxLength=5;team.autocomplete='off';
 const name=identityField('Robot name','builderRobotName');name.maxLength=40;name.autocomplete='off';
 const poses=document.createElement('div');poses.className='builder-cad-files';
 function poseField(label,prefix){const section=document.createElement('section');section.className='builder-pose-gate';const h=document.createElement('h3');h.textContent=label;const button=document.createElement('button');button.type='button';button.className='mbtn';button.id=prefix+'Upload';button.textContent='Choose GLB';button.setAttribute('aria-label','Choose '+label);const input=document.createElement('input');input.type='file';input.accept='.glb';input.hidden=true;input.id=prefix+'File';const status=document.createElement('p');status.id=prefix+'Status';status.setAttribute('role','status');section.append(h,button,status,input);poses.append(section);button.onclick=()=>input.click();return {section,button,input,status};}
 const stowed=poseField('Stowed GLB','builderStowed'),extended=poseField('Fully extended GLB','builderExtended');
 const hint=document.createElement('p');hint.className='mhint';hint.textContent='Export the same assembly in both poses. All processing stays in this browser.';
 const readiness=document.createElement('p');readiness.id='builderIntakeStatus';readiness.setAttribute('role','status');
 intake.append(identity,poses,hint,readiness);
 const unlocked=()=>!!state().src&&acceptedSources.has(state().src);
 const identityValid=()=>/^\d{1,5}$/.test(team.value.trim())&&Number(team.value)>0&&!!name.value.trim();
 const ready=()=>!stowedError&&unlocked()&&identityValid()&&!pendingStowed&&!pendingSource&&!state().busy;
 function rememberIdentity(){if(state().src)identities.set(state().src,{team:team.value.trim(),name:name.value.trim()});}
 function setText(element,value){if(element.textContent!==value)element.textContent=value;}
 function syncBuilderGate(){
  const E=state(),panel=document.getElementById('riPanel');if(!panel)return;
  if(messageSource!==E.src){gateMessage='';messageSource=E.src;const saved=E.src&&identities.get(E.src);if(saved){team.value=saved.team;name.value=saved.name;}}
  const title=document.getElementById('riTitle');if(title&&title.textContent!=='Robot Builder')title.textContent='Robot Builder';
  if(E.step===0){intakeStarted=true;if(intake.parentNode!==panel)panel.prepend(intake);}
  const saved=E.src&&identities.get(E.src);if(E.vals&&saved){E.vals.team=saved.team;E.vals.name=saved.name;for(const [id,key] of [['riTeam','team'],['riName','name']]){const field=document.getElementById(id);if(field&&field.value!==saved[key])field.value=saved[key];}}
  const waiting=!!pendingSource||pendingStowed||E.busy;
  stowed.button.disabled=waiting;extended.button.disabled=waiting||!E.src;
  const accepted=E.src&&acceptedSources.get(E.src);
  setText(stowed.status,pendingStowed?'Reading stowed GLB…':stowedError||(E.src?'Loaded: '+E.src.name:'Required · whole robot, fully stowed'));
  setText(extended.status,pendingSource===E.src&&pendingSource?'Reading and comparing…':accepted?'Compared: '+accepted.name:gateMessage||'Required · same robot, fully extended');
  const next=document.getElementById('riNext');   // the gate only holds Next on the first step; elsewhere (a reopened draft) it lets go again
  if(next&&E.step===0){next.disabled=!ready();next.dataset.gateHeld=String(next.disabled);}else if(next&&next.dataset.gateHeld==='true'&&!E.busy){next.disabled=false;next.dataset.gateHeld='false';}
  builderGateScreen.dataset.builderIntakeReady=String(ready());
  team.setAttribute('aria-invalid',String(!!team.value&&(!/^\d{1,5}$/.test(team.value.trim())||Number(team.value)<=0)));
  for(const step of builderGateScreen.querySelectorAll('#riSteps button')){if(E.step===0&&step!==builderGateScreen.querySelector('#riSteps button'))step.disabled=!ready();}
  const missing=[];if(!identityValid())missing.push('a positive team number and robot name');if(!E.src||stowedError)missing.push('valid stowed CAD');if(!accepted)missing.push('compared extended CAD');
  setText(readiness,waiting?'Processing CAD…':missing.length?'To continue, add '+missing.join(', ')+'.':'Both poses and robot details are ready.');
  extended.section.dataset.state=accepted?'ready':'locked';
  const locked=E.step===2&&!unlocked()&&!E.draft;builderGateScreen.classList.toggle('builder-mechanisms-locked',locked);
  const cv=document.getElementById('riCv');if(cv)cv.setAttribute('aria-label',locked?'Robot preview. Upload both CAD poses before editing mechanisms.':'Robot preview: drag to turn, wheel to zoom');
  if(E.step===2){let fields=panel.querySelector(':scope > .builder-mechanism-fields');if(!fields){fields=document.createElement('fieldset');fields.className='builder-mechanism-fields';fields.setAttribute('aria-label','Mechanism settings');while(panel.firstChild)fields.appendChild(panel.firstChild);panel.append(fields);}fields.disabled=locked;fields.inert=locked;}
  // readFiles advances automatically; keep new uploads at intake until all requirements pass.
  if(intakeStarted&&!E.draft&&E.step>0&&!ready()&&typeof builderGateEditor.go==='function')builderGateEditor.go(0);
 }
 for(const input of [team,name])input.addEventListener('input',()=>{rememberIdentity();syncBuilderGate();});
 builderGateScreen.addEventListener('input',event=>{if(!['team','name'].includes(event.target.dataset?.t))return;const saved=identities.get(state().src);if(saved){saved[event.target.dataset.t]=state().vals?.[event.target.dataset.t]??event.target.value;team.value=saved.team;name.value=saved.name;} });
 async function parseMesh(file){if(!/\.glb$/i.test(file.name))throw new Error('Choose a .glb export.');const root=await builderGateEditor.parseGLB(file);let triangles=0;root.traverse(node=>{if(node.isMesh&&node.geometry?.attributes?.position)triangles+=(node.geometry.index?.count||node.geometry.attributes.position.count)/3;});if(!triangles)throw new Error('This GLB contains no mesh geometry.');return root;}
 stowed.input.onchange=async()=>{
  const file=stowed.input.files?.[0];stowed.input.value='';if(!file||pendingStowed||pendingSource||state().busy)return;
  pendingStowed=true;stowedError='';gateMessage='';syncBuilderGate();const before=state().src;
  try{await parseMesh(file);await builderGateEditor.readFiles([file]);if(!state().src||state().src===before)throw new Error('The stowed GLB could not be loaded.');rememberIdentity();builderGateEditor.go(0);}
  catch(error){stowedError='Stowed CAD: '+(error.message||'Could not read this GLB.');}
  finally{pendingStowed=false;syncBuilderGate();}
 };
 extended.input.onchange=async()=>{
  const file=extended.input.files?.[0];extended.input.value='';if(!file||pendingSource||pendingStowed||state().busy)return;
  const source=state().src;if(!source)return;acceptedSources.delete(source);pendingSource=source;gateMessage='';syncBuilderGate();
  try{
   await parseMesh(file);if(state().src!==source)throw new Error('Stowed CAD changed. Choose its matching extended GLB.');
   const prior=state().pose;await builderGateEditor.addPose(file);
   if(state().src!==source)throw new Error('Stowed CAD changed. Choose its matching extended GLB.');
   const recorded=(state().poseFiles||[]).some(existing=>existing===file||(existing.name===file.name&&existing.size===file.size&&existing.lastModified===file.lastModified));
   if(!recorded||state().poseFile!==file||state().pose===prior||!/^Added \d+ mechanism/.test(state().pose?.say||''))throw new Error('No matching mechanism movement was compared. Export the same assembly with its mechanisms fully extended.');
   acceptedSources.set(source,{name:file.name});rememberIdentity();
  }catch(error){gateMessage=error.message||'Could not read and compare this GLB.';}
  finally{pendingSource=null;syncBuilderGate();}
 };
 // Capture direct step clicks as well as Next; original loader and editors remain intact.
 builderGateScreen.addEventListener('click',event=>{if(!intakeStarted||state().draft||state().step!==0||ready())return;if(event.target.closest('#riNext,#riSteps button:not(:first-child)')){event.preventDefault();event.stopImmediatePropagation();syncBuilderGate();}},true);
 for(const type of ['pointerdown','pointermove','pointerup','click','contextmenu'])builderGateScreen.addEventListener(type,event=>{if(state().step===2&&!unlocked()&&!state().draft&&event.target.id==='riCv'){event.preventDefault();event.stopImmediatePropagation();}},true);
 const observer=new MutationObserver(syncBuilderGate);observer.observe(builderGateScreen,{childList:true,subtree:true});syncBuilderGate();
}
