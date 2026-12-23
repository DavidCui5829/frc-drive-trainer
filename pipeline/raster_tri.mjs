// One triangle onto the collision grid's 2 cm cells (raster.mjs for 2026, build_game_field.mjs for every other game): fn(cell, z) for the heights the triangle has over that cell.
// A face seen edge-on (a wall, the side of a tube) covers no cell's middle, so it is walked along its footprint, and each step gives the lowest and the highest point it has right
// there. Until 2026-12-23 each step gave the height of its edge's upper end instead: the side of a slanted part was as tall as its top end all along, an invisible wall (up to 25 cm
// over the 2026 trenches' sloping sides, 29 cm over the braces of the 2023 grids).
export const GRID = { RES: 0.02, X0: -8.40, Y0: -4.20, NX: 840, NY: 420 };
export function rasterTri(a, b, c, fn) {
  const { RES, X0, Y0, NX, NY } = GRID, cell = (x, y) => { const i = Math.floor((x - X0) / RES), j = Math.floor((y - Y0) / RES); return i >= 0 && i < NX && j >= 0 && j < NY ? j * NX + i : -1; };
  const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  if (Math.abs(d) < 1e-12) {
    const E = [[a, b], [b, c], [c, a]], len = ([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]), L = Math.max(...E.map(len)), [p, q] = E.find(e => len(e) === L), n = Math.ceil(L / (RES * 0.5)) + 1;
    if (L < 1e-9) { const k = cell(a[0], a[1]); if (k >= 0) for (const v of [a, b, c]) fn(k, v[2]); return; }   /* a vertical line */
    const at = v => ((v[0] - p[0]) * (q[0] - p[0]) + (v[1] - p[1]) * (q[1] - p[1])) / (L * L);   /* how far along the footprint, 0..1 */
    for (let k = 0; k <= n; k++) { const s = k / n; let lo = Infinity, hi = -Infinity;
      for (const [u, v] of E) { const su = at(u), sv = at(v); if (s < Math.min(su, sv) - 1e-9 || s > Math.max(su, sv) + 1e-9) continue;
        for (const z of Math.abs(sv - su) < 1e-9 ? [u[2], v[2]] : [u[2] + (v[2] - u[2]) * Math.max(0, Math.min(1, (s - su) / (sv - su)))]) { lo = Math.min(lo, z); hi = Math.max(hi, z); } }
      const g = cell(p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s); if (g >= 0 && hi > -Infinity) { fn(g, lo); if (hi > lo) fn(g, hi); } }
    return;
  }
  const minx = Math.max(0, Math.floor((Math.min(a[0], b[0], c[0]) - X0) / RES)), maxx = Math.min(NX - 1, Math.floor((Math.max(a[0], b[0], c[0]) - X0) / RES));
  const miny = Math.max(0, Math.floor((Math.min(a[1], b[1], c[1]) - Y0) / RES)), maxy = Math.min(NY - 1, Math.floor((Math.max(a[1], b[1], c[1]) - Y0) / RES));
  for (let j = miny; j <= maxy; j++) for (let i = minx; i <= maxx; i++) {
    const x = X0 + (i + 0.5) * RES, y = Y0 + (j + 0.5) * RES, l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d, l3 = 1 - l1 - l2;
    if (l1 >= -0.02 && l2 >= -0.02 && l3 >= -0.02) fn(j * NX + i, l1 * a[2] + l2 * b[2] + l3 * c[2]);
  }
  for (const v of [a, b, c]) { const k = cell(v[0], v[1]); if (k >= 0) fn(k, v[2]); }   /* thin triangles may miss every cell's middle */
}
