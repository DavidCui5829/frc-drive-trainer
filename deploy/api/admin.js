// Owner page: leaderboard activity log, who watched which replay, and the boards with their replay views.
// GET /admin (rewrite in vercel.json) -> this page, but only on the owner's protected addresses (see _owner.js);
// on the public site it is a plain 404. The page reads /api/lb?logs=1 and /api/lb?views=1 from the same address,
// once when opened and again only on Refresh (each read lists the Blob store, a limited monthly allowance).
const ownerHost = require('./_owner.js');

const PAGE = String.raw`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Drive Trainer owner</title>
<style>
:root{--bg:#060b08;--panel:#0e1712;--line:rgba(170,200,150,.17);--text:#e8efe6;--dim:#9db09f;--gold:#e1b041;--gold-2:#f4d27a;--green:#13844a;--red:#e05a62;--blue:#6d93ff}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
header{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;padding:14px 16px;border-bottom:1px solid var(--line);background:#0a120d;position:sticky;top:0;z-index:2}
h1{margin:0;font-size:17px;color:var(--gold-2);letter-spacing:.02em}h1 small{color:var(--dim);font-weight:400;margin-left:8px;font-size:13px}
nav{display:flex;gap:6px}nav button,.btn{background:transparent;color:var(--dim);border:1px solid var(--line);border-radius:8px;padding:6px 12px;font:inherit;cursor:pointer}
nav button[aria-selected=true]{background:var(--green);border-color:var(--green);color:#fff}.btn:hover,nav button:hover{color:var(--text)}
.sp{flex:1}#st{color:var(--dim);font-size:12px}
main{padding:16px;max-width:1200px;margin:0 auto}section[hidden]{display:none}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:10px 12px}.card b{display:block;font-size:22px;color:var(--gold-2)}.card span{color:var(--dim);font-size:12px}
.bar{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}input,select{background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:6px 10px;font:inherit}input{min-width:220px}
.wrap{overflow-x:auto;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
table{border-collapse:collapse;width:100%;min-width:640px}th,td{text-align:left;padding:7px 10px;border-bottom:1px solid var(--line);white-space:nowrap}
th{color:var(--dim);font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.04em;background:#0b140f;position:sticky;top:0}
td.w{white-space:normal}tr:last-child td{border-bottom:0}.num{text-align:right;font-variant-numeric:tabular-nums}
.k{display:inline-block;padding:1px 8px;border-radius:99px;font-size:12px;border:1px solid var(--line)}
.k.good{color:#7fe0a4;border-color:#2c6b47}.k.bad{color:var(--red);border-color:#7a2f35}.k.rep{color:var(--blue);border-color:#33478a}.k.dim{color:var(--dim)}
h2{font-size:15px;margin:18px 0 8px;color:var(--gold)}a{color:var(--gold-2)}.empty{color:var(--dim);padding:14px}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px}
</style></head><body>
<header><h1>Drive Trainer · owner<small>private: only you can open this</small></h1>
<nav role="tablist"><button role="tab" data-t="log" aria-selected="true">Activity</button><button role="tab" data-t="views">Replay views</button><button role="tab" data-t="board">Leaderboard</button></nav>
<span class="sp"></span><span id="st">loading…</span><button class="btn" id="re">Refresh</button></header>
<main>
<section id="t-log"><div class="cards" id="logCards"></div>
  <div class="bar"><input id="q" placeholder="Search driver, robot, reason…" aria-label="Search the log"><select id="kind" aria-label="Event type"><option value="">All events</option></select></div>
  <div class="wrap"><table><thead><tr><th>When</th><th>Event</th><th>Driver</th><th>Robot</th><th>Board</th><th class="num">Score</th><th>Details</th></tr></thead><tbody id="logRows"></tbody></table></div></section>
<section id="t-views" hidden><div class="cards" id="viewCards"></div>
  <div class="two"><div><h2>Most watched runs</h2><div class="wrap"><table><thead><tr><th>Run</th><th>Robot</th><th class="num">Views</th><th>Viewers</th></tr></thead><tbody id="byRun"></tbody></table></div></div>
  <div><h2>Viewers</h2><div class="wrap"><table><thead><tr><th>Viewer</th><th class="num">Views</th><th>Last</th></tr></thead><tbody id="byViewer"></tbody></table></div></div></div>
  <h2>Every view</h2><div class="wrap"><table><thead><tr><th>When</th><th>Viewer</th><th>Watched</th><th>Robot</th><th>Run posted</th></tr></thead><tbody id="viewRows"></tbody></table></div></section>
<section id="t-board" hidden><div id="boards"></div></section>
</main>
<script>
var PUB='https://drive-trainer-5829.vercel.app',D={logs:[],views:[],boards:{}};
function $(id){return document.getElementById(id)}
function el(tag,txt,cls){var e=document.createElement(tag);if(txt!=null)e.textContent=String(txt);if(cls)e.className=cls;return e}
function row(cells){var tr=document.createElement('tr');cells.forEach(function(c){var td=c instanceof Node?(c.tagName==='TD'?c:wrapTd(c)):el('td',c);tr.appendChild(td)});return tr}
function wrapTd(n){var td=document.createElement('td');td.appendChild(n);return td}
function num(v){var td=el('td',v==null?'':v,'num');return td}
function when(s){var d=new Date(s);return d.toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'})}
function ago(s){var m=(Date.now()-new Date(s))/6e4;return m<1?'just now':m<60?Math.round(m)+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'}
function badge(k){var c=/refused/.test(k)?'bad':/posted/.test(k)?'rep':/new best/.test(k)?'good':'dim';return el('span',k,'k '+c)}
function fill(tb,rows,cols,empty){tb.textContent='';if(!rows.length){var tr=document.createElement('tr'),td=el('td',empty,'empty');td.colSpan=cols;tr.appendChild(td);tb.appendChild(tr);return}rows.forEach(function(r){tb.appendChild(r)})}
function cards(box,list){box.textContent='';list.forEach(function(c){var d=el('div',null,'card');d.appendChild(el('b',c[1]));d.appendChild(el('span',c[0]));box.appendChild(d)})}
function detail(e){var p=[];if(e.why)p.push(e.why);if(e.rank)p.push('#'+e.rank+(e.board==='match'?' for '+e.robot:''));if(e.was!=null)p.push('was '+e.was);if(e.best!=null&&e.k==='score kept')p.push('best stays '+e.best);if(e.kb)p.push(e.kb+' KB');if(e.k&&e.k.indexOf('score')===0||e.k==='new best')p.push(e.page?'page v'+e.page:'old page');if(e.cfg)p.push('AUTO '+(e.cfg.auto||'?')+(e.cfg.stock===false?' · NOT stock':e.cfg.stock?' · stock settings':''));return p.join(' · ')}
function cfgText(c){return c?Object.keys(c).map(function(k){return k+': '+c[k]}).join('\n'):''}
function drawLog(){var q=$('q').value.trim().toLowerCase(),k=$('kind').value;
  var L=D.logs.filter(function(e){return(!k||e.k===k)&&(!q||JSON.stringify(e).toLowerCase().indexOf(q)>=0)});
  fill($('logRows'),L.slice(0,800).map(function(e){return row([el('td',when(e.at)),badge(e.k),el('td',e.name||''),el('td',e.robot||''),el('td',e.board||''),num(e.value),(function(){var td=el('td',detail(e),'w');if(e.cfg)td.title='Settings used\n'+cfgText(e.cfg);return td})()])}),7,'Nothing logged yet. Score posts and replay uploads show here from this deploy on.');
  var day=Date.now()-864e5,d=D.logs.filter(function(e){return new Date(e.at)>day});
  cards($('logCards'),[['events, last 24 h',d.length],['new bests, 24 h',d.filter(function(e){return e.k==='new best'}).length],['refused, 24 h',d.filter(function(e){return/refused/.test(e.k)}).length],['replays posted, 24 h',d.filter(function(e){return e.k==='replay posted'}).length]])}
function runKey(r){return r.robot+'|'+r.name+'|'+r.ts}
function drawViews(){var V=D.views,byRun={},byV={};
  V.forEach(function(v){var k=runKey(v.run);(byRun[k]=byRun[k]||{run:v.run,n:0,who:{}}).n++;byRun[k].who[v.viewer]=1;var w=byV[v.viewer]=byV[v.viewer]||{n:0,last:v.at};w.n++;if(v.at>w.last)w.last=v.at});
  var runs=Object.keys(byRun).map(function(k){return byRun[k]}).sort(function(a,b){return b.n-a.n});
  fill($('byRun'),runs.map(function(r){return row([el('td',r.run.name),el('td',r.run.robot),num(r.n),el('td',Object.keys(r.who).join(', '),'w')])}),4,'No replay has been watched yet.');
  var vw=Object.keys(byV).map(function(k){return [k,byV[k]]}).sort(function(a,b){return b[1].n-a[1].n});
  fill($('byViewer'),vw.map(function(x){return row([el('td',x[0]),num(x[1].n),el('td',ago(x[1].last))])}),3,'No viewers yet.');
  fill($('viewRows'),V.slice(0,800).map(function(v){return row([el('td',when(v.at)),el('td',v.viewer),el('td',v.run.name),el('td',v.run.robot),el('td',when(v.run.ts))])}),5,'No views yet.');
  var day=Date.now()-864e5;cards($('viewCards'),[['views, all time',V.length],['views, last 24 h',V.filter(function(v){return new Date(v.at)>day}).length],['different viewers',vw.length],['runs watched',runs.length]])}
function drawBoards(){var box=$('boards');box.textContent='';var views={};D.views.forEach(function(v){var k=runKey(v.run);views[k]=(views[k]||0)+1});
  ['5829','9995','mk5n'].forEach(function(robot){var E=(D.boards.match||[]).filter(function(e){return e.robot===robot}).slice(0,10);if(!E.length)return;
    box.appendChild(el('h2','Practice match · '+(robot==='mk5n'?'MK5n':robot)));var w=el('div',null,'wrap'),t=document.createElement('table');
    t.innerHTML='<thead><tr><th class="num">#</th><th>Driver</th><th class="num">Score</th><th>Posted</th><th>Replay</th><th class="num">Views</th></tr></thead>';var tb=document.createElement('tbody');
    E.forEach(function(e,i){var rp;if(e.rep){rp=document.createElement('a');rp.href=PUB+'/?replay='+encodeURIComponent('match/'+e.rep).replace('%2F','/');rp.target='_blank';rp.rel='noopener';rp.textContent='Watch'}else rp=el('span','none','k bad');
      tb.appendChild(row([num(i+1),el('td',e.name),num(e.value),el('td',when(e.ts)),rp,num(views[runKey(e)]||0)]))});
    t.appendChild(tb);w.appendChild(t);box.appendChild(w)})}
function load(){$('st').textContent='loading…';
  var j=function(u){return fetch(u,{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error(u+' '+r.status);return r.json()})};
  Promise.all([j('/api/lb?logs=1&ap=2'),j('/api/lb?views=1&ap=2'),j('/api/lb?board=match&ap=2')]).then(function(r){D.logs=r[0].logs||[];D.views=r[1].views||[];D.boards.match=r[2].entries||[];
    var ks={};D.logs.forEach(function(e){ks[e.k]=1});var sel=$('kind'),cur=sel.value;sel.length=1;Object.keys(ks).sort().forEach(function(k){var o=el('option',k);o.value=k;sel.appendChild(o)});sel.value=cur;
    drawLog();drawViews();drawBoards();$('st').textContent='updated '+new Date().toLocaleTimeString()}).catch(function(e){$('st').textContent='could not load: '+e.message})}
document.querySelectorAll('nav button').forEach(function(b){b.onclick=function(){document.querySelectorAll('nav button').forEach(function(x){x.setAttribute('aria-selected',x===b)});['log','views','board'].forEach(function(t){$('t-'+t).hidden=t!==b.dataset.t})}});
$('q').oninput=drawLog;$('kind').onchange=drawLog;$('re').onclick=load;load();
</script></body></html>`;

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (!ownerHost(req)) return res.status(404).send('Not found');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'");
  return res.status(200).send(PAGE);
};
