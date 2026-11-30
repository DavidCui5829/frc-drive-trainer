// Submission UI + real IndexedDB persistence across reloads. The API is local and deliberately loses one PUT or its
// response. Rendering is disabled: this checks submission recovery, not the CAD/graphics covered by robotedit.mjs.
// CHROME_PATH may select an installed Chromium. Usage: node tests/robotsubmit.mjs dist
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url)), dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'dist'));
const robots = new Map(), counts = { post: 0, put: 0 }, errors = [];
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  const json = (data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
  try {
    if (url.pathname === '/api/robots') {
      let body = ''; for await (const part of req) body += part;
      if (req.method === 'POST') {
        const id = 'c' + (++counts.post).toString(16).padStart(8, '0'), robot = { id, upKey: 'test-key-' + id, status: 'uploading' };
        robots.set(id, robot); return json(robot);
      }
      const robot = robots.get(url.searchParams.get('id') || url.searchParams.get('status'));
      if (!robot) return json({ error: 'no such robot' }, 404);
      if (url.searchParams.get('key') !== robot.upKey) return json({ error: 'wrong key' }, 403);
      if (req.method === 'PUT') { counts.put++; robot.status = 'pending'; }
      return json({ ok: true, status: robot.status });
    }
    const file = path.resolve(dir, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(dir + path.sep)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
    res.end(await fs.readFile(file));
  } catch { if (!res.headersSent) res.writeHead(500); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  let lose = '';
  await context.route('**/*', async route => {
    const request = route.request(), url = request.url();
    if (url.startsWith(origin + '/api/robots') && request.method() === 'PUT' && lose) {
      const failure = lose; lose = ''; if (failure === 'after') await route.fetch();
      return route.abort('failed');
    }
    for (const file of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (url.endsWith('/' + file)) return route.fulfill({ path: path.join(HERE, 'vendor', file), contentType: 'application/javascript' });
    return url.startsWith(origin) || /^(data|blob):/.test(url) ? route.continue() : route.abort();
  });
  await context.addInitScript(() => {
    window.__noDraw = true;
    if (!localStorage.getItem('drivetrainer5829')) localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: '5829', _v: 3, askedName: true, quality: 'low', driverName: 'Tester' }));
  });
  const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message));
  const boot = async () => {
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__robotLoaded && FMAP.ready && window.RI_EDITOR, null, { timeout: 120000 });
    await page.evaluate(() => { LD.done = true; $('loader')?.remove(); });
  };
  await boot();
  for (const failure of ['before', 'after']) {
    const posts = counts.post, puts = counts.put, key = 'dsubmit' + failure;
    await page.evaluate(async key => {
      const profile = JSON.parse(JSON.stringify(ROBOTS['5829'], (k, v) => k.startsWith('_') ? undefined : v));   // as the editor's makeProfile: no page-only data (a built-in robot's part fields are 1.3 MB) profile.key = key; profile.model = 'draft:' + key;
      const draft = { key, profile, kind: 'dumper', info: { num: '5829', name: 'Recovery test', tags: [] }, tris: 1, size: 20, base: { key: '5829', mass: 58.97, moi: 6.905 } };
      await riPut('glb', 'draft:' + key, new Uint8Array(20)); await riPut('drafts', key, draft);
      const index = JSON.parse(localStorage.getItem(RI_KEYS.drafts) || '{}'); index[key] = draft; localStorage.setItem(RI_KEYS.drafts, JSON.stringify(index));
      nav('rimport'); RI_EDITOR.draft = draft; __ri.go(4);
    }, key);
    lose = failure;
    await page.locator('#riSubmit').click();
    await page.waitForFunction(() => !RI_EDITOR.busy && RI_EDITOR.draft.sub?.status === 'uploading');
    assert.equal(await page.locator('#riSubmit').isEnabled(), true);
    assert.equal(await page.locator('#riSubmit').textContent(), 'Retry upload');
    const id = await page.evaluate(async key => {
      const saved = await riGet('drafts', key), index = JSON.parse(localStorage.getItem(RI_KEYS.drafts));
      if (!saved.sub?.upKey || saved.sub.upKey !== index[key].sub.upKey) throw new Error('upload credentials were not saved');
      return saved.sub.id;
    }, key);
    await boot();
    await page.evaluate(async key => { nav('rimport'); RI_EDITOR.draft = await riGet('drafts', key); __ri.go(4); }, key);
    await page.locator('#riSubmit').click();
    await page.waitForFunction(() => !RI_EDITOR.busy && RI_EDITOR.draft.sub?.status === 'pending');
    assert.equal(await page.evaluate(() => RI_EDITOR.draft.sub.id), id);
    assert.equal(counts.post - posts, 1, 'reload/retry must not create another submission');
    assert.equal(counts.put - puts, 1, 'exactly one upload should reach the server');
    assert.equal(await page.locator('#riSubmit').isDisabled(), true);
  }
  assert.deepEqual(errors, []);
  console.log('PASS submission UI: lost requests/responses recover after reload ERRORS []');
} finally {
  if (browser) await browser.close();
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
}
