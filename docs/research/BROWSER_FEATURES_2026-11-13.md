# Browser features we can use better

Research date: November 13, 2026. Runtime audited: main
`abe31d78a453b0858c40678ba288f07b7ee2be3e`, re-fetched during this task. Delivery branch:
`codex/browser-sim-research`. **No runtime changes or website deployment.**

This follows the [simulation/collision report](BROWSER_SIM_RESEARCH_2026-11-13.md) and focuses on browser
capabilities, actual use in our build, compatibility and implementation choices. Preserve physics fidelity,
existing graphics/features, school-browser access and the no-extra-hosting/service-cost requirement.

## Result

There are useful underused capabilities, but the next step is not enabling every new API. The most actionable
work is better CPU/GPU measurement, avoiding shader and background-task stalls, more efficient draw submission,
and stronger reuse of downloaded/cooked assets. Workers and WebGPU are larger experiments with prerequisites.

Current browser support was checked against MDN Browser Compatibility Data commit
[`0fe8bd2ccd3b58cbdee961370609f491299a7a4a`](https://github.com/mdn/browser-compat-data/commit/0fe8bd2ccd3b58cbdee961370609f491299a7a4a),
dated **November 13, 2026, 06:42 UTC**. The [selected raw compatibility records](BROWSER_FEATURE_COMPATIBILITY_2026-11-13.json)
preserve platform notes, partial support and flags rather than flattening them into universal support claims.

The [local capability probe](BROWSER_CAPABILITY_PROBE_2026-11-13.json) ran against the actual built app in
Chromium 154/SwiftShader. It confirmed WebGL2, OffscreenCanvas in a worker, a transferred-and-returned 1 MiB
buffer, Wasm SIMD validation and a nonblocking GPU fence. It found **no usable WebGPU adapter**, despite the
WebGPU API existing. Parallel shader compilation and GPU timer-query extensions were unavailable in this
software-renderer environment. These are capability checks, not FPS or input-latency benchmarks.

## 1. What we already use

This source audit includes `src/sim_src.html`, the editor/processor worker, active home modules, build output
and hosting configuration. Searching every file without checking which one is built can produce false findings.
For example, the old `home-showcase.js` uses a preserved drawing buffer, but `build.py` normally selects
`static-home.js`; the former is selected only for the special field-capture build.

| Browser capability | Current use | Assessment |
| --- | --- | --- |
| WebGL2 | Three r128 requests it before WebGL1; the actual probe created WebGL2 | Already used; no need to “turn on WebGL2” |
| GPU instancing | Fuel, seats and repeated scenery use `InstancedMesh` | Already used; remaining CAD/material submission may still benefit from batching |
| High-performance context preference | Main renderer requests it | Already used; it is a hint, not a promise of a discrete GPU |
| Non-preserved drawing buffer | Actual main context reports `preserveDrawingBuffer:false` | Already used; do not claim this as a new optimization |
| Shader warmup | `loaderTick` calls `renderer.compile(scene,camera)` | Partly used; synchronous warmup and later variants can still stall |
| Dedicated workers | CAD processing, shot calibration and background host timers | Already used; authoritative gameplay/rollback remain coupled to main-thread state |
| Transferable buffers | Editor copies geometry for preservation, then transfers those copies to its worker | Already used; initial copy has a purpose and should not detach the live CAD |
| Task yielding | Editor batches records and calls `scheduler.yield()` with a timer fallback | Already used in import; other background work needs a separate audit |
| WebAssembly | Meshopt/Draco and importer encoding paths | Already used; gameplay kernels are still JavaScript |
| `createImageBitmap` | Collision-map decoding with fallback | Already used in a relevant path |
| Compression/decompression streams | Replay export/import and CAD field packing | Already used; preparation/JSON work can still occupy the main thread |
| IndexedDB | Drafts, imported models and replays | Already used; do not replace it without a measured storage problem |
| Async image decoding | Static home image; font connection hints also exist | Already used; first-view request priority can still be evaluated |
| Page visibility handling | Updates, online keepalive/background handling, hidden-host draw skipping | Already used; browser suspension still imposes limits |
| Existing quality policy | Dynamic pixel ratio, optional simple/PBR shading and realistic effects | Already used; this research does not authorize new graphics reductions |

Primary application sources: [simulator](https://github.com/DavidCui5829/frc-drive-trainer/blob/abe31d78a453b0858c40678ba288f07b7ee2be3e/src/sim_src.html),
[editor](https://github.com/DavidCui5829/frc-drive-trainer/blob/abe31d78a453b0858c40678ba288f07b7ee2be3e/src/robot_editor.js),
[build selection](https://github.com/DavidCui5829/frc-drive-trainer/blob/abe31d78a453b0858c40678ba288f07b7ee2be3e/build.py),
[active static home](https://github.com/DavidCui5829/frc-drive-trainer/blob/abe31d78a453b0858c40678ba288f07b7ee2be3e/src/static-home.js).

## 2. Opportunity ranking

“FPS” here means a potential reduction in steady frame cost; “smoothness” means fewer stalls or more even frame
delivery. Loading, memory and latency are separate outcomes. Every expected benefit below is a hypothesis to
measure, not an improvement already delivered.

| Capability | Current gap | Main benefit | Effort / priority |
| --- | --- | --- | --- |
| User Timing + frame histograms + LoAF | No detailed CPU/GPU-aware diagnostic ledger | Identify actual hitch causes; protect input responsiveness | Small / first |
| Optional disjoint GPU timer queries | No GPU duration measurement found | Distinguish GPU saturation from CPU/rollback stalls | Small–medium / first |
| Parallel shader compile | r128 lacks `compileAsync`; warmup is synchronous | Loading and first-use smoothness | Medium or renderer work / high |
| WebGL instancing, partial uploads and multi-draw | Fuel is instanced; multi-draw/explicit dirty ranges not used by our code | Lower CPU submission/upload cost where measured | Medium / high for CAD-heavy scenes |
| Prioritized task scheduling | Used in import only | Fewer stalls from saves, parsing and optional preparation | Small–medium / high |
| Content-addressed HTTP asset caching | Current asset URLs use stable names and a five-minute general cache policy | Faster repeat loads, less download/decode work | Medium / high for loading |
| Worker gameplay core + transferable state | Gameplay still shares globals/DOM/visual state | Main-thread responsiveness and steadier network processing | Large / staged prototype |
| OffscreenCanvas | Not used for active rendering | Isolate a renderer/preview from UI work | Medium–large / prototype |
| GPU compressed textures | Ordinary/canvas textures; no KTX2 path found | VRAM and texture bandwidth in texture-heavy scenes | Medium / inventory first |
| Transient framebuffer invalidation | No usage in audited app/r128 texture source | Avoid unnecessary attachment stores on relevant GPUs | Medium / conditional |
| Wasm SIMD numeric kernels | Wasm codecs exist; custom gameplay kernels have no explicit SIMD path | CPU throughput if hot loops map well | Large / profile first |
| Shared memory + Atomics/Wasm threads | Main app is not isolated | Lower copy overhead and optional parallel compute | Large / after transfer-based prototype |
| WebGPU | Current renderer is WebGL r128 | Lower submission overhead/new GPU paths where supported | Large / separate experiment |
| CSS containment/content visibility | Limited containment; long lists mostly ordinary DOM | Menu/editor/replay-list layout and paint | Small–medium / UI-specific |
| Fetch Priority, preload, image decode | Some decoding/hints used; no deliberate critical asset priority graph | Time to a usable menu/robot | Small–medium / loading-specific |
| Storage quota/persistence/OPFS | No OPFS or explicit quota-management path found | Reliable large imports/replays and less memory pressure | Medium / conditional |
| Worker WebCodecs | Replay video uses canvas + MediaRecorder | More controlled export pipeline and less UI interference | Medium–large / export-specific |
| WebGL fences/asynchronous readback | No app readback queue found | Avoid stalls if future export/picking needs GPU reads | Medium / only for a demonstrated readback path |

## 3. Measurement capabilities: highest confidence starting point

### CPU, GPU and frame timing need separate instruments

`performance.now()` around `renderer.render()` mostly measures JavaScript submission and any blocking that
happens there; it is not a general GPU stopwatch. Current `NETSTAT` is useful, but cannot identify every expensive
render pass, shader stall, garbage collection, rollback burst or texture upload.

Add sampled User Timing marks/measures around physics, rollback, network decode, mesh preparation, each camera,
arena-screen update, shadows, postprocessing and UI. Keep a fixed-size ring buffer and export summaries locally.
Measure real rAF intervals independently from clamped simulation `dt`. Track p50/p95/p99 and missed frame budgets;
do not replace them with one FPS average. A 60 Hz frame has about 16.7 ms available; a 144 Hz frame about 6.9 ms.

Use `PerformanceObserver` for supported entries. Long Animation Frames exposes useful attribution for frames
over 50 ms, but misses many hitches that matter at 60/144 Hz. Event Timing can help keyboard/mouse UI analysis;
it does not directly measure gamepad polling or input-to-photon latency.
[LoAF documentation](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceLongAnimationFrameTiming).

### GPU timer queries

Where `EXT_disjoint_timer_query_webgl2` exists, put optional queries around non-overlapping GPU work regions.
Poll availability on later frames; only read a valid completed result. Discard measurements marked disjoint,
cap outstanding query count and delete queries. Never wait synchronously for a result or use `gl.finish()`
in the normal render loop. Nested queries of the same target are not the design for timing every subpass.

This lets us ask whether a frame is limited by physics/rollback, CPU draw submission or GPU shading/bandwidth.
If CPU work is the limit, reducing resolution needlessly degrades the picture without fixing the cause.
The existing Auto policy is a preservation requirement, but its future decisions could use better evidence.

The extension was absent in our software-renderer probe, so the report does not claim a tested GPU timing
result. Retain CPU/frame counters as the fallback. Enable detailed instrumentation for diagnosis, not an
unbounded query per ball or network packet.
[Timer query behavior](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query).

**Acceptance:** a diagnostic trace correctly separates a forced CPU stall from a deliberately expensive GPU
pass on a real supported GPU, while the normal diagnostic-disabled path has negligible measured overhead.

## 4. Shader compilation: a real gap in the old renderer

Our [r128 program source](https://github.com/mrdoob/three.js/blob/r128/src/renderers/webgl/WebGLProgram.js)
checks link status synchronously, and its renderer has no `compileAsync`. Current Three.js provides an
[asynchronous compilation method](https://threejs.org/docs/pages/WebGLRenderer#compileAsync) using
`KHR_parallel_shader_compile` where available. It avoids blocking completion checks; it does not promise less
total compile work or faster steady rendering.

The practical plan is to inventory shader variants introduced by robot swaps, imported materials, field PBR,
shadows, transparency and realistic effects. Prepare needed programs before the relevant mode/countdown.
Configure the intended lights/environment before warmup. Repeated `needsUpdate` or changing material defines
can create additional programs after initial warmup; removing redundant invalidations can help without changing
their appearance.

An extension-aware renderer upgrade is one route; a carefully reviewed backport is another, with maintenance
cost. Simply calling an unavailable method or adding `getExtension()` does not retrofit r128's compilation path.
Retain the existing loading/warmup route when the extension is absent. The local probe tested this absence path;
the extension-backed path still needs real-driver verification.
[Current extension semantics](https://developer.mozilla.org/en-US/docs/Web/API/KHR_parallel_shader_compile).

**Acceptance:** cold load, first shot, first realistic-mode switch and robot swap do not introduce an unprepared
shader stall during driving; image comparisons preserve colors, transparency, shadows and postprocessing. Do
not combine an upgrade with an unrelated art or physics rewrite.

## 5. Better use of GPU submission and memory APIs

### Instancing and multi-draw

We already use instancing for fuel. The remaining opportunity is repeated CAD/scenery shapes and compatible
materials across draw calls. `WEBGL_multi_draw` can submit multiple compatible ranges in one call; it needs
renderer/shader/data organization, not just the extension being enabled. Our local driver exposed it, but we
did not benchmark a multi-draw renderer.

Batch only compatible state. Keep mechanisms independently transformable, preserve per-part material choices,
source-node picking and importer editing, and keep transparent draw ordering correct. Modern Three has batching
support that r128 lacks, but migrating must be tested for the existing custom shaders and game views. Use a
normal-draw fallback on browsers without the extension.
[Multi-draw documentation](https://developer.mozilla.org/en-US/docs/Web/API/WEBGL_multi_draw).

For frequently updated instance/vertex data, investigate appropriate buffer usage hints and dirty ranges.
The [r128 attribute implementation](https://github.com/mrdoob/three.js/blob/r128/src/renderers/webgl/WebGLAttributes.js)
already supports `updateRange` and uses `bufferSubData`; our source does not explicitly exploit these for the
fuel draw sets. Ranges reset after upload and must be set correctly again. Uploading only an active prefix is
safe only if draw counts and visibility remain correct across all cameras.

At 456 fuel, these buffers are relatively small. Do not assume this beats reducing expensive material/draw
submission overhead. Preserve exact simulation state; this is a visual data-transfer optimization.

### Dynamic canvas textures

The arena overlay is a 1280×720 canvas texture. A full RGBA8 image is about **3.52 MiB** before mipmaps. At an
illustrative 15 updates/s that represents **52.7 MiB/s of texel data**. This is a size calculation, not a measured
CPU-to-GPU bus transfer: browsers may use optimized GPU paths and copies differently.

Investigate dirty updates for score/clock/static overlay portions, canvas texture invalidations, and unnecessary
mipmap regeneration. Keep fast-changing fields visibly current. OffscreenCanvas can move composition off the
main thread, but a new bitmap/texture still has to reach the renderer; it does not remove upload cost.
Do not set `willReadFrequently:true` on a drawing-heavy scoreboard: that can force a software 2D canvas and make
the intended optimization worse. Reserve the hint for measured repeated pixel-read paths.
[Canvas context attributes](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/getContext).

### Compressed textures

KTX2/Basis can select a supported compressed GPU texture format. This can improve VRAM and sampling/upload
costs; it is different from reducing PNG/WebP download size. The probe exposed several compressed formats, but
this is not proof that every school GPU supports the same formats or that our current texture set is the bottleneck.

Inventory actual dimensions, mip levels, duplication and material use first. CAD is often geometry/solid-color
heavy, so compressing tiny logos will not solve physics or draw-call stalls. Preserve alpha edges, normal maps,
color space and scoreboard text quality; provide a compatible format/fallback. Cook/transcode off the gameplay
path and retain existing graphic choices.
[Khronos KTX web guide](https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXDeveloperGuideWebGL.md),
[supported compressed formats](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/Compressed_texture_formats).

### Transient attachments and asynchronous reads

`invalidateFramebuffer` can avoid storing discarded attachments on some GPUs, especially tiled architectures.
Use it only after the **last** consumer of a transient depth/stencil/color attachment. The arena screen, shadow
maps and postprocessing often need data later. Incorrect invalidation breaks rendering; gains are device-specific
and an implementation can treat the hint as a no-op.
[API documentation](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext/invalidateFramebuffer).

WebGL2 fences and pixel-pack-buffer readback are useful when a real GPU-to-CPU read is necessary. Poll a fence
without blocking, then read a completed buffer. The probe validated a fence, not an application readback speedup.
Our replay export currently uses canvas copying/MediaRecorder rather than an explicit `readPixels` loop, so
there is no demonstrated hot `readPixels` call to fix here. Do not invent one to justify a larger pipeline.

Raw GL work must preserve Three's state/cache expectations. A carefully integrated renderer path is safer than
sprinkling untracked GL bindings into the frame loop.

## 6. Scheduling, workers and shared memory

### Prioritized tasks beyond import

Current editor code already yields after geometry batches and transfers copies to its worker. Extend that
pattern selectively to expensive optional preparation, replay serialization and cache management if profiles
show they interrupt play. Use `scheduler.postTask` priorities and `scheduler.yield` where available; retain a
task-based fallback. `await Promise.resolve()` only yields to microtasks and is not an equivalent opportunity
for input/render work.

Never yield halfway through an externally visible physics tick, contact island, snapshot application or match
transition. Compute into scratch state, then publish a coherent result. Network input/neutral messages and
room handshakes must not starve behind background jobs. `requestIdleCallback` is appropriate for disposable
prefetch/preparation, not match timing, controls or a save that must finish; it also needs a fallback.
[Scheduler yielding](https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield),
[Chrome scheduling guidance](https://developer.chrome.com/blog/use-scheduler-yield).

**Acceptance:** menus, import cancellation and driver input remain responsive during replay save/model
preparation, without changing the completed physics result or allowing partially saved drafts to appear valid.

### Worker gameplay core and OffscreenCanvas

Moving the numeric simulation/rollback into a dedicated Worker can stop it blocking UI/render submission.
OffscreenCanvas instead lets a worker own a renderer. These are different boundaries; either can still be
limited by total CPU or GPU capacity. Start with one controlled experiment, not both simultaneously.

Our main renderer, contexts, cameras, mechanisms and netcode share state. A Worker migration requires a DOM-free
core, explicit event/input messages and ownership of numeric state. Use pooled transferable buffers first,
return them for reuse, and tag each with tick/epoch IDs. Do not clone the entire world as JSON every frame.
Main-thread gamepad polling, DOM and audio still need appropriate adapters.

An isolated CAD preview or optional preparation renderer can be a smaller OffscreenCanvas experiment than
moving the entire main view. Transfer canvas control before creating its context; this cannot be applied
retroactively to the current live WebGL context. Preserve a main-thread fallback and test editor picking,
resize, split view, arena screen, context loss and disposal.
[OffscreenCanvas API](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas),
[transfer semantics](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage).

The probe actually created 2D and WebGL2 contexts inside a worker and transferred a buffer out and back. It
did not move our game or measure a worker gameplay improvement. Measure worker queue age and input-to-present
delay alongside frame percentiles; a visually smooth renderer can still show stale simulation poses.

### SharedArrayBuffer, Atomics and Wasm threads

The main app is not cross-origin isolated, so SharedArrayBuffer and the detailed memory measurement API were
unavailable in this run. A separate blank local page with COOP/COEP headers exposed both. That proves the header
prerequisite in this environment, **not compatibility of the full app under those headers**.

Isolation can affect third-party scripts/assets and optional OAuth popups. Test both public hosting domains,
all auth providers and custom robot transfer before any change. A shared-state design also needs explicit
publication/Atomics rules and buffer ownership; the main thread must never block waiting for a worker.
Keep the transferable-buffer route so isolation does not become a requirement for school-browser play.
[Isolation requirements](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated).

Do not create one physics worker per reported logical CPU. `hardwareConcurrency` is a hint, not a spare-core
budget; render, network, audio and browser processes also need CPU. Threading a small six-robot workload can
cost more synchronization than it saves. Benchmark one worker before attempting a pool.

## 7. Wasm SIMD and WebGPU: worthwhile, but not immediate switches

### Wasm SIMD

The browser successfully validated a fixed-width SIMD module. The sim already benefits from Wasm codecs, so
“use Wasm” is not a new whole-app recommendation. Candidate new kernels are distance-field batches, broadphase,
contact loops and bulk state encoding **only if they dominate profiles**.

Use packed numeric buffers and coarse calls across the JS/Wasm boundary. Measure memory copies, bridge calls,
compile time and warmup. Rewriting object-rich control code into tiny Wasm calls can be slower. Preserve
numeric precision and validated physics; changing double-precision JS calculations into float32 is a behavior
change, not a free optimization. SIMD instructions also vary in cost across hardware.
[Current Emscripten SIMD guidance](https://emscripten.org/docs/porting/simd.html).

### WebGPU

WebGPU is now supported by all major browser engine families, but actual availability still depends on browser,
OS, GPU, driver and policy. Current compatibility data includes platform restrictions. The probe illustrates
the practical distinction: `navigator.gpu` existed, but `requestAdapter()` returned no usable adapter.
[Modern support context](https://web.dev/blog/webgpu-supported-major-browsers),
[pinned GPU compatibility record](https://github.com/mdn/browser-compat-data/blob/0fe8bd2ccd3b58cbdee961370609f491299a7a4a/api/GPU.json).

Our r128 renderer cannot become WebGPU by setting a flag. A modern renderer path needs material/shader,
postprocessing and render-target integration. Possible benefits include better command submission, reuse of
render commands and GPU culling/visual computation. None is a measured gain for our sim yet. Keep the WebGL path
and every graphics option; test all views and imported materials.

Do not move authoritative collision onto the GPU first. Hundreds of contact-rich fuel, constraints, CPU game
rules and frequent network checkpoints create synchronization/readback and determinism challenges. Start any
compute experiment with non-authoritative visual work or a standalone kernel, compare against the CPU, and
include GPU-to-CPU transfer latency in the result.

## 8. Faster loading, persistence and exports

### HTTP cache and asset priority

`build.py` emits ordinary `assets/<filename>` URLs. Vercel's current general policy is `max-age=300`, with
HTML revalidation and live APIs/version checks handled separately. A high-value loading improvement is
**content-addressed immutable assets**: name the bytes by a content hash, retain versioned references, and cache
those immutable URLs long-term. Keep HTML/version/auth/room behavior fresh. Do not mark changing fixed URLs or
personal/API responses immutable.
[HTTP caching rules](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching).

These header observations are from the checked-in
[Vercel configuration](https://github.com/DavidCui5829/frc-drive-trainer/blob/abe31d78a453b0858c40678ba288f07b7ee2be3e/deploy/vercel-cf.json),
not a fresh production-header measurement. Any implementation must validate the built configurations and the
eventual authorized deployment on both hosts.

This helps repeat loads and can avoid repeat decode/cooking when paired with a versioned local cache. It does
not directly raise steady gameplay FPS. Browser HTTP caching should be the first improvement; a service worker
adds lifecycle/version complexity and is not necessary just to cache static assets.

Use preload/Fetch Priority only for demonstrated critical resources, such as the active robot/field/first home
art. The home image already uses async decoding and the page has font preconnect hints. Do not prefetch all
community CAD or preload every model: that can contend with the selected robot, consume memory and hurt school
connections. Keep source/model versions with cooked collisions so an old cache cannot create different geometry
from the rendered robot. [Fetch Priority](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/fetchPriority).

An extracted, content-hashed script bundle may also improve parse/compile-cache reuse over a large changing
inline HTML script. This is a measured loading/refactoring project; browser caching does not make our current
single-file code cost disappear automatically.

### Storage and memory

Use `navigator.storage.estimate()` to manage caches before quota failure. Keep local drafts/replays distinct
from regenerable cooked data. A persistence request is a best-effort user/browser decision, not a guarantee.
Do not silently discard drafts or kept replays to claim a memory improvement.
[Storage estimates](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate).

OPFS is a candidate for large streamed CAD/replay blobs or scratch files if IndexedDB preparation/copies are
measurably expensive. Its synchronous access handle is for dedicated workers; never emulate synchronous disk
work on the main thread. It remains origin-local, quota-limited and vulnerable to user/browser data clearing.
Vercel and Cloudflare origins do not share their local stores. Keep export/import and blocked-storage behavior.
[OPFS documentation](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system).

The detailed `measureUserAgentSpecificMemory()` API can aid leak diagnostics when isolation permits it, but
should not be polled per frame. Without it, retain controlled lifecycle tests and explicit byte/resource counts.
Browser APIs do not provide an accurate universal “free VRAM” value. Avoid introducing isolation solely to get
one memory number.

### Replay video

Current replay video draws the main canvas into a 1280×720 2D canvas and records at 30 fps with MediaRecorder.
Worker WebCodecs could provide explicit frame timestamps, queue control and codec selection for a future export
path. Check `VideoEncoder.isConfigSupported`, bound the encoder queue, close frames and handle errors/cancellation.
Encoded chunks still need an appropriate container/muxing path and audio handling.

Keep MediaRecorder as a fallback. Codec exposure does not guarantee hardware acceleration or faster export;
encoding competes for CPU/GPU resources. Do not make live match rendering depend on export completion.
[WebCodecs processing guide](https://developer.chrome.com/docs/web-platform/best-practices/webcodecs).

## 9. DOM and canvas features with narrower benefits

`content-visibility:auto` and CSS containment can help long robot lists, replay lists, What's new and editor
sections. Supply sensible intrinsic sizes, preserve focus/controller navigation and inspect layout/scroll
behavior. Do not apply it to the main visible game canvas expecting it to optimize its WebGL scene. It also
does not automatically stop that canvas's JavaScript or physics. Existing `display:none` screens already avoid
much hidden layout work.
[Current CSS guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/defer-rendering-heavy-content).

Use `will-change` only while an actual animation benefits from it. Permanently promoting large static home
images or many panels can waste compositor memory. Keep approved visuals unchanged and verify both reduced
motion and normal controller navigation.

`desynchronized:true` is a canvas latency hint, not a portable FPS improvement. It can change presentation
tradeoffs; test input-to-presentation and image stability on intended devices before considering it. Our main
context currently reports false. Likewise, don't disable antialiasing or required depth/stencil buffers to
report a gain. Current postprocessing explicitly uses depth/stencil formats for field stability.

Visibility handling must depend on role. A hidden local preview may stop drawing, but an online authority must
keep its match/controls alive, and a joiner must preserve keepalive semantics. Background rAF/timers can be
throttled or suspended. A worker, service worker or screen wake lock does not guarantee a browser room runs
forever or survives OS sleep. Preserve the dedicated host path.
[Page visibility policy](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API).

## 10. Compatibility snapshot

These are selected **desktop** records from the pinned November 13 dataset, not a promise that a feature works
on every device. Exact notes/flags are in the JSON extract. For example, WebGL extensions can be withheld by a
driver or privacy mode even in a listed browser.

| Feature | Chrome | Firefox | Safari | Required fallback |
| --- | --- | --- | --- | --- |
| OffscreenCanvas / canvas transfer | 69+ | 105+ | 16.4+ | Main-thread rendering; test required context separately |
| `scheduler.yield` | 129+ | 142+ | Not shipped in record | Timer/MessageChannel task slices |
| `scheduler.postTask` | 94+ | 142+ | Not shipped in record | Explicit task queue with bounded slices |
| `requestIdleCallback` | 47+ | 55+ | Preview/flag only in record | Timer fallback; never rely on idle for deadlines |
| Parallel shader compile extension | 76+ | Not shipped in record | 14.1+ | Existing warmup; extension may still be absent |
| WebGL2 disjoint timer extension | 70+ current range | Not shipped in record | Not shipped in record | CPU/whole-frame timing |
| Multi-draw extension | 86+ | Not shipped in record | 15+ | Ordinary/instanced draws |
| LoAF timing | 123+ | Not shipped in record | Not shipped in record | rAF histogram + User Timing |
| WebGPU | 113+ with platform changes; current record expands at 144 | 141+ with OS/GPU restrictions | 26+ | Successful adapter/device check, then WebGL fallback |
| `content-visibility` | 85+ | 125+ | 18+ | Ordinary layout; preserve function |
| Storage OPFS entry point | 86+ | 111+ | 15.2+ | IndexedDB/export fallback; operations may fail |
| Image Fetch Priority | 102+ current name | 132+ | 17.2+ | Ordinary fetch |
| `VideoEncoder` | 94+ | 130+ | 16.4+ | Codec config check; existing MediaRecorder |

SharedArrayBuffer availability additionally requires the right isolation/security context. WebAssembly SIMD
validation, API constructors, worker contexts, shader extensions, codec support and adapter requests are separate
capability questions. Test the operation actually needed, not just `'feature' in window`.

## 11. What to implement first

1. **Optional diagnostics:** add CPU markers/frame histogram and optional GPU queries, with bounded history and
   local export. Establish whether real laptop scenes are CPU-, GPU-, bandwidth- or startup-limited.
2. **Low-risk scheduling/cache work:** finish expensive noncritical jobs outside atomic gameplay steps; add
   content-hashed assets and correct caching. Preserve import cancellation, draft safety and update/version rules.
3. **Renderer hot spots:** reduce redundant material/program invalidation; prepare required shader variants;
   prototype batching for a representative detailed CAD. Measure full-frame costs across split/arena/shadow views.
4. **Dynamic GPU data:** audit canvas texture dirtiness, instance upload ranges and transient attachment lifetime.
   Improve measured cases without lowering resolution, removing effects or changing the scene.
5. **One worker experiment:** extract a numeric subsystem or isolated preview with transferable buffers. Measure
   responsiveness, queue age, memory and correctness before expanding scope.
6. **Larger optional paths:** compare SIMD, shared-memory threading and modern WebGPU rendering only against
   this measured baseline. Preserve the non-isolated WebGL path and no-extra-service-cost requirement.

For each candidate, capture the same robot, 456 fuel, dense pile/full hopper and input trace at the same
resolution/graphics settings. Test one and six drivers where applicable, plus imported CAD, both split cameras,
the arena display, replay export and mode changes. Include cold/warm loading and repeated teardown. Compare
p95/p99 frame time, input age, CPU/GPU time, allocation/resource growth and contact behavior. Use a real laptop
GPU for graphics claims; software rendering is for compatibility/regression evidence.

No feature switch should be declared a success because it exposes an API or raises FPS by deleting graphics,
reducing physics fidelity, dropping balls, weakening tests or increasing required service costs.

## 12. Reproduction, verification and delivery

Probe source: [browser-capabilities.mjs](../../tools/research/browser-capabilities.mjs).

```sh
python3 build.py
CHROME_PATH=/usr/bin/chromium node tools/research/browser-capabilities.mjs dist probe.json
```

The probe serves the local built site with the existing test helper, supplies the repository's vendor libraries,
blocks external requests, and creates only temporary browser contexts. It does not contact public rooms or
leaderboards, request storage persistence, install packages or deploy a site. It briefly pauses its private test
page to issue bounded graphics probes, then closes the browser/server.

Actual recorded result: exit 0, no page errors, GL error 0; WebGL2 and worker buffer return/fence checks pass.
Optional shader/timer paths were **not exercised** because their extensions were absent. The WebGPU adapter
check failed gracefully. The isolation check used a separate blank page; OAuth/CDN/whole-app compatibility with
COOP/COEP remains untested. No performance improvement was implemented or benchmarked in this task.

The probe used the already-built v1.495 artifact (`build d1113573f39f`) from the earlier successful baseline
build. The new research script passed `node --check`; its successful browser run is the relevant functional
check. Runtime source, graphics, physics, protocol and hosting headers are unchanged. The report, compatibility
extract, probe source/output and handoff are committed/pushed on the research branch; main and website deployment
are outside this task's authorized scope.
