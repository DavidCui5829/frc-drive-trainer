# Restricted browser runtime

Normal setup: build with `python3 build.py`, install Playwright's Chromium and run
`bash tests/run_all.sh dist` from the repository root. Browser cases run serially.

For managed runtimes that supply a system Chromium and restrict file URLs:

```sh
CHROME_PATH=/usr/bin/chromium \
SIM_TEST_PRELOAD="$PWD/tests/support/browser-runtime.mjs" \
SIM_TEST_LOG_DIR="$PWD/work/regression-logs" \
bash tests/run_all.sh dist
```

The optional adapter serves only the repository dist and an explicitly supplied temporary `dist` from localhost,
uses local build fixtures for same-origin requests, implements test file inputs using DataTransfer, and records
sanitized wait diagnostics. It does not mock gameplay, API responses, ICE, or external signaling; remote network
requests retain their proxy policy. Tests may still provide their own API fixtures. Native WebRTC/UDP access must
be available for the real online tests. Report environmental failures separately from deterministic transport results.

`SIM_TEST_NO_DRAW=1` disables the main game renderer for a logic-only sweep. Leave unset for rendering checks;
CAD tests can explicitly render their own preview. Diagnostic scripts and screenshots need manual inspection and
are not assertion-based physics verification. A writable task-specific `XDG_CONFIG_HOME` can be supplied when
local Wrangler cannot write its default config/registry directory. Do not use production D1/KV state for tests.

Raw per-test output and `results.tsv` are retained when `SIM_TEST_LOG_DIR` is set. Browser checks must exit zero,
print `ERRORS []`, and have no `FAIL` line. Numeric/API checks use `unit` and process exit status. Later successes
do not clear earlier failures. `SIM_TEST_TIMEOUT` changes the per-test limit (default 1200 seconds).
