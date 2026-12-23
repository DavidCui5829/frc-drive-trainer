// A stand-in for PeerJS that links pages of one browser context (BroadcastChannel), for room tests without the internet: the site's own code hosts, joins, loses the link
// and gets back in as with the real one. Messages arrive in order after LATENCY ms; the fast lane loses none. Use: context.addInitScript(fakePeer, {name}), one origin
// for all pages (tests/pagelink.mjs serve()). Every page has its own localStorage and sessionStorage under its name, as on another computer.
// In the page: __net.cut() ends all its links, as a page that crashed does; __net.offline = true is a network that is gone: nothing gets in or out while both ends still call the
// link open, no new link can be made, and what was sent reliably meanwhile arrives when it is back (__net.offline = false), as on a real data channel. A link given up while
// offline is dead for good: the other end never hears of it (a changed Wi-Fi).
export function fakePeer({ name, latency = 15 }) {
  for (const f of ['getItem', 'setItem', 'removeItem']) { const real = Storage.prototype[f]; Storage.prototype[f] = function (k, ...a) { return real.call(this, name + ':' + k, ...a); }; }
  const bus = new BroadcastChannel('fakepeer'), peers = new Map(), conns = new Map(), rid = p => p + Math.random().toString(36).slice(2, 10), net = window.__net = { cut() { for (const c of [...conns.values()]) c._end(); } };
  let off = false; const outbox = [], inbox = [], reliable = m => m.k === 'data' || m.k === 'close' || m.k === 'robots';
  Object.defineProperty(net, 'offline', { get: () => off, set: v => { off = !!v; if (off) return; for (const m of outbox.splice(0)) bus.postMessage(m); for (const m of inbox.splice(0)) take(m); } });
  const post = m => { if (!off) bus.postMessage(m); else if (reliable(m)) outbox.push(m); }, later = (f, ms = 0) => setTimeout(f, ms);
  class Events { constructor() { this._on = {}; } on(e, f) { (this._on[e] ||= []).push(f); return this; } emit(e, ...a) { for (const f of [...(this._on[e] || [])]) f(...a); } }
  class Lane { constructor(conn, k) { this.readyState = 'open'; this.bufferedAmount = 0; this._c = conn; this._k = k; } send(d) { if (this._c.open) post({ to: this._c.peer, conn: this._c.connectionId, k: this._k, d }); } close() {} addEventListener() {} removeEventListener() {} }
  class Conn extends Events { constructor(own, peer, id) { super(); this._own = own; this.peer = peer; this.connectionId = id; this.open = false; this.dataChannel = { bufferedAmount: 0 }; this.lanes = {}; conns.set(id, this);
      this.peerConnection = { get connectionState() { return off ? 'disconnected' : 'connected'; }, get iceConnectionState() { return this.connectionState; }, createDataChannel: k => this.lanes[k] = new Lane(this, k), getStats: async () => new Map(), addEventListener() {}, removeEventListener() {} }; }
    send(d) { if (this.open) post({ to: this.peer, conn: this.connectionId, k: 'data', d }); }
    _up() { this.open = true; this.emit('open'); }
    _end() { if (this._over) return; this._over = true; conns.delete(this.connectionId); const was = this.open; this.open = false; if (off) for (const L of [outbox, inbox]) L.splice(0, L.length, ...L.filter(m => m.conn !== this.connectionId)); else post({ to: this.peer, conn: this.connectionId, k: 'close' }); if (was) this.emit('close'); }
    close() { this._end(); } }
  class Peer extends Events { constructor(id) { super(); if (typeof id !== 'string') id = undefined; this.id = id || rid('peer'); this.destroyed = this.disconnected = false; later(() => { if (this.destroyed) return; if (off) { this.emit('error', Object.assign(new Error('Lost connection to server.'), { type: 'network' })); return; } peers.set(this.id, this); this.emit('open', this.id); }, latency); }
    connect(to) { const c = new Conn(this, to, rid('dc')); post({ to, from: this.id, conn: c.connectionId, k: 'connect' }); later(() => { if (!c.open && !c._over && !this.destroyed) this.emit('error', Object.assign(new Error('Could not connect to peer ' + to), { type: 'peer-unavailable' })); }, 1500); return c; }
    reconnect() { this.disconnected = false; } destroy() { if (this.destroyed) return; this.destroyed = true; peers.delete(this.id); for (const c of [...conns.values()]) if (c._own === this) c._end(); } }
  const take = m => later(() => { if (off) { if (reliable(m)) inbox.push(m); return; }
      if (m.k === 'connect') { const p = peers.get(m.to); if (!p) return; const c = new Conn(p, m.from, m.conn); p.emit('connection', c); post({ to: m.from, conn: m.conn, k: 'accept' }); later(() => c._up()); return; }
      const c = conns.get(m.conn); if (!c || c._own.id !== m.to) return;
      if (m.k === 'accept') c._up(); else if (m.k === 'close') c._end(); else if (m.k === 'data') { if (c.open) c.emit('data', m.d); } else if (c.open) c.lanes[m.k]?.onmessage?.({ data: m.d }); }, latency);
  bus.onmessage = ({ data: m }) => { if (!off) take(m); else if (reliable(m)) inbox.push(m); };
  window.Peer = Peer;
}
