/* Keep the release-note reading area reachable without moving its header/footer. */
const newsReadingArea=document.getElementById('newsList');
newsReadingArea.tabIndex=0;
newsReadingArea.setAttribute('role','region');
newsReadingArea.setAttribute('aria-label','Release notes');
/* Licenses: the open-source libraries and fonts the site ships, with their licenses (one text file). Opened as a blob so it also
   works in the single-file build, where the file is a data: URL that a new tab may not open directly. */
const newsLicenses=document.getElementById('newsLicenses');
if(newsLicenses)newsLicenses.addEventListener('click',()=>{const url=window.ASSETS&&window.ASSETS.third_party_notices;if(!url)return;
  const tab=window.open('','_blank');
  fetch(url).then(r=>r.blob()).then(b=>{const u=URL.createObjectURL(new Blob([b],{type:'text/plain;charset=utf-8'}));if(tab)tab.location.href=u;else window.open(u,'_blank');setTimeout(()=>URL.revokeObjectURL(u),60000);})
    .catch(()=>{if(tab)tab.close();});});
