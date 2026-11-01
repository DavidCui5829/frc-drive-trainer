#!/usr/bin/env bash
# Shared by run_all.sh and its regression test. A failed check stays failed even if later checks pass.
run(){
  echo "== $*"
  local out status=0
  out=$(timeout 1200 node "$@" 2>&1) || status=$?
  printf '%s\n' "$out" | cut -c1-400 | tail -12
  if (( status != 0 )) || ! printf '%s\n' "$out" | grep 'ERRORS \[\]' > /dev/null || printf '%s\n' "$out" | grep -E '^FAIL([[:space:]]|$)' > /dev/null; then
    echo "!! FAILED (exit $status): $*"
    fail=1
  fi
}
