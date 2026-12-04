// The menu fonts ship as WOFF2 made by tools/woff2.mjs from the .ttf in assets/. Checks that each WOFF2 is the same font:
// Chrome loads both, and text drawn with each (every weight, the printable ASCII range, accented Latin, digits, and for
// Inter several variation weights) gives identical pixels. Also that each .woff2 is up to date with its .ttf.
//   node tests/fonts_woff2.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ttfToWoff2 } from '../tools/woff2.mjs';
const A = fileURLToPath(new URL('../assets/', import.meta.url));
const FONTS = [['poppins-regular', 'Poppins', '400'], ['poppins-medium', 'Poppins', '500'], ['poppins-semibold', 'Poppins', '600'], ['poppins-bold', 'Poppins', '700'], ['inter', 'Inter', '100 900']];
let fail = 0;
for (const [f] of FONTS) { const want = ttfToWoff2(fs.readFileSync(A + f + '.ttf')), have = fs.readFileSync(A + f + '.woff2'); if (!want.equals(have)) { console.log('FAIL', f + '.woff2 is not tools/woff2.mjs output of', f + '.ttf'); fail = 1; } }
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setContent('<!doctype html><body></body>');
const b64 = f => fs.readFileSync(A + f).toString('base64');
for (const [f, fam, wt] of FONTS) {
  const r = await page.evaluate(async ([ttf, woff2, wt, f]) => {
    const toBuf = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
    const a = new FontFace('T_' + f, toBuf(ttf), { weight: wt }), b = new FontFace('W_' + f, toBuf(woff2), { weight: wt });
    try { await a.load(); } catch (e) { return { err: 'ttf ' + e.message }; } try { await b.load(); } catch (e) { return { err: 'woff2 ' + e.message }; }
    document.fonts.add(a); document.fonts.add(b);
    const text = [' !"#$%&\'()*+,-./0123456789:;<=>?@', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`', 'abcdefghijklmnopqrstuvwxyz{|}~', 'ÀÉÎÕÜçñßøåæœ €£¥ ·—–…‘’“”•°±×÷'];
    const weights = wt.includes(' ') ? [100, 300, 400, 550, 700, 900] : [+wt];
    const draw = (fam, w) => { const c = document.createElement('canvas'); c.width = 1400; c.height = 260; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
      g.font = w + ' 40px "' + fam + '"'; text.forEach((t, i) => g.fillText(t, 8, 50 + i * 60)); return g.getImageData(0, 0, c.width, c.height).data; };
    let diff = 0, ink = 0;
    for (const w of weights) { const x = draw('T_' + f, w), y = draw('W_' + f, w); for (let i = 0; i < x.length; i += 4) { if (x[i] < 128) ink++; if (x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2]) diff++; } }
    return { diff, ink, weights: weights.length };
  }, [b64(f + '.ttf'), b64(f + '.woff2'), wt, f]);
  const ok = !r.err && r.diff === 0 && r.ink > 1000;
  console.log(ok ? 'ok' : 'FAIL', f, JSON.stringify(r), 'ttf', fs.statSync(A + f + '.ttf').size, 'woff2', fs.statSync(A + f + '.woff2').size);
  if (!ok) fail = 1;
}
await browser.close();
process.exit(fail);
