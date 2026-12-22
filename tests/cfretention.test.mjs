// What the Worker keeps, on a local Worker with a fresh local D1 (2026-12-22): activity-log entries and replay views older than 90
// days and wrong-key counts older than an hour go on the first request after a day, whoever makes it (it took the owner opening
// the log, and the views and wrong keys were never deleted); newer ones stay; a wrong owner key is counted without the address.
//   node tests/cfretention.test.mjs
import { spawn, execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url))), CF = path.join(ROOT, 'cf'), WR = path.join(CF, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
if (!fs.existsSync(path.join(ROOT, 'dist', 'cf', 'index.html'))) execSync('python3 build.py', { cwd: ROOT, stdio: 'ignore' });
const state = fs.mkdtempSync(path.join(os.tmpdir(), 'cfkeep-')), PORT = 8900 + Math.floor(Math.random() * 90), U = `http://127.0.0.1:${PORT}`, env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' };
const sql = q => JSON.parse(execFileSync(process.execPath, [WR, 'd1', 'execute', 'DB', '--local', '--persist-to', state, '--json', '--command', q], { cwd: CF, env, stdio: ['ignore', 'pipe', 'ignore'] }).toString()).at(-1).results;
const now = Date.now(), day = 864e5, bad = [], ok = (c, m) => { if (!c) bad.push(m); };
sql(`CREATE TABLE views (at INTEGER NOT NULL, board TEXT, robot TEXT, name TEXT, ts INTEGER, viewer TEXT); CREATE TABLE logs (at INTEGER NOT NULL, ev TEXT NOT NULL); CREATE TABLE fails (ip TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL);
  INSERT INTO views VALUES (${now - 91 * day}, 'match', '5829', 'Old', 1, 'Koal'), (${now - 89 * day}, 'match', '5829', 'New', 1, 'Koal'); INSERT INTO logs VALUES (${now - 91 * day}, '{"k":"old"}'), (${now - 89 * day}, '{"k":"new"}');
  INSERT INTO fails VALUES ('203.0.113.7', 3, ${now - 2 * 36e5}), ('recent', 1, ${now - 60e3})`);
const dev = spawn(process.execPath, [WR, 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', state, '--var', 'ADMIN_KEY:owner-test-key-1'], { cwd: CF, env, stdio: ['ignore', 'pipe', 'pipe'] }); let log = ''; dev.stdout.on('data', d => log += d); dev.stderr.on('data', d => log += d);
const kill = () => { if (process.platform !== 'win32') return dev.kill('SIGTERM'); try { execSync(`taskkill /pid ${dev.pid} /T /F`, { stdio: 'ignore' }); } catch (e) {} };
try {
  for (let i = 0; i < 120 && !/Ready on/.test(log); i++) await new Promise(r => setTimeout(r, 500));
  ok((await fetch(U + '/api/rooms')).status === 200, 'the rooms list answers'); await new Promise(r => setTimeout(r, 800));
  for (let i = 0; i < 2; i++) ok((await fetch(U + '/api/lb?logs=1', { headers: { 'X-Admin-Key': 'wrong-key-' + i } })).status === 404, 'a wrong key is refused');
  const seen = (await (await fetch(U + '/api/lb?logs=1', { headers: { 'X-Admin-Key': 'owner-test-key-1' } })).json()).logs.map(l => l.k);
  const v = sql('SELECT name FROM views').map(r => r.name), l = sql('SELECT ev FROM logs').map(r => JSON.parse(r.ev).k), f = sql('SELECT ip, n FROM fails ORDER BY n'), sw = sql("SELECT v FROM meta WHERE k = 'swept'");
  ok(v.join() === 'New', 'views: only those of the last 90 days: ' + v); ok(l.join() === 'new' && seen.join() === 'new', 'log: only the last 90 days: ' + l + ' / ' + seen);
  ok(!f.some(r => r.ip === '203.0.113.7') && f.some(r => r.ip === 'recent'), 'wrong keys: an hour: ' + JSON.stringify(f)); ok(f.filter(r => /^[0-9a-f]{32}$/.test(r.ip) && r.n === 2).length === 2 && !f.some(r => /\d+\.\d+\.\d+\.\d+|::|local/.test(r.ip)), 'counted without the address: ' + JSON.stringify(f));
  ok(sw.length === 1 && Math.abs(Number(sw[0].v) - Date.now()) < 60e3, 'the day is noted: ' + JSON.stringify(sw));
} catch (e) { bad.push(e.message); if (!/Ready on/.test(log)) console.log(log.slice(-1200)); }
kill(); console.log(bad.length ? 'FAIL ' + bad.join('; ') : 'PASS the Worker keeps 90 days of log and views, an hour of wrong keys, and no addresses'); try { fs.rmSync(state, { recursive: true, force: true }); } catch (e) {} process.exit(bad.length ? 1 : 0);
