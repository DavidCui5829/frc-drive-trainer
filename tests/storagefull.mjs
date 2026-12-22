// The browser's storage when it is full or closed (2026-12-22). A robot draft saved on a full disk never answered: the editor stood at "Building the
// robot model" until the page was reloaded. A match's replay was dropped without a word. And once the browser had closed the database (site data
// cleared in another tab) replays and drafts were "turned off here" until a reload.
//   node tests/storagefull.mjs <dist>
import { chromium } from 'playwright';
import { serveSite } from './support/static-site.mjs';
const SITE = await serveSite(process.argv[2] || 'dist'), VENDOR = new URL('./vendor/', import.meta.url).pathname, errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 1000, height: 600 } });
await ctx.route('**/*', r => { const u = r.request().url(); if (/\/api\//.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"rooms":[],"robots":[]}' });
  for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f, contentType: 'application/javascript' });
  if (/fonts\.(googleapis|gstatic)/.test(u)) return r.abort(); return r.continue(); });
await ctx.addInitScript(() => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, _v: 3, robot: 'mk5n', field: 'practice', askedName: true, quality: 'low', autoMode: 'drive' })); });
const page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message)); await page.goto(SITE.origin, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => typeof repSave === 'function' && typeof riPut === 'function' && typeof LD !== 'undefined' && LD.done, null, { timeout: 90000 });
const r = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(ok => setTimeout(ok, ms)), said = []; const t0 = toast; window.toast = (m, w, ms) => { said.push(m); return t0(m, w, ms); };
  /* a disk with room for `room` replays: a write past it ends as the browser ends it, with 'abort' alone and a QuotaExceededError on the transaction */
  let room = Infinity; const put = IDBObjectStore.prototype.put, full = t => { Object.defineProperty(t, 'error', { get: () => new DOMException('The disk is full', 'QuotaExceededError') }); t.abort(); };
  IDBObjectStore.prototype.put = function (v, k) { const s = this, t = s.transaction; if (room === Infinity) return put.call(s, v, k); const q = s.count(); q.onsuccess = () => { if (q.result >= room) try { full(t); } catch (e) { /* already ended */ } }; return put.call(s, v, k); };
  const rep = (i, keep) => ({ id: 'm' + i, at: 1000 + i, mode: 'single', cfg: {}, dur: 3, robots: [], score: { blue: i, red: 0 }, frames: [], ...(keep ? { keep: true } : {}) });
  for (let i = 0; i < 4; i++) await repSave(rep(i, i === 0)); for (let i = 4; i < 8; i++) await repSave(rep(i)); out.before = (await repList()).map(x => x.id).join(' ');
  room = 9; await repSave(rep(9)); out.madeRoom = (await repList()).map(x => x.id).join(' '); out.quiet = said.length;   // m0 is a leaderboard run
  room = 0; await repSave(rep(10)); out.none = (await repList()).map(x => x.id).join(' '); out.said = said.join(' | ');
  room = 0; out.draft = await Promise.race([riPut('glb', 'draft:x', new ArrayBuffer(8)).then(() => 'saved', e => 'refused: ' + e.message), wait(3000).then(() => 'never answered')]);
  room = Infinity; out.draft2 = await Promise.race([riPut('glb', 'draft:x', new ArrayBuffer(8)).then(() => 'saved', e => 'refused: ' + e.message), wait(3000).then(() => 'never answered')]);
  const d = await repDB(); d.close(); d.onclose?.(); const e = await riDB(); e.close(); e.onclose?.();   // closed by the browser
  await repSave(rep(11)); out.reopened = (await repList().catch(e2 => [{ id: 'error ' + e2.name }])).map(x => x.id).join(' '); out.draft3 = await riGet('glb', 'draft:x').then(x => x && x.byteLength, e2 => 'error ' + e2.name);
  for (let i = 20; i < 50; i++) await repSave(rep(i)); const L = await repList(); out.kept = L.length; out.oldest = L[L.length - 1].id; return out; });
console.log(JSON.stringify(r));
ok(r.before === 'm7 m6 m5 m4 m3 m2 m1 m0', 'eight replays saved: ' + r.before); ok(/^m9 m7 m6 m5 m4 m3 m2( m1)? m0$/.test(r.madeRoom), 'on a full disk the oldest replay did not make room: ' + r.madeRoom); ok(/^m9 m7 m6 m5( m4)? m0$/.test(r.none), 'on a disk that stays full more than the three oldest replays went: ' + r.none); ok(!r.quiet, 'a message although it was saved');
ok(/storage is full/.test(r.said), 'a replay was dropped without a word: "' + r.said + '"'); ok(/^refused: .*full/.test(r.draft), 'a draft saved on a full disk: ' + r.draft); ok(r.draft2 === 'saved', 'the next save: ' + r.draft2);
ok(/\bm11\b/.test(r.reopened), 'after the browser closed the replay database: ' + r.reopened); ok(r.draft3 === 8, 'after the browser closed the draft database: ' + r.draft3); ok(r.kept === 26 && r.oldest === 'm0', 'the newest 25 and the leaderboard run are kept: ' + r.kept + ', oldest ' + r.oldest);
for (const e of [...errs, ...ck]) console.log('FAIL', e); if (!errs.length && !ck.length) console.log('PASS: full and closed storage are handled and reported'); console.log('ERRORS', JSON.stringify([...errs, ...ck])); await b.close(); SITE.close?.(); process.exit(errs.length || ck.length ? 1 : 0);
