/* Menu polish (2026-11-26, decisions U13+): one icon family, short descriptions on every launch choice, and clearer
   states. Presentation only: no ids, handlers, routes or button text change (descriptions are CSS-drawn from
   data-desc, so every label's textContent stays what the tests and gamepad code expect). */
const POLISH_ICONS={
 play:'<path d="M8 5.5v13l10-6.5z"/>',
 users:'<circle cx="9" cy="8" r="3.25"/><path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5"/><path d="M16 5.2a3.2 3.2 0 0 1 0 6"/><path d="M18 14.3c1.6.7 2.6 2.4 3 4.7"/>',
 robot:'<rect x="4" y="8" width="16" height="11" rx="2.5"/><path d="M12 8V4.5M9 13h.01M15 13h.01M9.5 16.5h5"/><circle cx="12" cy="4" r="1"/>',
 trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/>',
 replay:'<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/><path d="M10.5 9.2v5.6l4.4-2.8z"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6"/>',
 arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
 back:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
 restart:'<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/>',
 door:'<path d="M14 4H6.5A1.5 1.5 0 0 0 5 5.5v13A1.5 1.5 0 0 0 6.5 20H14"/><path d="M10 12h10M16.5 8.5 20 12l-3.5 3.5"/>',
 home:'<path d="M4 11 12 4l8 7"/><path d="M6 9.5V20h12V9.5"/>',
 pad:'<path d="M7.5 7h9a4.5 4.5 0 0 1 4.3 5.8l-1.2 4a2.4 2.4 0 0 1-4.1.9L13.8 16h-3.6l-1.7 1.7a2.4 2.4 0 0 1-4.1-.9l-1.2-4A4.5 4.5 0 0 1 7.5 7z"/><path d="M8 10v3M6.5 11.5h3M15.5 11h.01M17.5 12.5h.01"/>',
 flag:'<path d="M6 21V4M6 4h11l-2.5 4L17 12H6"/>',
 target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6"/>',
 split:'<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M12 5v14"/>',
 globe:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.6 3.5 5.4 3.5 8.5s-1.1 5.9-3.5 8.5c-2.4-2.6-3.5-5.4-3.5-8.5s1.1-5.9 3.5-8.5z"/>',
 lan:'<rect x="4" y="4" width="16" height="6" rx="1.5"/><path d="M12 10v4M6 18h12M6 14v4M18 14v4M12 14v4M7.5 7h.01"/>',
 import:'<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
 route:'<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6.5a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7H16"/>',
 list:'<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
 film:'<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M7.5 5v14M16.5 5v14M3.5 9.5h4M3.5 14.5h4M16.5 9.5h4M16.5 14.5h4"/>',
 key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l2.5 2.5M14 9l2 2"/>',
 cloud:'<path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.3 1.6A3.8 3.8 0 0 1 17.5 18z"/><path d="M4 4l16 16"/>'
};
function polishIcon(name,cls){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 svg.classList.add('ui-icon');if(cls)svg.classList.add(cls);svg.innerHTML=POLISH_ICONS[name]||'';return svg;
}
const polishReef=typeof FM!=='undefined'&&FM==='reefscape';
// Home: three launch cards get an icon and a one-line summary of what is inside; the tool row gets icons.
const polishLaunch={
 solo:['play',polishReef?'Practice matches and free drive':'Practice, drills and a training plan'],
 multiplayer:['users',polishReef?'Splitscreen, online and LAN (REBUILT for now)':'Splitscreen, online rooms and LAN'],
 robot:['robot',polishReef?'Choose or import a robot':'Choose, import and run autos']
};
for(const [navKey,[icon,desc]] of Object.entries(polishLaunch)){
 const button=homeList.querySelector('[data-nav='+navKey+']');if(!button)continue;
 const arrow=button.querySelector('.home-launch-arrow');if(arrow)arrow.innerHTML=POLISH_ICONS.arrow;
 // wrap the bare label text so the description can sit under it; textContent is unchanged
 const text=[...button.childNodes].find(node=>node.nodeType===3&&node.textContent.trim());
 if(text){const label=document.createElement('span');label.className='home-launch-label';label.dataset.desc=desc;text.replaceWith(label);label.appendChild(text);}
 button.prepend(polishIcon(icon,'home-launch-icon'));button.classList.add('home-launch');
}
for(const [navKey,icon] of [['leader','trophy'],['replays','replay'],['settings','gear'],['resume','play']]){
 const button=homeList.querySelector('[data-nav='+navKey+']');if(button&&!button.querySelector('.ui-icon'))button.prepend(polishIcon(icon,'home-tool-icon'));
}
// Home submenus (Singleplayer / Multiplayer / Robots): the category is a real heading, each choice carries an icon and
// the same summary the full hub page shows, and Back is a quieter row under a divider.
// REEFSCAPE: these rows get a "REBUILT only for now" note (multiplayer-menu.js) after the rows are built
const polishSubIcons={single:'play',drills:'target',plan:'list',multi:'split',online:'globe','online-menu':'globe',lan:'lan',robots:'robot',rimport:'import',autos:'route'};
function polishSubmenu(){
 if(homeSubmenu.hidden)return;
 const parent=homeSubmenu.querySelector('.menu-parent');if(parent){parent.setAttribute('role','heading');parent.setAttribute('aria-level','2');}
 const source=document.getElementById('scr-'+mScreen);
 for(const button of homeSubmenu.querySelectorAll('button.mitem')){
  if(button.dataset.polished)continue;button.dataset.polished='1';
  if(button.dataset.nav==='back'){button.classList.add('menu-back');button.prepend(polishIcon('back','menu-row-icon'));continue;}
  button.prepend(polishIcon(polishSubIcons[button.dataset.nav]||'arrow','menu-row-icon'));
  if(!button.querySelector('.reef-only-note')&&!(polishReef&&['online-menu','lan','multi'].includes(button.dataset.nav))){
   const small=source&&source.querySelector('.hub-options [data-nav="'+button.dataset.nav+'"] small');
   const desc=small&&small.textContent.trim();
   if(desc){const text=[...button.childNodes].find(node=>node.nodeType===3&&node.textContent.trim());if(text){const label=document.createElement('span');label.className='menu-row-label';label.dataset.desc=desc;text.replaceWith(label);label.appendChild(text);}}
  }
 }
}
new MutationObserver(polishSubmenu).observe(homeSubmenu,{childList:true});polishSubmenu();
// syncHomeSubmenu rebuilds the rows and measures them in the same task, so decorate them before that measurement
// (the observer alone runs after it, and the card would animate to the shorter undecorated height).
const polishAnimateHome=animateHomeMenu;animateHomeMenu=function(previous,list,...rest){if(list===homeSubmenu)polishSubmenu();return polishAnimateHome.call(this,previous,list,...rest);};
// Pause menu: each action gets its icon; the selection is the only filled row.
// openPause rewrites some labels with textContent (Restart match / Reset robot, Main menu ...), so the icons are put
// back whenever a row's children change.
const polishPauseIcons=[['resume','play'],['restart','restart'],['room','door'],['end','flag'],['settings','gear'],['controls','pad'],['menu','home']];
function polishPause(){for(const [action,icon] of polishPauseIcons){const item=document.querySelector('#pmList [data-pm="'+action+'"]');if(item&&!item.querySelector('.ui-icon'))item.prepend(polishIcon(icon,'pm-icon'));}}
const polishPauseList=document.getElementById('pmList');
if(polishPauseList)new MutationObserver(polishPause).observe(polishPauseList,{childList:true,subtree:true});polishPause();
// Online and LAN cards: say what the four code boxes are for, and draw the host choices as buttons.
for(const card of [document.getElementById('scr-online-menu'),document.getElementById('scr-lan')]){
 const code=card&&card.querySelector('.multiplayer-code-row');if(!code||code.previousElementSibling?.classList.contains('connection-code-label'))continue;
 const label=document.createElement('p');label.className='connection-code-label';label.textContent='Join with a room code';code.before(label);
 label.hidden=code.hidden;new MutationObserver(()=>{label.hidden=code.hidden;}).observe(code,{attributes:true,attributeFilter:['hidden']});
}
// Robot picker: tag the selected tile with a check mark (the gold fill used to hide the robot's name).
const polishRobotGrid=document.getElementById('rGrid');
if(polishRobotGrid)new MutationObserver(()=>{for(const tile of polishRobotGrid.querySelectorAll('.rtile'))if(!tile.querySelector('.rtile-check')){const check=document.createElement('span');check.className='rtile-check';check.setAttribute('aria-hidden','true');check.innerHTML='<svg viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10"/></svg>';tile.appendChild(check);}}).observe(polishRobotGrid,{childList:true});
// Help card: its Close row stays on screen while the long controls list scrolls.
document.querySelector('#help .go')?.classList.add('help-actions');
