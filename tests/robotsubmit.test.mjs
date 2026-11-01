// Run the editor's actual submission handlers with a simulated server and persistent browser stores. No WebGL needed.
// Covers a lost PUT before/after acceptance, reload/retry, local storage errors, expiry and failed withdrawal.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const editor = fs.readFileSync(new URL('../src/robot_editor.js', import.meta.url), 'utf8');
const handlers = editor.slice(editor.indexOf('/* ---------------- submit ---------------- */'), editor.indexOf('/* ---------------- community robots'));
const panel = editor.slice(editor.indexOf('function step4(){'), editor.indexOf('const fmtNum='));
const subText = editor.slice(editor.indexOf('function subText(sub){'), editor.indexOf('function step1(){'));
const clone = v => structuredClone(v), json = (d, status = 200) => new Response(JSON.stringify(d), { status });
function scenario() {
  const saved = new Map(), remote = new Map(), counts = { post: 0, put: 0 }, messages = [];
  let draft = { key: 'dtest123', info: { num: '5829', name: 'Test bot', tags: [] }, profile: { mass: 55 }, kind: 'dumper', size: 20, tris: 1 };
  let putFailure = '', storageFailure = false, deleteFailure = false;
  const index = {}, open = () => {
    const context = vm.createContext({
      E: { draft, busy: false }, S: { driverName: 'Tester' }, mScreen: 'rimport',
      $: () => null, clean: s => s, h: s => String(s), fmtTris: n => String(n), netLive: () => false,
      status: message => messages.push(message), render: () => {}, netApi: p => 'https://test.local/api/' + p,
      busy: on => { context.E.busy = on; },
      draftIndex: () => index, saveIndex: () => {},
      riPut: async (store, key, value) => { if (storageFailure) throw new Error('storage unavailable'); saved.set(key, clone(value)); },
      riGet: async () => new Uint8Array(20),
      fetch: async (url, options = {}) => {
        const q = new URL(url).searchParams;
        if (options.method === 'POST') {
          counts.post++;
          const r = { id: 'c' + counts.post.toString(16).padStart(8, '0'), upKey: 'test-upload-key', status: 'uploading' };
          remote.set(r.id, r); return json(r);
        }
        const r = remote.get(q.get('id') || q.get('status'));
        if (!r) return json({ error: 'no such robot' }, 404);
        if (q.get('key') !== r.upKey) return json({ error: 'wrong key' }, 403);
        if (options.method === 'PUT') {
          counts.put++;
          assert.equal(saved.get(draft.key)?.sub?.id, r.id, 'credentials must be durable before the upload');
          if (putFailure === 'before') { putFailure = ''; throw new TypeError('Failed to fetch'); }
          r.status = 'pending';
          if (putFailure === 'after') { putFailure = ''; throw new TypeError('Failed to fetch'); }
          return json({ ok: true, status: 'pending' });
        }
        if (options.method === 'DELETE') {
          if (deleteFailure) throw new TypeError('Failed to fetch');
          r.status = 'removed'; return json({ ok: true });
        }
        return json({ id: r.id, status: r.status, why: r.why || '' });
      },
    });
    vm.runInContext(handlers + panel + subText, context);
    return context;
  };
  let ctx = open();
  return {
    get draft() { return draft; }, saved, remote, counts, messages,
    submit: () => ctx.submit(), withdraw: () => ctx.withdraw(), refresh: () => ctx.refreshStatus(),
    reload() { draft = clone(saved.get(draft.key)); ctx = open(); },
    failPut(mode) { putFailure = mode; }, failStorage(on) { storageFailure = on; }, failDelete(on) { deleteFailure = on; },
    button() { return /<button[^>]*id="riSubmit"[^>]*>[^<]*/.exec(ctx.step4())[0]; },
  };
}

let s = scenario();
await s.submit();
assert.equal(s.draft.sub.status, 'pending');
assert.deepEqual(s.counts, { post: 1, put: 1 });
assert.match(s.button(), /disabled/);
await s.submit();
assert.equal(s.counts.post, 1, 'a pending robot is not submitted twice');

for (const lost of ['before', 'after']) {
  s = scenario(); s.failPut(lost); await s.submit();
  assert.equal(s.draft.sub.status, 'uploading');
  assert.equal(s.saved.get(s.draft.key).sub.upKey, 'test-upload-key');
  assert.match(s.button(), /Retry upload/); assert.doesNotMatch(s.button(), /disabled/);
  s.reload(); await s.submit();
  assert.equal(s.draft.sub.status, 'pending');
  assert.equal(s.counts.post, 1, 'retry after reload must reuse the submission');
  assert.equal(s.counts.put, lost === 'before' ? 2 : 1, 'an accepted upload must not be uploaded again');
}
s = scenario(); s.failPut('after'); await s.submit(); s.reload(); await s.refresh();
assert.equal(s.draft.sub.status, 'pending', 'opening the editor recovers a lost successful response');

s = scenario(); s.failStorage(true); await s.submit();
assert.equal(s.counts.put, 0, 'do not upload when the credentials cannot be saved');
s.failStorage(false); await s.submit();
assert.deepEqual(s.counts, { post: 1, put: 1 });

for (const state of ['removed', 'rejected']) {
  s = scenario(); s.failPut('before'); await s.submit();
  s.remote.get(s.draft.sub.id).status = state;
  s.reload(); await s.refresh(); assert.doesNotMatch(s.button(), /disabled/);
  await s.submit(); assert.equal(s.draft.sub.status, 'pending'); assert.equal(s.counts.post, 2);
}
s = scenario(); s.failPut('before'); await s.submit();
s.failDelete(true); await s.withdraw();
assert.ok(s.draft.sub, 'failed withdrawal must retain the credentials');
assert.ok(s.saved.get(s.draft.key).sub);
s.failDelete(false); await s.withdraw(); assert.equal(s.draft.sub, null);
console.log('PASS robot submissions: durable keys, reload/retry, expiry and withdrawal ERRORS []');
