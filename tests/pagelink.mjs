// Two pages of one browser as the two ends of an emulated room link (netstable, netbumperwire). Packets go from page to page
// inside the browser (BroadcastChannel). They used to go through Playwright, one call per packet: at 60 snapshots a second
// that fell seconds behind, so snapshots came in clumps the tests' own loss and jitter never asked for, and remote robots and
// fuel jumped in the test only (2026-12-21). The pages need one origin and one context: file:// pages share no channel.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
export async function serve(dir) {
  const server = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); return { origin: 'http://127.0.0.1:' + server.address().port, close: () => server.close() };
}
// gives the page sendPacket({fast, body}) and closePeer(), and hands what the other page sends to its __conn
export const linkPage = (page, side) => page.evaluate(side => {
  const bus = window.__bus = new BroadcastChannel('pagelink'); window.sendPacket = packet => bus.postMessage({ to: 1 - side, packet }); window.closePeer = () => bus.postMessage({ to: 1 - side, close: true });
  bus.onmessage = ({ data: m }) => { if (m.to !== side || !window.__conn) return; if (m.close) { __conn.open = false; if (side) { if (ONL.host === __conn) netHostLost(); } else netHostDrop(__conn); return; }
    if (!__conn.open) return; const packet = m.packet; if (packet.fast) __conn.fast.onmessage({ data: packet.body }); else { const d = JSON.parse(packet.body, (k, v) => v && typeof v === 'object' && v.$ab ? Uint8Array.from(v.$ab).buffer : v); side ? netClientData(d) : netHostData(__conn, d); } };
}, side);
