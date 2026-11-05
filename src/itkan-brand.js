/* Team identities share the top-left lockup; presentation only. */
for(const lockup of document.querySelectorAll('.home-header .team-lockup,.loader-header .team-lockup')){
  const logo=document.createElement('img');
  logo.src=window.ASSETS.itkan_logo;
  logo.className='itkan-header-logo';
  logo.alt='ITKAN · FRC 9128';logo.width=36;logo.height=36;
  lockup.querySelector('img[data-logo]').after(logo);
}
const homeTeamCredits=document.createElement('div');
homeTeamCredits.className='home-team-credits';
const awtyTeamCredit=document.querySelector('.home-footer .home-credits');
awtyTeamCredit.before(homeTeamCredits);
const itkanTeamCredit=document.createElement('div');
itkanTeamCredit.className='home-credits itkan-home-credit';
const itkanName=document.createElement('b');itkanName.textContent='ITKAN';
const itkanTeam=document.createElement('span');itkanTeam.textContent='FRC 9128';
itkanTeamCredit.append(itkanName,itkanTeam);
homeTeamCredits.append(awtyTeamCredit,itkanTeamCredit);
const newsCredit=document.createElement('div');
newsCredit.className='itkan-credit news-contributor-credit';
newsCredit.textContent='ITKAN · FRC 9128';
document.querySelector('#scr-news .mfoot2').appendChild(newsCredit);
