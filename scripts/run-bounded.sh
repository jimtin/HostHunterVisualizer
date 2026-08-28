#!/usr/bin/env bash
set -euo pipefail

if [[ "$#" -lt 3 ]]; then
  echo "usage: run-bounded.sh <timeout-seconds> <label> <command> [args...]" >&2
  exit 64
fi

timeout_seconds="$1"
label="$2"
shift 2

if ! [[ "$timeout_seconds" =~ ^[1-9][0-9]*$ ]]; then
  echo "timeout must be a positive integer" >&2
  exit 64
fi

started_at="$(date +%s)"
next_heartbeat=30

"$@" &
command_pid=$!

forward_signal() {
  kill -TERM "$command_pid" 2>/dev/null || true
}
trap forward_signal INT TERM

while kill -0 "$command_pid" 2>/dev/null; do
  current_time="$(date +%s)"
  elapsed=$((current_time - started_at))
  if ((elapsed >= timeout_seconds)); then
    echo "[$label] timed out after ${timeout_seconds}s" >&2
    kill -TERM "$command_pid" 2>/dev/null || true
    sleep 2
    kill -KILL "$command_pid" 2>/dev/null || true
    wait "$command_pid" 2>/dev/null || true
    exit 124
  fi
  if ((elapsed >= next_heartbeat)); then
    echo "[$label] heartbeat: ${elapsed}s elapsed"
    next_heartbeat=$((next_heartbeat + 30))
  fi
  sleep 2
done

wait "$command_pid"
