/* The home card has one highlight, owned by the most recent input method. */
const homeInputCard=document.querySelector('#scr-home .home-menu');
homeInputCard.dataset.homeInput='pointer';
const homeInputRows=()=>[...homeInputCard.querySelectorAll('button.mitem')];
function highlightHomeInput(row){
  homeInputRows().forEach(button=>button.classList.toggle('home-input-active',button===row));
}
function homeInputRow(target){
  const row=target?.closest?.('button.mitem');
  return row&&homeInputCard.contains(row)?row:null;
}
function useHomeNavigation(){homeInputCard.dataset.homeInput='navigation';}
function useHomePointer(event){
  homeInputCard.dataset.homeInput='pointer';
  homeInputRows().forEach(button=>button.classList.remove('gpf'));
  highlightHomeInput(homeInputRow(event.target));
}
homeInputCard.addEventListener('pointermove',useHomePointer);
homeInputCard.addEventListener('pointerdown',useHomePointer);
homeInputCard.addEventListener('pointerleave',()=>{
  if(homeInputCard.dataset.homeInput==='pointer')highlightHomeInput(null);
});
homeInputCard.addEventListener('focusin',event=>{
  if(homeInputCard.dataset.homeInput==='navigation')highlightHomeInput(homeInputRow(event.target));
});
// Window capture runs before the menu's document-level Tab focus trap.
window.addEventListener('keydown',event=>{
  if(!menuOpen||home.hidden||event.altKey||event.ctrlKey||event.metaKey)return;
  if(!['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','Enter',' '].includes(event.key))return;
  const pointerEnter=event.key==='Enter'&&homeInputCard.dataset.homeInput==='pointer';
  const pointerRow=pointerEnter?homeInputRows().find(row=>row.classList.contains('home-input-active')):null;
  useHomeNavigation();
  if(pointerEnter){
    if(pointerRow)focusControl(pointerRow);
    highlightHomeInput(pointerRow);
  }else highlightHomeInput(homeInputRow(document.activeElement));
},true);
const homeInputFocusControl=focusControl;
focusControl=function(control){
  homeInputFocusControl(control);
  if(homeInputCard.dataset.homeInput==='navigation'&&homeInputRow(control))highlightHomeInput(control);
};
const homeInputMove=mMove;
mMove=function(dx,dy){
  if(menuOpen&&!home.hidden)useHomeNavigation();
  homeInputMove(dx,dy);
  if(menuOpen&&!home.hidden)highlightHomeInput(homeInputRow(document.activeElement));
};
const homeInputMenuPad=menuPad;
menuPad=function(edge){
  const stickMoving=Math.max(Math.abs(pad.gp?.axes?.[0]||0),Math.abs(pad.gp?.axes?.[1]||0))>=.55;
  if(menuOpen&&!home.hidden&&(stickMoving||[0,1,4,5,12,13,14,15].some(index=>edge(index))))useHomeNavigation();
  homeInputMenuPad(edge);
};
