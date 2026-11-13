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

Full recommendations and validation gates are being finalized below.
