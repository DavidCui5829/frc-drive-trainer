/* The home backdrop is a pre-rendered image of the actual field without the venue. */
const originalHomeCanvas=document.getElementById('homeShowcase');
const homeFieldImage=document.createElement('img');
homeFieldImage.id='homeShowcase';homeFieldImage.className='home-field-image';
homeFieldImage.alt='';homeFieldImage.setAttribute('aria-hidden','true');
homeFieldImage.decoding='async';homeFieldImage.draggable=false;
homeFieldImage.width=1920;homeFieldImage.height=1080;
// the WebP first, the PNG to browsers without it; the <picture> makes no box of its own (display:contents)
const homeFieldPicture=document.createElement('picture');homeFieldPicture.style.display='contents';
if(window.ASSETS.menu_field_webp){const source=document.createElement('source');source.type='image/webp';source.srcset=window.ASSETS.menu_field_webp;homeFieldPicture.appendChild(source);}
originalHomeCanvas.replaceWith(homeFieldImage);homeFieldPicture.appendChild(homeFieldImage);document.body.appendChild(homeFieldPicture);
document.getElementById('showcaseRobot')?.remove();document.querySelector('.showcase-info')?.remove();
const homeFieldForcedColors=matchMedia('(forced-colors: active)');
const homeFieldScreens=['home','solo','multiplayer','robot','leader','replays','drills','autos','rimport','news','rules','robots'];
const homeFieldStats={renders:0,fieldRenders:0,robotRenders:0,coveredMainRendersSkipped:0};
let homeFieldReady=false,homeFieldFailed=false;
function homeFieldWanted(){return (menuOpen&&homeFieldScreens.includes(mScreen))||settingsOpen();}
function homeFieldVisible(){return homeFieldWanted()&&!document.hidden&&!helpOpen&&!planOpen&&!homeFieldForcedColors.matches;}
function syncHomeField(){
 const wanted=homeFieldWanted()&&!homeFieldForcedColors.matches;
 homeFieldImage.hidden=!wanted||homeFieldFailed;
 document.body.classList.toggle('showcase-active',wanted&&homeFieldReady&&!homeFieldFailed);
 document.body.classList.toggle('showcase-settings',settingsOpen());
}
homeFieldImage.addEventListener('load',()=>{homeFieldReady=homeFieldImage.naturalWidth>0;syncHomeField();});
homeFieldImage.addEventListener('error',()=>{homeFieldFailed=true;syncHomeField();});
homeFieldImage.src=window.ASSETS.menu_field;
const baseStaticHomeNav=nav;nav=function(screen,push){baseStaticHomeNav(screen,push);syncHomeField();};window.nav=nav;
const homeFieldObserver=new MutationObserver(syncHomeField);
homeFieldObserver.observe(menuRoot,{attributes:true,attributeFilter:['hidden']});
for(const [id,attribute] of [['drawer','class'],['help','hidden'],['nameDlg','hidden'],['plan','hidden']])homeFieldObserver.observe(document.getElementById(id),{attributes:true,attributeFilter:[attribute]});
document.addEventListener('visibilitychange',syncHomeField);homeFieldForcedColors.addEventListener('change',syncHomeField);
window.__menuPresentation={mode:'image',location:'whole-field',get active(){return false;},get ready(){return homeFieldReady&&!homeFieldFailed;},get visible(){return homeFieldVisible()&&homeFieldReady&&!homeFieldFailed;},get robot(){return null;},get phase(){return 'field';},get angle(){return 0;},get heading(){return 0;},get pitch(){return 0;},get completedTurns(){return 0;},get completedCycles(){return 0;},get imageDimensions(){return {width:homeFieldImage.naturalWidth,height:homeFieldImage.naturalHeight};},get stats(){return {...homeFieldStats};}};
// The image's own opaque charcoal backdrop covers the viewport even where it is letterboxed.
// Keep all loading/warmup and actual gameplay draws intact.
const originalStaticHomeRender=renderer.render;
renderer.render=function(...args){
 if(menuOpen&&LD.done&&homeFieldReady&&!homeFieldFailed&&homeFieldVisible()&&!homeFieldImage.hidden){homeFieldStats.coveredMainRendersSkipped++;return;}
 return originalStaticHomeRender.apply(this,args);
};
syncHomeField();
