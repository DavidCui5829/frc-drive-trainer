// Exercise the real shell runner with failing processes and the output formats used by browser tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const helper = fileURLToPath(new URL('./run_test.sh', import.meta.url)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-'));
try {
  const cases = [
    ['pass', 'console.log("PASS [] ERRORS []")', 0],
    ['exit failure', 'console.log("ERRORS []"); process.exit(1)', 1],
    ['timeout status', 'console.log("ERRORS []"); process.exit(124)', 1],
    ['inline failure', 'console.log(\'FAIL ["regression"] ERRORS []\')', 1],
    ['standalone failure', 'console.log("FAIL\\nERRORS []")', 1],
    ['page error', 'console.log(\'PASS ERRORS ["page error"]\')', 1],
    ['missing results', 'console.log("started")', 1],
  ];
  const fixtures = cases.map(([name, source], i) => { const file = path.join(dir, i + '.mjs'); fs.writeFileSync(file, source); return file; });
  const run = (files, fn='run') => spawnSync('bash', ['-c', 'source "$1"; fn=$2; shift 2; fail=0; for check in "$@"; do "$fn" "$check"; done; exit "$fail"', 'runner-test', helper, fn, ...files], { encoding: 'utf8', env: {...process.env,SIM_TEST_LOG_DIR:'',SIM_TEST_PRELOAD:'',SIM_TEST_EXIT_ONLY:''} });
  cases.forEach(([name, , expected], i) => { const r = run([fixtures[i]]); assert.equal(r.status, expected, name + '\n' + r.stdout + r.stderr); });
  assert.equal(run([fixtures[1], fixtures[0]]).status, 1, 'a passing test must not clear an earlier failure');
  assert.equal(run([fixtures[6]],'unit').status,0,'numeric tests use their exit code');
  assert.equal(run([fixtures[1],fixtures[0]],'unit').status,1,'numeric failures stay failed');
  console.log('PASS runner: 10 checks ERRORS []');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
