#!/usr/bin/env bash
# Shared by run_all.sh and its regression test. A failed check stays failed even if later checks pass.
run(){
  echo "== $*"
  local out status=0 bad=0 logfile=''
  local -a preload=()
  if [[ -n "${SIM_TEST_PRELOAD:-}" && "${SIM_TEST_EXIT_ONLY:-0}" != 1 ]]; then preload=(--import "$SIM_TEST_PRELOAD"); fi
  out=$(timeout "${SIM_TEST_TIMEOUT:-1200}" node "${preload[@]}" "$@" 2>&1) || status=$?
  printf '%s\n' "$out" | cut -c1-400 | tail -12
  if (( status != 0 )); then bad=1;
  elif [[ "${SIM_TEST_EXIT_ONLY:-0}" != 1 ]] && { ! printf '%s\n' "$out" | grep 'ERRORS \[\]' > /dev/null || printf '%s\n' "$out" | grep -E '^FAIL([[:space:]]|$)' > /dev/null; }; then bad=1; fi
  if [[ -n "${SIM_TEST_LOG_DIR:-}" ]]; then
    mkdir -p "$SIM_TEST_LOG_DIR"; SIM_TEST_SEQUENCE=$((${SIM_TEST_SEQUENCE:-0}+1))
    printf -v logfile '%s/%03d-%s.log' "$SIM_TEST_LOG_DIR" "$SIM_TEST_SEQUENCE" "${1##*/}"
    printf '%s\n' "$out" > "$logfile"
    printf '%s\t%s\t%s\t%s\t%s\n' "$SIM_TEST_SEQUENCE" "$bad" "$status" "$*" "$logfile" >> "$SIM_TEST_LOG_DIR/results.tsv"
  fi
  if (( bad )); then
    echo "!! FAILED (exit $status): $*"
    fail=1
  fi
}
# Numeric/API tests already express their verdict through the process exit code.
unit(){ SIM_TEST_EXIT_ONLY=1 run "$@"; }
