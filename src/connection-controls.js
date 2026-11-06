/* Connection cards use the home menu's single highlight ownership. */
const connectionCards=['scr-online-menu','scr-lan'].map(id=>document.getElementById(id)).filter(Boolean);
const connectionButtons=card=>[...card.querySelectorAll('button')];
function connectionButton(card,target){const button=target?.closest?.('button');return button&&card.contains(button)&&!button.disabled?button:null;}
function highlightConnectionInput(card,button){
  for(const surface of connectionCards)for(const row of connectionButtons(surface))row.classList.toggle('connection-input-active',surface===card&&row===button&&!row.disabled);
}
function visibleConnectionCard(){return connectionCards.find(card=>!card.hidden&&card.offsetParent!==null);}
for(const card of connectionCards){
  card.dataset.connectionInput='pointer';
  const pointer=event=>{
    card.dataset.connectionInput='pointer';
    connectionButtons(card).forEach(button=>button.classList.remove('gpf'));
    highlightConnectionInput(card,connectionButton(card,event.target));
  };
  card.addEventListener('pointermove',pointer);card.addEventListener('pointerdown',pointer);
  card.addEventListener('pointerleave',()=>{if(card.dataset.connectionInput==='pointer')highlightConnectionInput(card,null);});
  card.addEventListener('focusin',event=>{if(card.dataset.connectionInput==='navigation')highlightConnectionInput(card,connectionButton(card,event.target));});
}
window.addEventListener('keydown',event=>{
  if(!menuOpen||event.altKey||event.ctrlKey||event.metaKey)return;
  const card=visibleConnectionCard();if(!card)return;
  if(!['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','Enter',' '].includes(event.key))return;
  const editable=event.target?.closest?.('input,select,textarea,[contenteditable=true]');
  if(editable&&event.key!=='Tab')return;
  const pointerEnter=event.key==='Enter'&&card.dataset.connectionInput==='pointer';
  const pointerRow=pointerEnter?connectionButtons(card).find(button=>button.classList.contains('connection-input-active')&&!button.disabled&&button.offsetParent!==null):null;
  card.dataset.connectionInput='navigation';
  if(pointerRow)focusControl(pointerRow);
  highlightConnectionInput(card,connectionButton(card,document.activeElement));
},true);
const connectionFocusControl=focusControl;
focusControl=function(control){
  connectionFocusControl(control);
  const card=connectionCards.find(surface=>surface.contains(control));
  if(card){card.dataset.connectionInput='navigation';highlightConnectionInput(card,connectionButton(card,control));}
};
const connectionMenuPad=menuPad;
menuPad=function(edge){
  const card=menuOpen?visibleConnectionCard():null;
  const moving=Math.max(Math.abs(pad.gp?.axes?.[0]||0),Math.abs(pad.gp?.axes?.[1]||0))>=.55;
  if(card&&(moving||[0,1,4,5,12,13,14,15].some(index=>edge(index)))){
    const pointerRow=card.dataset.connectionInput==='pointer'&&edge(0)?connectionButtons(card).find(button=>button.classList.contains('connection-input-active')&&!button.disabled&&button.offsetParent!==null):null;
    card.dataset.connectionInput='navigation';if(pointerRow)focusControl(pointerRow);
    highlightConnectionInput(card,connectionButton(card,document.activeElement));
  }
  if(card&&(edge(0)||edge(9))&&connectionCodeRenders.has(document.activeElement)){submitConnectionCode(document.activeElement);return;}
  connectionMenuPad(edge);
};

function normalizeConnectionCode(value){return String(value??'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);}
const nativeConnectionValue=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
const connectionCodeRenders=new WeakMap(),connectionCodeInputs=[],connectionCodeStates=new WeakMap();
function submitConnectionCode(input){
  const state=connectionCodeStates.get(input),code=normalizeConnectionCode(input.value);
  const button=document.getElementById(input.id==='lanCode'?'lanJoin':'netJoin');
  if(!state||code.length!==4||!button||button.disabled||(typeof ONL!=='undefined'&&ONL.pend)||(state.locked&&state.submitted===code))return false;
  state.locked=true;state.submitted=code;
  const name=document.getElementById(input.id==='lanCode'?'lanDriverName':'onlineDriverName');
  if(name&&window.MultiplayerUI?.setDriverName)window.MultiplayerUI.setDriverName(name.value);
  button.click();return true;
}
function resetConnectionCodeAttempts(){for(const input of connectionCodeInputs)connectionCodeStates.get(input).locked=false;}
for(const id of ['netCodeIn','lanCode']){
  const input=document.getElementById(id);if(!input)continue;
  const state={locked:false,submitted:''};connectionCodeStates.set(input,state);
  const join=document.getElementById(id==='lanCode'?'lanJoin':'netJoin');if(join){join.hidden=true;join.classList.remove('connection-input-active','gpf');}
  const widget=document.createElement('div');widget.className='connection-code-widget';widget.dataset.codeFocused='false';
  const slots=document.createElement('div');slots.className='connection-code-slots';slots.setAttribute('aria-hidden','true');
  for(let index=0;index<4;index++){const cell=document.createElement('span');cell.className='connection-code-cell';slots.appendChild(cell);}
  input.before(widget);widget.append(input,slots);input.classList.add('connection-code-native');
  // Normalize the full native paste before limiting the resulting four letters.
  // Native maxlength would discard raw characters before punctuation is removed.
  input.removeAttribute('maxlength');input.pattern='[A-Z]{4}';input.autocapitalize='characters';input.spellcheck=false;
  input.setAttribute('aria-label','Four-letter room code');input.inputMode='text';input.placeholder='';
  input.enterKeyHint='go';input.setAttribute('aria-description','Entering four letters joins automatically. Press Enter or controller A to retry after an error.');
  function render(normalize=false){
    const raw=nativeConnectionValue.get.call(input),value=normalizeConnectionCode(raw);
    const start=input.selectionStart??value.length,end=input.selectionEnd??start;
    let caret=start,selectionEnd=end;
    if(normalize&&raw!==value){
      caret=normalizeConnectionCode(raw.slice(0,start)).length;selectionEnd=normalizeConnectionCode(raw.slice(0,end)).length;
      nativeConnectionValue.set.call(input,value);input.setSelectionRange(caret,selectionEnd);
    }
    const focused=document.activeElement===input;widget.dataset.codeFocused=String(focused);
    [...slots.children].forEach((cell,index)=>{
      cell.textContent=value[index]||'';
      cell.classList.toggle('is-caret',focused&&caret===selectionEnd&&index===Math.min(caret,3));
      cell.classList.toggle('is-selected',focused&&index>=caret&&index<selectionEnd);
      cell.classList.toggle('caret-after',caret===4);
    });
  }
  // Only this original input instance is wrapped. Existing IDs, input listeners,
  // selection APIs and Enter handlers remain the actual network form controls.
  Object.defineProperty(input,'value',{configurable:true,enumerable:true,
    get(){return nativeConnectionValue.get.call(input);},
    set(value){const code=normalizeConnectionCode(value);if(code!==state.submitted)state.locked=false;nativeConnectionValue.set.call(input,code);render();}
  });
  input.addEventListener('input',event=>{render(true);if(input.value!==state.submitted)state.locked=false;if(event.isTrusted&&!event.isComposing)submitConnectionCode(input);},true);input.addEventListener('change',()=>render(true),true);
  for(const event of ['focus','blur','keyup','click','select'])input.addEventListener(event,()=>render());
  widget.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    const cells=[...slots.children],cell=cells.find(item=>{const rect=item.getBoundingClientRect();return event.clientX>=rect.left&&event.clientX<=rect.right;});
    if(!cell)return;
    event.preventDefault();input.focus({preventScroll:true});
    const index=cells.indexOf(cell),rect=cell.getBoundingClientRect(),value=input.value;
    const caret=Math.min(value.length,index+(value[index]&&event.clientX>rect.left+rect.width/2?1:0));
    if(event.detail>1)input.select();else input.setSelectionRange(caret,caret);
    render();
  });
  connectionCodeInputs.push(input);connectionCodeRenders.set(input,render);render(true);
}
document.addEventListener('selectionchange',()=>{connectionCodeRenders.get(document.activeElement)?.();});
function syncConnectionCodes(){for(const input of connectionCodeInputs)connectionCodeRenders.get(input)(true);}
const connectionCodesNav=nav;
nav=function(screen,push){const previous=mScreen;connectionCodesNav(screen,push);syncConnectionCodes();if(previous!==mScreen&&['online-menu','lan'].includes(mScreen))resetConnectionCodeAttempts();};window.nav=nav;
window.addEventListener('keydown',event=>{
  if(event.key!=='Enter'||!connectionCodeRenders.has(event.target))return;
  event.preventDefault();event.stopImmediatePropagation();if(!event.repeat)submitConnectionCode(event.target);
},true);
if(typeof netFail==='function'){
  const connectionCodeFailure=netFail;
  netFail=function(...args){const result=connectionCodeFailure.apply(this,args);resetConnectionCodeAttempts();return result;};window.netFail=netFail;
}
if(typeof netClientData==='function'){
  const connectionCodeClientData=netClientData;
  netClientData=function(data,...args){if(data?.t==='bye')resetConnectionCodeAttempts();return connectionCodeClientData.call(this,data,...args);};window.netClientData=netClientData;
}
window.ConnectionControls={syncCodes:syncConnectionCodes};
