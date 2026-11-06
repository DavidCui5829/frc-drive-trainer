/* Keep the release-note reading area reachable without moving its header/footer. */
const newsReadingArea=document.getElementById('newsList');
newsReadingArea.tabIndex=0;
newsReadingArea.setAttribute('role','region');
newsReadingArea.setAttribute('aria-label','Release notes');
