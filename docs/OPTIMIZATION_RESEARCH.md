# How commercial engines optimize, and what it means here (2026-12-21)

Published sources only (talks, manuals, engine source and the developers' own posts). No decompiled or leaked code.

| Method | Source | Here |
| --- | --- | --- |
| Resting bodies sleep; a moving neighbour wakes them | Box2D "Simulation Islands"; Jolt Architecture.md | Yes, per fuel (`FUEL_SLEEP`, `FUEL_DEEP`, `FUEL_WOKE`). Box2D sleeps whole islands; ours sleeps single balls and re-checks stacked ones every 0.29 s |
| Broad phase: only test neighbours; keep the order between steps | PhysX Best Practices; Rapier 2025 review | Yes: `fuelGrid` (rebuilt only when a ball changes cell), `FUEL_NEAR`, `fuelTouchReach` |
| Persistent contacts | PhysX PCM | Yes for fuel against robot parts (`cadFuelPush`, `o._cn`) |
| Continuous collision | Box2D, PhysX CCD | Yes for robots against walls (`b.sdfSafe`) |
| Several contacts at once (SIMD + graph colouring): about 2x on Box2D's contact solver | Box2D "SIMD Matters" | No. Needs the solver rewritten in WebAssembly, and contact order is part of what rollback rooms must repeat bit for bit. See below |
| Drop time after a spike instead of chasing it ("well of despair") | PhysX Best Practices | Yes: a frame simulates at most 50 ms (100 ms in the background, `frameInner`); a slow computer slows down instead of locking up |
| Prepare shaders before play | Epic, PSO precaching | Yes (`ldWarmGraphics`) |
| Batch draw calls, simplify CAD | MDN WebGL best practices; MoSim devlogs | Yes: 132-151 draw calls, merged robots, lighter distant copies |
| Virtual geometry (Nanite) | Karis, SIGGRAPH 2021 | Not useful: it is for scenes far past our 0.43 M triangles and needs compute shaders WebGL does not have |
| GPU-compressed textures (KTX2/Basis) | MDN | No. Saves video memory, not download; needs a transcoder. Worth it only if low-memory phones crash |
| Content-hashed file names, cached for good | Unity web builds | No. Assets are cached 5 minutes, then checked (304, no download). Would save a returning player one round trip |

## Measured (this 4-core cloud machine, software graphics; not FPS)

- Physics, 456 fuel, CPU time per 83 ms of game: ordinary driving 11.5-18.1 ms, every fuel moving at once 16.7-20.7 ms.
- The cost is spread out: past the step's own dispatch no line is over 4% of samples. There is no single hot spot left.
- Hosted page: first content 0.15 s, 26 requests, 4.4 MB. Most of the load time here is the software graphics driver.
- 24 more matches after a 6-match warm-up: +0.6 MB heap, no growth in GPU objects, scene or page elements.

**Decision:** no physics rewrite before release. The next real step, if slow laptops turn out to need it, is fuel in flat
typed arrays, then WebAssembly; both must reproduce the current results exactly (determinism, netcrossversion,
netmathdeterminism), so they belong in their own change.
