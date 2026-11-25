// The rollback history copy (src/net_snapshot.js) against the copy it replaced (2026-11-25, kept below verbatim): random
// graphs with every kind of value the copy handles (plain and null-prototype objects, sparse arrays, maps, sets, typed
// arrays, buffers, views, THREE-like values, class instances, functions, external references, shared objects, cycles,
// the skipped roof key, a __proto__ key), changed between rounds the way physics changes its objects (new values, keys
// added, deleted and re-added in another order, objects replaced), copied into long-lived arenas and without one. Both
// copies must give the same graph (prototypes, keys in order, values, sharing) and use their pools the same way.
//   node tests/netsnapshot.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const OLD = String.raw`(function(root){'use strict';
class Arena{
  constructor(){this.pools=new Map();this.seen=new Map();this.allocations=0;this.reuses=0;this.epoch=0;}
  begin(){this.epoch++;this.seen.clear();return this.seen;}
  end(){this.seen.clear();for(const [kind,rec]of this.pools)if(rec.epoch!==this.epoch)this.pools.delete(kind);}
  rec(kind){let r=this.pools.get(kind);if(!r)this.pools.set(kind,r={pool:[],keys:[],i:0,epoch:this.epoch});else if(r.epoch!==this.epoch){r.epoch=this.epoch;r.i=0;}return r;}
  take(kind){const r=this.rec(kind),i=r.i++;if(i<r.pool.length){this.reuses++;return r.pool[i];}return undefined;}
  store(kind,value){const r=this.pools.get(kind);r.pool[r.i-1]=value;this.allocations++;return value;}
}
const SKIP='_roofP';
function clone(v,seen=new Map(),arena=null){
  if(v===null||typeof v!=='object')return typeof v==='function'?undefined:v;
  const external=root.NetState?.referenceId?.(v);if(external!==undefined)return root.NetState.resolveReference(external);
  const was=seen.get(v);if(was!==undefined||seen.has(v))return was;
  let out;
  if(Array.isArray(v)){out=arena?.take('array');if(!out){out=[];arena?.store('array',out);}seen.set(v,out);const n=v.length;out.length=n;
    for(let i=0;i<n;i++){const x=v[i];out[i]=x!==null&&typeof x==='object'?clone(x,seen,arena):typeof x==='function'?undefined:x;}return out;}
  if(v instanceof Map){out=arena?.take('map');if(!out){out=new Map();arena?.store('map',out);}seen.set(v,out);out.clear();for(const [k,x]of v)out.set(clone(k,seen,arena),clone(x,seen,arena));return out;}
  if(v instanceof Set){out=arena?.take('set');if(!out){out=new Set();arena?.store('set',out);}seen.set(v,out);out.clear();for(const x of v)out.add(clone(x,seen,arena));return out;}
  if(v instanceof ArrayBuffer){const kind='buffer:'+v.byteLength;out=arena?.take(kind);if(!out){out=new ArrayBuffer(v.byteLength);arena?.store(kind,out);}seen.set(v,out);new Uint8Array(out).set(new Uint8Array(v));return out;}
  if(ArrayBuffer.isView(v)){
    if(v instanceof DataView){const kind='view:'+v.byteLength;out=arena?.take(kind);if(!out){out=new DataView(new ArrayBuffer(v.byteLength));arena?.store(kind,out);}seen.set(v,out);new Uint8Array(out.buffer,out.byteOffset,out.byteLength).set(new Uint8Array(v.buffer,v.byteOffset,v.byteLength));return out;}
    const C=v.constructor,kind='typed:'+C.name+':'+v.length;out=arena?.take(kind);if(!out){out=new C(v.length);arena?.store(kind,out);}seen.set(v,out);out.set(v);return out;}
  if(v.isQuaternion||v.isVector3||v.isMatrix4){const kind=v.isQuaternion?'quaternion':v.isVector3?'vector3':'matrix4';out=arena?.take(kind);if(!out){out=v.clone();arena?.store(kind,out);}seen.set(v,out);out.copy(v);return out;}
  const proto=Object.getPrototypeOf(v);if(proto!==null&&proto!==Object.prototype)return v;
  const kind=proto===null?'nullObject':'object';let keys=null;
  if(arena){const r=arena.rec(kind),i=r.i++;const prev=r.pool[i],pk=r.keys[i];
    if(prev!==undefined){let j=0,same=true;for(const k in v){if(k===SKIP)continue;if(k!==pk[j++]){same=false;break;}}
      if(same&&j===pk.length){out=prev;keys=pk;arena.reuses++;}}
    if(!out){keys=Object.keys(v);if(keys.includes(SKIP))keys=keys.filter(k=>k!==SKIP);out=Object.create(proto);r.pool[i]=out;r.keys[i]=keys;arena.allocations++;}}
  else{keys=Object.keys(v);if(keys.includes(SKIP))keys=keys.filter(k=>k!==SKIP);out=Object.create(proto);}
  seen.set(v,out);
  for(let i=0;i<keys.length;i++){const k=keys[i],x=v[k],value=x!==null&&typeof x==='object'?clone(x,seen,arena):typeof x==='function'?undefined:x;
    if(k==='__proto__')Object.defineProperty(out,k,{value,writable:true,enumerable:true,configurable:true});else out[k]=value;}
  return out;
}
root.NetSnapshot=Object.freeze({Arena,clone});
})(globalThis);`;
// THREE-like values (clone / copy as three.js has them), a class instance (kept by reference) and external references:
// an old object of a rebuilt asset resolves to the current one, as NetState's registry does.
class Q { constructor() { this.isQuaternion = true; this._x = 0; this._y = 0; this._z = 0; this._w = 1; } clone() { const q = new Q(); q.copy(this); return q; } copy(v) { this._x = v._x; this._y = v._y; this._z = v._z; this._w = v._w; return this; } }
class V3 { constructor() { this.isVector3 = true; this.x = 0; this.y = 0; this.z = 0; } clone() { return new V3().copy(this); } copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; } }
class M4 { constructor() { this.isMatrix4 = true; this.elements = new Array(16).fill(0); } clone() { return new M4().copy(this); } copy(v) { this.elements = v.elements.slice(); return this; } }
class Mesh { constructor(n) { this.n = n; } }
const assets = Array.from({ length: 4 }, (_, i) => ({ asset: i, rows: [i, i + 1] })), rebuilt = assets.map(a => ({ ...a, rebuilt: true }));
const ids = new Map([...assets.map((a, i) => [a, 'a' + i]), ...rebuilt.map((a, i) => [a, 'a' + i])]);
const NetState = { referenceId: v => ids.get(v), resolveReference: id => rebuilt[+id.slice(1)] };
const load = source => { const ctx = vm.createContext({ NetState, Map, Set, WeakMap, Array, Object, ArrayBuffer, DataView, Uint8Array, Float64Array, Int32Array, JSON }); vm.runInContext(source, ctx); return ctx.NetSnapshot; };
const NEW = fs.readFileSync(new URL('../src/net_snapshot.js', import.meta.url), 'utf8').replace("})(typeof globalThis==='object'?globalThis:this);", '})(globalThis);');
const A = load(OLD), B = load(NEW);
// Both copies run in their own context, so compare prototypes by kind, not identity.
const kindOf = v => { const p = Object.getPrototypeOf(v); return p === null ? 'null' : p.constructor?.name || '?'; };
function same(a, b, ab = new Map(), ba = new Map(), at = '$') {
  if (a === b) return null;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return Object.is(a, b) ? null : at + ': ' + String(a) + ' vs ' + String(b);
  if (ab.has(a) || ba.has(b)) return ab.get(a) === b && ba.get(b) === a ? null : at + ': shared differently';
  ab.set(a, b); ba.set(b, a);
  if (kindOf(a) !== kindOf(b)) return at + ': ' + kindOf(a) + ' vs ' + kindOf(b);
  const bytes = x => new Uint8Array(x.buffer || x, x.byteOffset || 0, x.byteLength);
  if (kindOf(a) === 'Map' || kindOf(a) === 'Set') { const p = [...a], q = [...b]; if (p.length !== q.length) return at + ': size'; for (let i = 0; i < p.length; i++) { const r = same(p[i], q[i], ab, ba, at + '[' + i + ']'); if (r) return r; } return null; }
  if (a.byteLength !== undefined && typeof a.byteLength === 'number' && kindOf(a) !== 'Object') { const p = bytes(a), q = bytes(b); return p.length === q.length && p.every((x, i) => x === q[i]) ? null : at + ': bytes'; }
  const p = Reflect.ownKeys(a), q = Reflect.ownKeys(b);
  if (p.length !== q.length || p.some((k, i) => k !== q[i])) return at + ': keys ' + p.map(String) + ' vs ' + q.map(String);
  for (const k of p) { const r = same(a[k], b[k], ab, ba, at + '.' + String(k)); if (r) return r; }
  return null; }
let seed = 0x5829;
const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296, pick = a => a[Math.floor(rnd() * a.length)];
const KEYS = ['x', 'y', 'z', 'vx', 'st', 'own', 'q', 'list', '_roofP', '0', '7', 'isVector3', 'mods', 'held', 'from', 'w', 'deep', 'm'];
function value(pool, depth) {
  const r = rnd();
  if (r < .28 || depth > 4) return pick([0, -0, 1.5, NaN, Infinity, -Infinity, 'floor', 'air', true, false, null, undefined, () => 1, 12345678901234567890n]);
  if (r < .45 && pool.length) return pick(pool);                      // shared (and, for a parent in the pool, a cycle)
  if (r < .5) return pick(rnd() < .5 ? assets : rebuilt);              // external reference, old or current
  const v = node(pool, depth + 1); pool.push(v); return v; }
// an isVector3 key is mostly false (a plain object then copies as one); now and then true, which neither copy can copy
const valueFor = (k, pool, depth) => k === 'isVector3' ? (rnd() < .02 ? true : pick([false, 0, null, undefined, '', NaN])) : value(pool, depth);
function node(pool, depth) {
  const r = rnd();
  if (r < .32) { const o = rnd() < .9 ? {} : Object.create(null); pool.push(o); for (let n = Math.floor(rnd() * 6); n--;) { const k = pick(KEYS); o[k] = valueFor(k, pool, depth); }
    if (rnd() < .03) Object.defineProperty(o, '__proto__', { value: value(pool, depth), writable: true, enumerable: true, configurable: true }); return o; }
  if (r < .55) { const a = []; pool.push(a); for (let n = Math.floor(rnd() * 6); n--;) a.push(value(pool, depth)); if (rnd() < .1) a[a.length + 2] = 1; return a; }
  if (r < .6) { const m = new Map(); pool.push(m); for (let n = Math.floor(rnd() * 3); n--;) m.set(rnd() < .5 ? pick(KEYS) : value(pool, depth), value(pool, depth)); return m; }
  if (r < .63) { const s = new Set(); pool.push(s); for (let n = Math.floor(rnd() * 3); n--;) s.add(value(pool, depth)); return s; }
  if (r < .68) return pick([() => Float64Array.from({ length: 1 + Math.floor(rnd() * 5) }, rnd), () => Int32Array.from({ length: 3 }, () => rnd() * 1e6 | 0), () => new ArrayBuffer(8), () => new DataView(new ArrayBuffer(4))])();
  if (r < .8) { const t = new (pick([Q, Q, V3, M4]))(); if (t._x !== undefined) t._x = rnd(); if (t.x !== undefined) t.x = rnd(); return t; }
  if (r < .84) return new Mesh(rnd());
  return { st: pick(['floor', 'air']), x: rnd(), y: rnd(), z: rnd(), vx: 0, q: new Q() }; }
// change a graph the way the physics changes its objects between frames
function change(pool) {
  for (let n = 0; n < pool.length / 3; n++) { const o = pick(pool), k = pick(KEYS), r = rnd();
    if (Array.isArray(o)) { if (r < .5) o[Math.floor(rnd() * (o.length + 1))] = value(pool, 3); else if (o.length) o.pop(); continue; }
    if (o instanceof Map || o instanceof Set || Object.getPrototypeOf(o) !== Object.prototype && Object.getPrototypeOf(o) !== null) continue;
    if (r < .55) o[k] = valueFor(k, pool, 3);                          // a new value, or a new key at the end
    else if (r < .8) delete o[k];
    else if (k in o) { const x = o[k]; delete o[k]; o[k] = x; } }      // the same keys in another order
}
const rounds = [], run = f => { try { return { value: f() }; } catch (e) { return { error: e.constructor.name + ': ' + e.message }; } };
let failed = 0;
for (let g = 0; g < 40; g++) {
  const pool = [], root = node(pool, 0), arenas = [new A.Arena(), new B.Arena()];
  if (Array.isArray(root) || typeof root === 'object' && root) pool.push(root);
  for (let round = 0; round < 12; round++) {
    // a plain object given a true isVector3 key cannot be copied (no clone method): both copies must fail the same way
    const a = run(() => A.clone(root, arenas[0].begin(), arenas[0])), b = run(() => B.clone(root, arenas[1].begin(), arenas[1])); arenas[0].end(); arenas[1].end();
    assert.equal(b.error, a.error, `graph ${g} round ${round}: one copy failed`); if (a.error) failed++;
    const d = same(a.value, b.value); assert.equal(d, null, `graph ${g} round ${round}: arena copies differ at ${d}`);
    assert.deepEqual([arenas[1].allocations, arenas[1].reuses], [arenas[0].allocations, arenas[0].reuses], `graph ${g} round ${round}: pools used differently`);
    const c = run(() => A.clone(root)), e = run(() => B.clone(root)); assert.equal(e.error, c.error);
    const f = same(c.value, e.value); assert.equal(f, null, `graph ${g} round ${round}: copies without an arena differ at ${f}`);
    rounds.push(arenas[1].reuses); change(pool); } }
// A restore binds saved roots to live ones before copying (simLoad): those entries come from the caller's map.
{ const live = { x: 1 }, saved = { x: 2 }, list = [saved, { r: saved }], a = A.clone(list, new Map([[saved, live]])), b = B.clone(list, new Map([[saved, live]]));
  assert.equal(same(a, b), null); assert.equal(b[0], live); assert.equal(b[1].r, live); }
// A plain object marked as a THREE value still goes the THREE way.
{ class Odd { copy(v) { this.x = v.x; } } const odd = { isVector3: true, x: 1, clone: () => new Odd() }, ra = new A.Arena(), rb = new B.Arena();
  const a = A.clone({ w: odd }, ra.begin(), ra), b = B.clone({ w: odd }, rb.begin(), rb); assert.equal(same(a, b), null); assert.ok(b.w instanceof Odd); assert.equal(b.w.x, 1); }
console.log('PASS the history copy gives the same graphs as the copy it replaced (40 random graphs x 12 changing rounds, in arenas and without; ' + rounds.reduce((s, x) => s + x, 0) + ' pooled reuses, ' + failed + ' rounds failing alike)');
