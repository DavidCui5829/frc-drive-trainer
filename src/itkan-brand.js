/* Team identities share the top-left lockup; presentation only. */
for(const lockup of document.querySelectorAll('.home-header .team-lockup,.loader-header .team-lockup')){
  const logo=document.createElement('img');
  logo.src=window.ASSETS.itkan_logo;
  logo.className='itkan-header-logo';
  logo.alt='ITKAN · FRC 9128';logo.width=36;logo.height=36;
  lockup.querySelector('img[data-logo]').after(logo);
}
const welcomeLogo=document.querySelector('#nameForm img[data-logo]');
const welcomeBrands=document.createElement('div');
welcomeBrands.className='welcome-team-logos';
welcomeLogo.before(welcomeBrands);
welcomeLogo.alt='AwtyBots · FRC 5829';
const welcomeItkanLogo=document.createElement('img');
welcomeItkanLogo.src=window.ASSETS.itkan_logo;
welcomeItkanLogo.className='welcome-itkan-logo';
welcomeItkanLogo.alt='ITKAN · FRC 9128';
welcomeItkanLogo.width=80;welcomeItkanLogo.height=80;
welcomeBrands.append(welcomeLogo,welcomeItkanLogo);
const homeTeamCredits=document.createElement('div');
homeTeamCredits.className='home-team-credits';
const awtyTeamCredit=document.querySelector('.home-footer .home-credits');
awtyTeamCredit.classList.add('awty-home-credit');
const awtyName=document.createElement('b');awtyName.textContent='AwtyBots';
const awtyNumber=document.createElement('span');awtyNumber.textContent='FRC 5829';
awtyTeamCredit.replaceChildren(awtyName,awtyNumber);
awtyTeamCredit.before(homeTeamCredits);
const itkanTeamCredit=document.createElement('div');
itkanTeamCredit.className='home-credits itkan-home-credit';
const itkanName=document.createElement('b');itkanName.textContent='ITKAN';
const itkanTeam=document.createElement('span');itkanTeam.textContent='FRC 9128';
itkanTeamCredit.append(itkanName,itkanTeam);
homeTeamCredits.append(awtyTeamCredit,itkanTeamCredit);
// One credit component supplies both surfaces, so their team text and metrics cannot drift.
const loaderTeamCredits=homeTeamCredits.cloneNode(true);loaderTeamCredits.classList.add('loader-team-credits');
for(const node of loaderTeamCredits.querySelectorAll('[id]'))node.removeAttribute('id');
const loaderTeamFooter=document.querySelector('#loader .loader-footer');
loaderTeamFooter.firstElementChild.replaceWith(loaderTeamCredits);
loaderTeamFooter.lastElementChild.classList.add('loader-product-credit');
const newsCredit=document.createElement('div');
newsCredit.className='itkan-credit news-contributor-credit';
newsCredit.textContent='ITKAN · FRC 9128';
document.querySelector('#scr-news .mfoot2').appendChild(newsCredit);
