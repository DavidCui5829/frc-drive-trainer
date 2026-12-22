// The real Worker handlers against SQLite and an in-memory KV (Node 22.13+). D1 batches are synchronous transactions,
// while individual requests yield between queries, reproducing overlapping score posts without timing-dependent HTTP.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const source = fs.readFileSync(new URL('../cf/worker.js', import.meta.url), 'utf8').replace("import ADMIN_PAGE from './admin.html';", "const ADMIN_PAGE = ''; ").replace("'./auth.mjs'",JSON.stringify(new URL('../cf/auth.mjs',import.meta.url).href));
const { default: worker } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const sqlite = new DatabaseSync(':memory:'), kv = new Map(), asked = [];
const DB = {
  prepare(sql) {
    let values = [];asked.push(sql);
    const statement = {
      bind(...args) { values = args; return statement; },
      async first() { return sqlite.prepare(sql).get(...values) || null; },
      async all() { return { results: sqlite.prepare(sql).all(...values) }; },
      async run() { return statement.execute(); },
      execute() {
        const s = sqlite.prepare(sql);
        if (s.columns().length) return { results: s.all(...values), meta: { changes: 0 } };
        return { results: [], meta: { changes: s.run(...values).changes } };
      },
    };
    return statement;
  },
  async batch(statements) {
    sqlite.exec('BEGIN');
    try { const results = statements.map(s => s.execute()); sqlite.exec('COMMIT'); return results; }
    catch (e) { sqlite.exec('ROLLBACK'); throw e; }
  },
};
const env = { DB, ADMIN_KEY: 'test-owner-key', ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
  REPLAYS: { get: async k => kv.get(k), put: async (k, v) => kv.set(k, v), delete: async k => kv.delete(k) } };
async function call(path, options = {}) {
  const response = await worker.fetch(new Request('https://test.local' + path, options), env);
  return { status: response.status, body: await response.json() };
}
const score = (name, value, board = 'match') => ({ board, robot: '5829', name, value, view: 'ds', rv: 3 });
const post = data => call('/api/lb', { method: 'POST', body: JSON.stringify(data) });
const board = async b => (await call('/api/lb?board=' + b + '&robot=5829')).body.entries;
await board('match');
try {
  for (const [name, b, values, best] of [
    ['High', 'match', [1000, 100], 1000], ['Low', 'gates', [3, 20], 3],
    ['Improve', 'match', [100, 1000], 1000], ['Faster', 'gates', [20, 3], 3],
  ]) {
    const replies = await Promise.all(values.map(v => post(score(name, v, b))));
    assert.ok(replies.every(r => r.status === 200));
    assert.equal((await board(b)).find(e => e.name === name).value, best, name + ': the better score must survive');
    if (values[0] === best) { assert.equal(replies[1].body.improved, false); assert.equal(replies[1].body.best, best); assert.equal(replies[1].body.repKey, undefined); }
  }
  const first = await post(score('Tie', 10));
  const tie = await post(score('tIe', 10));
  assert.equal(tie.body.improved, false);
  assert.equal((await board('match')).find(e => e.name === 'Tie').ts, first.body.ts, 'a tied score preserves the run and its recording key');

  function streamed(bytes) {
    let offset = 0, cancelled = false;
    const body = new ReadableStream({
      pull(controller) { if (offset >= bytes.length) return controller.close(); const end = Math.min(offset + 4096, bytes.length); controller.enqueue(bytes.subarray(offset, end)); offset = end; },
      cancel() { cancelled = true; },
    }, { highWaterMark: 0 });
    return { options: { body, duplex: 'half' }, get cancelled() { return cancelled; }, get read() { return offset; } };
  }
  const bytes = data => new TextEncoder().encode(JSON.stringify(data));
  const room = { code: 'ABCD', host: 'Host', key: 'k'.repeat(20), drivers: 1, robot: '5829' };
  for (const [path, data, headers] of [
    ['/api/lb', score('Oversized', 20), {}], ['/api/rooms', room, {}],
    ['/api/lb?import=1', { logs: [], views: [] }, { 'X-Admin-Key': env.ADMIN_KEY }],
  ]) {
    const payload = bytes({ ...data, padding: 'x'.repeat(32768) }), body = streamed(payload);
    const r = await call(path, { method: 'POST', ...body.options, headers });
    assert.equal(r.status, 413, path + ': chunked JSON must have the same limit as a declared body');
    assert.ok(body.cancelled && body.read < payload.length, path + ': stop reading at the limit');
  }
  assert.ok(!(await board('match')).some(e => e.name === 'Oversized'));
  assert.equal((await call('/api/rooms')).body.rooms.length, 0);
  assert.equal(sqlite.prepare("SELECT v FROM meta WHERE k = 'oldlogs'").get(), undefined);
  const boundary = { ...score('Boundary', 30), padding: '' };
  boundary.padding = 'x'.repeat(16384 - bytes(boundary).length);
  assert.equal(bytes(boundary).length, 16384);
  assert.equal((await call('/api/lb', { method: 'POST', ...streamed(bytes(boundary)).options })).status, 200);
  for (const text of ['null', '[]', '{bad json']) assert.equal((await call('/api/lb', { method: 'POST', body: text })).status, 400);

  const run = (await post(score('Replay', 2000))).body;
  const url = '/api/lb?' + new URLSearchParams({ board: 'match', robot: '5829', name: 'Replay', ts: run.ts, key: run.repKey });
  const replay = new Uint8Array(4e6); replay.set(new TextEncoder().encode('DTR1'));
  assert.equal((await call(url, { method: 'PUT', ...streamed(replay).options })).status, 200);
  const huge = new Uint8Array(4e6 + 20000); huge.set(replay);
  const body = streamed(huge);
  assert.equal((await call(url, { method: 'PUT', ...body.options })).status, 413);
  assert.ok(body.cancelled && body.read < huge.length, 'stop reading an oversized recording');
  assert.equal(kv.size, 1);
  assert.equal([...kv.values()][0].length, 4e6, 'the accepted recording stays intact');

  // boards with thousands of drivers: right order, and showing one reads the rows it shows through an index, not every
  // driver's row (the free plan counts the rows read)
  const add = sqlite.prepare('INSERT INTO scores (board, robot, name, lname, value, ts) VALUES (?, ?, ?, ?, ?, ?)');
  for (const b of ['match', 'gates', 'match2v0']) for (let i = 0; i < 3000; i++) add.run(b, b === 'match2v0' ? '5829+9995' : i % 2 ? '5829' : '9995', 'Many' + i, 'many' + i, 4 + (i * 7919 % 2500) / 10, 1e12 + i);
  asked.length = 0;
  for (const [b, order, who] of [['match', 'DESC', "AND robot = '5829'"], ['gates', 'ASC', "AND robot = '5829'"], ['match2v0', 'DESC', '']]) {
    const want = sqlite.prepare(`SELECT name, value FROM scores WHERE board = ? ${who} ORDER BY value ${order}, ts LIMIT 50`).all(b).map(r => [r.name, r.value]);
    assert.deepEqual((await board(b)).map(e => [e.name, e.value]), want, b + ': the best 50 in order');
  }
  assert.ok((await board('match')).find(e => e.name === 'Replay').rep, 'the recording of a top 10 run stays linked');
  const reads = asked.filter(q => /^SELECT/.test(q) && /FROM scores/.test(q));
  assert.equal(reads.length, 4);
  for (const q of reads) {
    const plan = sqlite.prepare('EXPLAIN QUERY PLAN ' + q).all(...q.match(/\?/g).map(() => 'x')).map(r => r.detail).join(' | ');
    assert.ok(/LIMIT 50$/.test(q) && /INDEX scores_/.test(plan) && !/TEMP B-TREE/.test(plan), q + ' -> ' + plan);
  }
  console.log('PASS Worker edges: atomic best scores, bounded streamed bodies, bounded leaderboard reads ERRORS []');
} finally { sqlite.close(); }
