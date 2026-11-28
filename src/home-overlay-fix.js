/* Home navigation has no implicit Controls shortcut or raw-simulation launch.
   Explicit Settings/Controls actions and driving/pre-match shortcuts stay intact. */
const quietHomeScreens=new Set(['home','solo','multiplayer','robot','online-menu','rooms','lan']);
function quietHomeNavigation(){return menuOpen&&quietHomeScreens.has(mScreen)&&!settingsOpen();}
const homeOverlayMenuKey=menuKey;
menuKey=function(event,key){
  if(quietHomeNavigation()&&!helpOpen){
    if(key==='h')return;
    if(key==='enter'){
      if(event.target?.closest?.('input,select,textarea,[contenteditable=true]'))return;
      const rows=[...home.querySelectorAll('.home-menu button.mitem')].filter(row=>!row.disabled&&row.offsetParent!==null);
      const surface=activeMenuSurface(),controls=surface?visibleControls(surface):[];
      const focused=document.activeElement?.closest('button');
      const row=rows.length?(rows.find(button=>button.classList.contains('home-input-active'))||(rows.includes(focused)?focused:rows[0])):   // the highlighted row, else the focused one (U23)
        (controls.includes(focused)?focused:controls.find(control=>control.tagName==='BUTTON'));
      if(row){event.preventDefault();focusControl(row);row.click();}
      return;
    }
  }
  homeOverlayMenuKey(event,key);
};
const homeOverlayMenuPad=menuPad;
menuPad=function(edge){
  const suppressControls=quietHomeNavigation()&&!helpOpen&&edge(3);
  homeOverlayMenuPad(suppressControls?index=>index!==3&&edge(index):edge);
};
