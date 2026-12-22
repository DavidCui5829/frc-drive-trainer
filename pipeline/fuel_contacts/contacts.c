/* Floor fuel contacts, the same work as fuelGrid + the pair passes of stepFuel in src/sim_src.html, on flat arrays.
   The JavaScript stays the reference and the fallback: every operation here is in the same order on the same doubles, so the
   two give the same bits (tests/fuelwasm.mjs). Rollback rooms and replays depend on that. Never build with -ffast-math or
   fused multiply-add, and change both together. Build: bash pipeline/fuel_contacts/build.sh */
#include <stdint.h>
#ifdef __wasm_simd128__
#include <wasm_simd128.h>
#endif
#define CAP 1024
#define CELLS 8192
#define API __attribute__((visibility("default")))
extern double js_hypot(double, double);
/* shared with the page: the grid (views the JavaScript reads and rollback saves) and the fuel by its index in GL */
API int32_t g_start[CELLS], g_cur[CELLS], g_end[CELLS], g_bits[CELLS / 32], g_ord[CAP], g_key[CAP], g_active[CAP], g_awake[CAP], g_dirty[CAP];
API double f_x[CAP], f_y[CAP], f_z[CAP], f_vx[CAP], f_vy[CAP], f_vz[CAP], f_sl[CAP];
API int32_t g_nactive, g_nawake, g_ndirty;
/* the same fuel in grid order, so the balls of a cell and of its neighbours lie next to each other */
static double X[CAP + 2], Y[CAP + 2], Z[CAP], VX[CAP], VY[CAP], VZ[CAP], SL[CAP];
static uint8_t wake[CAP], hit[CAP];
static int32_t off9[9], GW, GH, NB, woke;
static double CELL, R, STACK, SLEEP, DEEP, R2, WAKE2;
API void init(double cell, double gw, double gh, double r, double stack, double sleep, double deep, double r2, double wake2, double bits) {
  CELL = cell; GW = gw; GH = gh; R = r; STACK = stack; SLEEP = sleep; DEEP = deep; R2 = r2; WAKE2 = wake2; NB = bits;
  const int32_t h = GH, o[9] = { 0, -h - 1, -h, -h + 1, -1, 1, h - 1, h, h + 1 }; for (int i = 0; i < 9; i++) off9[i] = o[i];
}
static inline int32_t clampi(int32_t v, int32_t lo, int32_t hi) { v = v > lo ? v : lo; return v < hi ? v : hi; }
/* returns 1 when the order was rebuilt */
API int32_t grid(int32_t n, int32_t reuse) {
  int changed = !reuse;
  for (int i = 0; i < n; i++) {
    const int32_t gx = clampi((int32_t)(f_x[i] / CELL) + 1, 1, GW - 2), gy = clampi((int32_t)(f_y[i] / CELL) + 1, 1, GH - 2), k = gx * GH + gy;
    changed |= k != g_key[i]; g_key[i] = k;
  }
  if (!changed) return 0;
  for (int i = 0; i < g_nactive; i++) { g_cur[g_active[i]] = 0; g_end[g_active[i]] = 0; }
  g_nactive = 0; for (int i = 0; i < NB; i++) g_bits[i] = 0;
  for (int i = 0; i < n; i++) { const int32_t k = g_key[i]; g_cur[k]++; g_bits[k >> 5] |= (int32_t)(1u << (k & 31)); }
  int32_t offset = 0;
  for (int w = 0; w < NB; w++) for (uint32_t b = (uint32_t)g_bits[w]; b; b &= b - 1) {
    const int32_t k = (w << 5) + __builtin_ctz(b); g_active[g_nactive++] = k; g_start[k] = offset; offset += g_cur[k]; g_end[k] = offset; g_cur[k] = g_start[k];
  }
  for (int i = 0; i < n; i++) g_ord[g_cur[g_key[i]]++] = i;
  return 1;
}
static inline double or0(double v) { return v == v ? v : 0; }   /* o.vz||0: undefined is NaN here */
static int on_fuel(int u, int l, int pass) {
  const double dx = X[u] - X[l], dy = Y[u] - Y[l], dz = Z[u] - Z[l], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= R2 || d2 < 1e-10) return 0;
  const double d = __builtin_sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, pen = 2 * R - d;
  X[u] += nx * pen; Y[u] += ny * pen; Z[u] += nz * pen; if (pen > 0.004) SL[u] = 0;
  if (pass == 0) { const double vn = VX[u] * nx + VY[u] * ny + or0(VZ[u]) * nz;
    if (vn < 0) { const double k = vn < -0.6 ? 1.3 : 1; VX[u] -= k * vn * nx; VY[u] -= k * vn * ny; VZ[u] = or0(VZ[u]) - k * vn * nz; } }
  hit[u] = 1; return 1;
}
static int pair(int a, int c, int pass) {
  const double dx = X[a] - X[c], dy = Y[a] - Y[c], d2 = dx * dx + dy * dy; if (d2 >= R2 && d2 >= WAKE2) return 0;
  const double dz = Z[a] - Z[c];
  if (dz > STACK || dz < -STACK) { const int U = dz > 0 ? a : c, L = dz > 0 ? c : a, moved = d2 < R2 && on_fuel(U, L, pass);
    if (SL[U] > SLEEP && SL[L] <= SLEEP && VX[L] * VX[L] + VY[L] * VY[L] > 0.0016 && d2 < WAKE2) { SL[U] = 0; hit[U] = 1; woke = 1; }
    return moved; }
  const int same = d2 <= 1e-10; if (d2 >= R2 || (!same && SL[a] > DEEP && SL[c] > DEEP)) return 0;
  double d = __builtin_sqrt(d2), nx, ny;
  if (!same) { nx = dx / d; ny = dy / d; } else { const double rx = VX[a] - VX[c], ry = VY[a] - VY[c], rv = js_hypot(rx, ry); d = 0; if (rv > 1e-6) { nx = rx / rv; ny = ry / rv; } else { nx = 1; ny = 0; } }
  const double pen = 2 * R - d; if (pen > 0.004) { SL[a] = 0; SL[c] = 0; }
  X[a] += nx * pen / 2; Y[a] += ny * pen / 2; X[c] -= nx * pen / 2; Y[c] -= ny * pen / 2;
  const double vn = (VX[a] - VX[c]) * nx + (VY[a] - VY[c]) * ny;
  if (vn < 0) { const double j = -(pass == 0 ? 1.4 : 1.0) * vn / 2; VX[a] += j * nx; VY[a] += j * ny; VX[c] -= j * nx; VY[c] -= j * ny; if (SL[a] > DEEP) SL[a] = 0; if (SL[c] > DEEP) SL[c] = 0; }
  hit[a] = hit[c] = 1; return 1;
}
/* one pass over every awake ball; returns 1: something moved, 2: something woke. g_dirty: the balls to copy back (GL index) */
API int32_t solve(int32_t n, int32_t pass) {
  int m = 0, separated = 0; woke = 0;
  for (int p = 0; p < n; p++) { const int i = g_ord[p]; X[p] = f_x[i]; Y[p] = f_y[i]; Z[p] = f_z[i]; VX[p] = f_vx[i]; VY[p] = f_vy[i]; VZ[p] = f_vz[i]; SL[p] = f_sl[i]; hit[p] = 0;
    if (!(SL[p] > DEEP)) { wake[p] = 1; g_awake[m++] = p; } else wake[p] = 0; }
  g_nawake = m;
  for (int w = 0; w < m; w++) { const int p = g_awake[w], k = g_key[g_ord[p]];
    for (int f = 0; f < 9; f++) { const int nk = k + off9[f], b1 = g_end[nk]; if (!b1) continue; int q = g_start[nk];
      while (q < b1) {
#ifdef __wasm_simd128__
        /* two distances at a time; a pair that is near is solved on its own, in order, and the scan goes on from the moved ball */
        if (q + 1 < b1) { const v128_t ex = wasm_f64x2_sub(wasm_f64x2_splat(X[p]), wasm_v128_load(X + q)), ey = wasm_f64x2_sub(wasm_f64x2_splat(Y[p]), wasm_v128_load(Y + q));
          const int far = wasm_i64x2_bitmask(wasm_f64x2_ge(wasm_f64x2_add(wasm_f64x2_mul(ex, ex), wasm_f64x2_mul(ey, ey)), wasm_f64x2_splat(WAKE2))); if (far == 3) { q += 2; continue; } if (far & 1) q++; }
#endif
        if (q != p && !(wake[q] && q < p)) { const double ex = X[p] - X[q], ey = Y[p] - Y[q], e2 = ex * ex + ey * ey; if (!(e2 >= R2 && e2 >= WAKE2) && (q < p ? pair(q, p, pass) : pair(p, q, pass))) separated = 1; }
        q++; } } }
  g_ndirty = 0;
  for (int p = 0; p < n; p++) if (hit[p]) { const int i = g_ord[p]; f_x[i] = X[p]; f_y[i] = Y[p]; f_z[i] = Z[p]; f_vx[i] = VX[p]; f_vy[i] = VY[p]; f_vz[i] = VZ[p]; f_sl[i] = SL[p]; g_dirty[g_ndirty++] = i; }
  return separated | (woke << 1);
}
