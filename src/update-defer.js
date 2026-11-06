/* Keep an active match uninterrupted. The original checker and its one-second
   presentation refresh still reveal the required reload once the match ends. */
const showAvailableUpdate=updShow;
updShow=function(){
  if(UPD.newer&&match.on&&!match.over){
    document.getElementById('updDlg').hidden=true;
    document.getElementById('updBan').hidden=true;
    return;
  }
  showAvailableUpdate();
};
updShow();
