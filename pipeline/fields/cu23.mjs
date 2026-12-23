// 2023 CHARGED UP: what each part of FIRST's official field CAD is (cad/field/cu23/SOURCE.md, docs/GAME_MODES.md).
// Used by build_game_field.mjs: node pipeline/build_game_field.mjs pipeline/fields/cu23.mjs <raw.glb> <out dir>
//
// The STEP (FE-2023) is in metres with Y up: x along the field (blue alliance wall at +x), z across it (the scoring
// table at -z, the field wall on that side at z = -4.014, the far one at z = +4.008: the 2023 field is 8.022 m wide).
// The sim's CAD frame: x toward the blue wall, y = 4.035 - field y, z up, with the field's y = 0 on the scoring-table
// wall (where src/games/cu23.js measures from): field y = z + 4.014.

/* the charge stations (GE-23300): centre in field metres, half depth (x), platform half depth, platform height. The
   platform tilts on its centre pivot; each ramp turns about its floor edge (src/games/cu23.js, cuSyncCS) */
export const CS = { cx: 3.8855, cy: 2.7495, hd: 0.9665, pd: 0.6095, foot: 0.9425, top: 0.232 };   /* foot: where a ramp meets the floor */
const L = 16.54, W2 = 4.035;
const cadX = fx => 8.27 - fx, cadY = fy => W2 - fy;

export default {
  id: 'cu23',
  toCad: ([x, y, z]) => [x, 0.021 - z, y],
  error: 0.01,   /* metres a simplified part may move: the 2026 field's budget (about 100k triangles) */
  part(name, box) {
    const el = name.split(' / ')[0], part = name.split(' / ').slice(1).join(' / ');
    if (el === 'Scoring Table' || el === 'FE-2023-01') return {};   /* off the field; the carpet is the sim's own */
    if (/tape/i.test(el)) return { visual: true, tape: true, minSize: 0 };   /* tape: drawn, nothing to hit */
    if (el === 'GE-23700' || el === 'GE-23701') return { piece: el === 'GE-23700' ? 'cone' : 'cube' };   /* staged pieces: the game makes them */
    if (/^gamePieceStagingLayout/.test(el)) return { visual: true, error: 0.015 };   /* the human players' pieces behind the wall */
    const tag = /Tag(\d+)-Vinyl/.exec(part);
    if (tag) return { visual: true, tag: +tag[1], minSize: 0 };
    if (/^GE-23300_(Blue|Red)Start/.test(el)) {   /* charge station: the game's terrain (cuH), so not in the map */
      const al = /Blue/.test(el) ? 'blue' : 'red', dx = (8.27 - box.c[0]) - (al === 'blue' ? CS.cx : L - CS.cx);   /* field x from its centre */
      const ramp = Math.abs(dx) > CS.pd - 0.005 && box.hi[2] > 0.08, plat = !ramp && box.lo[2] >= 0.13;
      return { visual: true, error: 0.006, minSize: 0.035, group: ramp ? 'cs_' + al + '_ramp' + (dx < 0 ? 0 : 1) : plat ? 'cs_' + al + '_plat' : null };
    }
    if (el === 'GE-23500' || el === 'FE-00300_with hook') return { visual: true, minSize: 0.035 };   /* cable protector: the game's terrain too */
    /* polycarbonate: upright sheets 5-10 mm thick (the guardrail, the alliance walls' windows, the substations'); the
       3-4 mm ones are sheet metal (the alliance walls' lower panels) and flat ones are shelves */
    const t = Math.min(...box.ext), clear = t >= 0.005 && t < 0.010 && box.ext.indexOf(t) !== 2 && box.ext.filter(e => e > 0.25).length === 2 && /^(FE-2023-0[234]|GE-231|GE-232)/.test(el);
    if (box.hi[2] < 0.012) return { visual: true, collide: 'bump', minSize: 0.035 };   /* plates robots drive over (the barrier's base) */
    return { visual: !/Screw/.test(part), collide: 'solid', clear, error: /^GE-2300[12]$/.test(part) ? 0.006 : undefined, minSize: 0.035 };   /* perimeter, alliance walls, grids, substations, barrier; the grids' 200 screws, mostly inside other parts, cost 20,000 triangles and are not drawn; at 1 cm the grids' floor channels lost the holes their pipes run through */
  },
  /* the tags' stickers are white round the picture the page puts on them; the CAD file has them dark grey */
  colour: (name, rgb) => /Tag\d+-Vinyl/.test(name) ? [0.8, 0.8, 0.8, 1] : rgb,
  // the moving groups' origins (CAD frame): the platform's pivot at its top centre; each ramp's floor edge
  pivot(g) {
    const al = /blue/.test(g) ? 'blue' : 'red', cx = al === 'blue' ? CS.cx : L - CS.cx, k = /ramp(\d)/.exec(g);
    if (!k) return [cadX(cx), cadY(CS.cy), CS.top];
    return [cadX(cx + (k[1] === '0' ? -CS.foot : CS.foot)), cadY(CS.cy), 0];
  },
};
