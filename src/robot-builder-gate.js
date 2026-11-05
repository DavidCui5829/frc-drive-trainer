/* Require a successfully compared, declared extended export before mechanism editing.
   Runs after robot_editor.js; the retracted source remains the editor's source geometry. */
const builderGateEditor=window.__ri;
const builderGateScreen=document.getElementById('scr-rimport');
if(builderGateEditor&&builderGateScreen){
  const acceptedSources=new WeakMap();
  let pendingSource=null,gateMessage='',messageSource=null;
  const gate=document.createElement('section');
  gate.className='builder-pose-gate';gate.id='builderPoseGate';
  const heading=document.createElement('h3');heading.textContent='Fully extended CAD';
  const explanation=document.createElement('p');
  explanation.textContent='Upload a GLB of this same robot with every mechanism fully extended. Keep the same assembly and export settings as the fully retracted GLB. This comparison unlocks mechanism editing; the retracted model stays the base.';
  const upload=document.createElement('button');upload.type='button';upload.className='mbtn';upload.id='builderExtendedUpload';upload.textContent='Upload fully extended GLB';
  const message=document.createElement('p');message.id='builderExtendedStatus';message.setAttribute('role','status');
  const fileInput=document.createElement('input');fileInput.type='file';fileInput.accept='.glb';fileInput.hidden=true;fileInput.id='builderExtendedFile';
  gate.append(heading,explanation,upload,message,fileInput);
  const state=()=>builderGateEditor.E;
  const unlocked=()=>!!state().src&&acceptedSources.has(state().src);
  function syncBuilderGate(){
    const E=state(),panel=document.getElementById('riPanel');
    if(messageSource!==E.src){gateMessage='';messageSource=E.src;}
    const title=document.getElementById('riTitle');if(title&&title.textContent!=='Robot Builder')title.textContent='Robot Builder';
    if(E.step===0&&panel){
      const cadHeading=panel.querySelector('.pcard h3');
      if(cadHeading&&cadHeading.textContent!=='Upload a fully retracted GLB first')cadHeading.textContent='Upload a fully retracted GLB first';
      if(!document.getElementById('builderRetractedHint')){
        const hint=document.createElement('p');hint.id='builderRetractedHint';hint.className='mhint';
        hint.textContent='First upload a GLB of the whole robot fully retracted. In Mechanisms, upload a second GLB of the same robot fully extended before editing moving parts.';
        panel.prepend(hint);
      }
    }
    const locked=E.step===2&&!unlocked();
    builderGateScreen.classList.toggle('builder-mechanisms-locked',locked);
    const cv=document.getElementById('riCv');
    if(cv)cv.setAttribute('aria-label',locked?'Robot preview. Mechanism picking is locked until fully extended CAD is uploaded.':'Robot preview: drag to turn, wheel to zoom');
    if(E.step!==2||!panel)return;
    let fields=panel.querySelector(':scope > .builder-mechanism-fields');
    if(!fields){
      fields=document.createElement('fieldset');fields.className='builder-mechanism-fields';
      fields.setAttribute('aria-label','Mechanism settings');
      while(panel.firstChild)fields.appendChild(panel.firstChild);
      panel.append(gate,fields);
    }
    fields.disabled=locked;fields.inert=locked;
    const busy=!!pendingSource||E.busy;upload.disabled=busy||!E.src;
    const accepted=E.src&&acceptedSources.get(E.src);
    const text=pendingSource===E.src?'Reading and comparing the extended GLB…':accepted?'Mechanism editing unlocked · '+accepted.name:gateMessage||'Mechanism editing is locked until an extended GLB is successfully read and compared.';
    if(message.textContent!==text)message.textContent=text;
    gate.dataset.state=accepted?'ready':'locked';
  }
  upload.onclick=()=>fileInput.click();
  fileInput.onchange=async()=>{
    const file=fileInput.files?.[0];fileInput.value='';if(!file||pendingSource||state().busy)return;
    const source=state().src;if(!source)return;
    acceptedSources.delete(source);pendingSource=source;gateMessage='';syncBuilderGate();
    try{
      if(!/\.glb$/i.test(file.name))throw new Error('Choose a .glb export of the fully extended robot.');
      const parsed=await builderGateEditor.parseGLB(file).catch(()=>{throw new Error('Could not read this GLB. Export the fully extended robot again, then try that file.');});
      let triangles=0;
      parsed.traverse(node=>{if(node.isMesh&&node.geometry?.attributes?.position){const geometry=node.geometry;triangles+=(geometry.index?.count||geometry.attributes.position.count)/3;}});
      if(!triangles)throw new Error('That GLB has no robot mesh geometry.');
      if(state().src!==source)throw new Error('The retracted robot changed. Upload its matching extended GLB.');
      const priorComparison=state().pose;
      await builderGateEditor.addPose(file);
      if(state().src!==source)throw new Error('The retracted robot changed. Upload its matching extended GLB.');
      const recorded=(state().poseFiles||[]).some(existing=>existing===file||(existing.name===file.name&&existing.size===file.size&&existing.lastModified===file.lastModified));
      if(!recorded||state().poseFile!==file||state().pose===priorComparison||!/^Added \d+ mechanism/.test(state().pose?.say||''))throw new Error('The extended GLB could not be compared, or no mechanism moved. Check the editor status and export the same assembly with its mechanisms fully extended.');
      acceptedSources.set(source,{name:file.name});
    }catch(error){gateMessage=error.message||'Could not read the extended GLB. Try again.';}
    finally{pendingSource=null;syncBuilderGate();}
  };
  // Picking handlers live in the original editor; capture prevents them while locked.
  for(const type of ['pointerdown','pointermove','pointerup','click','contextmenu']){
    builderGateScreen.addEventListener(type,event=>{
      if(state().step===2&&!unlocked()&&event.target.id==='riCv'){
        event.preventDefault();event.stopImmediatePropagation();
      }
    },true);
  }
  const observer=new MutationObserver(syncBuilderGate);
  observer.observe(builderGateScreen,{childList:true,subtree:true});
  syncBuilderGate();
}
