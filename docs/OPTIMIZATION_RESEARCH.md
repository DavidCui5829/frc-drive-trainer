# How commercial engines optimize, and what it means here (2026-12-21)

Published sources only (talks, manuals, engine source and the developers' own posts). No decompiled or leaked code.

| Method | Source | Here |
| --- | --- | --- |
| Resting bodies sleep; a moving neighbour wakes them | Box2D "Simulation Islands"; Jolt Architecture.md | Yes, per fuel (`FUEL_SLEEP`, `FUEL_DEEP`, `FUEL_WOKE`). Box2D sleeps whole islands; ours sleeps single balls and re-checks stacked ones every 0.29 s |
| Broad phase: only test neighbours; keep the order between steps | PhysX Best Practices; Rapier 2025 review | Yes: `fuelGrid` (rebuilt only when a ball changes cell), `FUEL_NEAR`, `fuelTouchReach` |
| Persistent contacts | PhysX PCM | Yes for fuel against robot parts (`cadFuelPush`, `o._cn`) |
| Continuous collision | Box2D, PhysX CCD | Yes for robots against walls (`b.sdfSafe`) |
| Several contacts at once (SIMD + graph colouring): about 2x on Box2D's contact solver | Box2D "SIMD Matters" | Partly, since 2026-12-22: neighbours are tested two at a time in WebAssembly, contacts are still solved in the old order. Colouring: tried on paper with measured times and dropped, see below |
| Flat arrays in visiting order instead of objects (data layout) | Box2D "SIMD Matters" (random access is the bottleneck); Jolt | Yes for floor fuel contacts since 2026-12-22 (`pipeline/fuel_contacts`) |
| Drop time after a spike instead of chasing it ("well of despair") | PhysX Best Practices | Yes: a frame simulates at most 50 ms (100 ms in the background, `frameInner`); a slow computer slows down instead of locking up |
| Prepare shaders before play | Epic, PSO precaching | Yes (`ldWarmGraphics`) |
| Batch draw calls, simplify CAD | MDN WebGL best practices; MoSim devlogs | Yes: 132-151 draw calls, merged robots, lighter distant copies |
| Virtual geometry (Nanite) | Karis, SIGGRAPH 2021 | Not useful: it is for scenes far past our 0.43 M triangles and needs compute shaders WebGL does not have |
| GPU-compressed textures (KTX2/Basis) | MDN | No. Saves video memory, not download; needs a transcoder. Worth it only if low-memory phones crash |
| Content-hashed file names, cached for good | Unity web builds | No. Assets are cached 5 minutes, then checked (304, no download). Would save a returning player one round trip |

## Measured (this 4-core cloud machine, software graphics; not FPS)

- Physics, 456 fuel, CPU time per 83 ms of game: ordinary driving 11.5-18.1 ms, every fuel moving at once 16.7-20.7 ms.
- **Corrected 2026-12-22.** This said the cost was spread out with no hot spot. That came from a profile by line. Timed as a whole,
  the fuel contact phase was about half of all physics (470 us of each 4 ms fuel step).
- Hosted page: first content 0.15 s, 26 requests, 4.4 MB. Most of the load time here is the software graphics driver.
- 24 more matches after a 6-match warm-up: +0.6 MB heap, no growth in GPU objects, scene or page elements.

## Fuel contacts in WebAssembly (2026-12-22)

The bare neighbour loop, with no contact solving, already took 190 us: each position read chased pointers between scattered
objects. `pipeline/fuel_contacts/contacts.c` does the same grid and passes on flat arrays in grid order (5 KB, checked in
as `src/fuel_contacts.js`, so no compiler is needed to build the site).

- **Same bits.** Same order, same doubles, no fused multiply-add. `tests/fuelwasm.mjs` runs both from one saved state in nine
  scenes (a full 61-fuel hopper and shooting included) and requires every value of the state to match, in Chrome's and Safari's
  engines; `netxengine` covers Firefox. Changing one constant by 1e-13 failed all seven scenes it had then.
- **Fallback.** Without SIMD (Safari before 16.4) or with WebAssembly blocked, the JavaScript runs and gives the same result, so
  the two can share a room. Change contacts.c and the JavaScript together.
- **Measured** (CPU ms per 80 ms of game, JavaScript then WebAssembly): driving 17.7 / 11.4, all fuel moving 13.2 / 7.0, packed stacks
  24.1 / 18.8, driven pile 10.6 / 9.7 (one run). Over all scenes physics takes 18-25% less time in Chrome (six runs, noisy machine) and
  37% less in WebKit (one run).
- **Why not graph colouring.** A pass is now about 20 us with every ball awake. All passes together are about 8% of the
  physics that is left, so solving two contacts at once could save 4% at most, less the cost of colouring. It also
  changes the order contacts are solved in, and so how piles move.
