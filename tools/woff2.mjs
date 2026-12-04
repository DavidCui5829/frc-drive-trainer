// TrueType -> WOFF2, lossless: every table is stored as it is (the "null transform", WOFF2 spec section 5.1, transform
// version 3 for glyf/loca, 0 for the rest) and the whole table stream is brotli-compressed (Node's zlib, font mode). The
// browser rebuilds the very same tables, so the glyphs, metrics, kerning and variation data are those of the .ttf; only
// the file is smaller. No subsetting. Used for the menu fonts (assets/poppins-*.ttf, assets/inter.ttf):
//   node tools/woff2.mjs assets/poppins-regular.ttf [more.ttf ...]     (writes the .woff2 next to each .ttf)
import fs from 'node:fs';
import zlib from 'node:zlib';

function base128(n) { const b = []; do { b.unshift(n & 0x7f); n >>>= 7; } while (n); for (let i = 0; i < b.length - 1; i++) b[i] |= 0x80; return b; }

export function ttfToWoff2(ttf) {
  const v = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength), flavor = v.getUint32(0), num = v.getUint16(4);
  if (flavor !== 0x00010000 && flavor !== 0x74727565) throw new Error('not a TrueType font');
  let tables = [];
  for (let i = 0; i < num; i++) { const o = 12 + i * 16; tables.push({ tag: String.fromCharCode(...ttf.subarray(o, o + 4)), off: v.getUint32(o + 8), len: v.getUint32(o + 12) }); }
  tables.sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
  const gi = tables.findIndex(t => t.tag === 'glyf'), li = tables.findIndex(t => t.tag === 'loca');
  if (gi >= 0 && li >= 0) { const [loca] = tables.splice(li, 1); tables.splice(tables.findIndex(t => t.tag === 'glyf') + 1, 0, loca); }   // loca right after glyf
  const dir = [];
  for (const t of tables) { const nullT = t.tag === 'glyf' || t.tag === 'loca' ? 3 : 0; dir.push((nullT << 6) | 63, ...Buffer.from(t.tag, 'latin1'), ...base128(t.len)); }
  const stream = Buffer.concat(tables.map(t => ttf.subarray(t.off, t.off + t.len)));
  const comp = zlib.brotliCompressSync(stream, { params: { [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_FONT, [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 24, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: stream.length } });
  const sfntSize = 12 + 16 * num + tables.reduce((a, t) => a + ((t.len + 3) & ~3), 0);
  const body = 48 + dir.length + comp.length, total = (body + 3) & ~3;
  const out = Buffer.alloc(total), w = new DataView(out.buffer);
  out.write('wOF2', 0, 'latin1'); w.setUint32(4, flavor); w.setUint32(8, total); w.setUint16(12, num); w.setUint16(14, 0);
  w.setUint32(16, sfntSize); w.setUint32(20, comp.length); w.setUint16(24, 1); w.setUint16(26, 0);   // version 1.0, no metadata / private data
  Buffer.from(dir).copy(out, 48); comp.copy(out, 48 + dir.length);
  return out;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  for (const f of process.argv.slice(2)) { const ttf = fs.readFileSync(f), o = f.replace(/\.ttf$/i, '.woff2'); const w = ttfToWoff2(ttf); fs.writeFileSync(o, w); console.log(f, ttf.length, '->', o, w.length); }
}
