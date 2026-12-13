#!/bin/bash
# Keeps the render laptop on the latest `main`: run every 2 minutes by launchd
# (`make auto-update-on`). When origin/main has new commits it fast-forwards the checkout and
# restarts the stack (`make down` + `make up`; `make build` + `make install` first when the
# dependencies or the Docker setup changed), but only while no render is queued or running.
# Nothing new: it exits quietly. A restart that failed (Docker not up yet, a busy queue) is tried
# again on the next run until it passes.
#
# The one place in the repo that runs git on its own (agreed with the owner for this laptop).
# Log: ~/Library/Logs/vgen-auto-update.log. Run once by hand: `make auto-update-run`.
set -u

REPO="$(cd "$(dirname "$0")/.." && pwd)"
LOG="${VGEN_AUTO_UPDATE_LOG:-$HOME/Library/Logs/vgen-auto-update.log}"
# Fixed places (not TMPDIR): launchd and a shell must see the same lock.
STATE="${VGEN_AUTO_UPDATE_STATE:-$HOME/Library/Caches/vgen-auto-update}"
LOCK="$STATE/lock"
NOTE="$STATE/note"
# Written after a pull, removed once the stack is back: "<commit> <heavy 0|1>".
PENDING="$STATE/pending-restart"
BRANCH=main
# launchd starts with a bare PATH: docker (OrbStack / Docker Desktop), git, make.
export PATH="$HOME/.orbstack/bin:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"

mkdir -p "$(dirname "$LOG")" "$STATE"
log() { printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >>"$LOG"; }
# Logs a reason to hold an update once per state, not every 2 minutes.
log_once() {
  if [ "$(cat "$NOTE" 2>/dev/null)" != "$1" ]; then
    log "$2"
    echo "$1" >"$NOTE"
  fi
}

# One run at a time (a heavy update can take longer than the interval). A lock whose process is
# gone is left over from a crash.
if ! mkdir "$LOCK" 2>/dev/null; then
  holder="$(cat "$LOCK/pid" 2>/dev/null)"
  if [ -n "$holder" ] && kill -0 "$holder" 2>/dev/null; then exit 0; fi
  rm -f "$LOCK/pid"
  rmdir "$LOCK" 2>/dev/null
  mkdir "$LOCK" 2>/dev/null || exit 0
fi
echo $$ >"$LOCK/pid"
trap 'rm -f "$LOCK/pid"; rmdir "$LOCK" 2>/dev/null' EXIT

cd "$REPO" || { log "error: no repo at $REPO"; exit 1; }

# Exit 0: nothing queued or running. Exit 1: busy, or the API answered in a way that cannot be
# trusted (a slow or failing API may be mid-render). A stack that refuses connections cannot be
# rendering.
queue_idle() {
  local port api status body code total busy=0
  port="$(sed -n 's/^API_HOST_PORT=//p' .env 2>/dev/null | tail -n 1)"
  api="http://localhost:${port:-3800}/api/v1"
  for status in queued rendering; do
    body="$(curl -sf -m 20 "$api/renders?pageSize=1&status=$status")"
    code=$?
    [ "$code" = 7 ] && return 0
    total="$(printf '%s' "$body" | sed -n 's/.*"total":\([0-9][0-9]*\).*/\1/p')"
    if [ "$code" != 0 ] || [ -z "$total" ]; then
      log_once "api-unclear $(date +%Y%m%d%H)" "wait: the API did not answer clearly (curl $code); a render may be running"
      return 1
    fi
    busy=$((busy + total))
  done
  if [ "$busy" -gt 0 ]; then
    log_once "busy $(cat "$PENDING" 2>/dev/null) $(git rev-parse "origin/$BRANCH" 2>/dev/null)" \
      "wait: $busy render(s) queued or running; the update waits for them"
    return 1
  fi
  return 0
}

# --- 1. Pull new commits (if any). ----------------------------------------------------------
if git fetch --quiet origin "$BRANCH" 2>/dev/null; then
  LOCAL="$(git rev-parse HEAD)"
  REMOTE="$(git rev-parse "origin/$BRANCH")"
  CURRENT="$(git rev-parse --abbrev-ref HEAD)"
  if [ "$LOCAL" = "$REMOTE" ]; then
    :
  elif [ "$CURRENT" != "$BRANCH" ]; then
    log_once "branch $REMOTE" "skip: on branch $CURRENT, not $BRANCH"
  elif [ -n "$(git status --porcelain --untracked-files=no)" ]; then
    log_once "dirty $REMOTE" "skip: local changes in the checkout (git status)"
  elif ! git merge-base --is-ancestor "$LOCAL" "$REMOTE"; then
    log_once "diverged $REMOTE" "skip: $BRANCH has local commits, cannot fast-forward"
  elif queue_idle; then
    CHANGED="$(git diff --name-only "$LOCAL" "$REMOTE")"
    log "update: ${LOCAL:0:7} -> ${REMOTE:0:7} ($(git log --oneline "$LOCAL..$REMOTE" | wc -l | tr -d ' ') commit(s))"
    if git merge --ff-only --quiet "origin/$BRANCH" >>"$LOG" 2>&1; then
      # Dependencies or the Docker setup changed: build and install before the stack comes back.
      heavy=0
      if printf '%s\n' "$CHANGED" |
        grep -qE '(^|/)(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.npmrc|docker-compose[^/]*\.ya?ml)$|(^|/)[^/]*Dockerfile[^/]*$|^docker/'; then
        heavy=1
      fi
      # A restart still pending from an earlier pull keeps its build.
      [ "$(cut -d' ' -f2 "$PENDING" 2>/dev/null)" = 1 ] && heavy=1
      echo "$REMOTE $heavy" >"$PENDING"
    else
      log_once "merge $REMOTE" "error: git merge --ff-only failed"
    fi
  fi
else
  log_once "fetch $(date +%Y%m%d)" "error: git fetch failed (network?); retrying every 2 minutes"
fi

# --- 2. Restart the stack after a pull (also a restart that failed before). -----------------
[ -f "$PENDING" ] || exit 0
# Checked again right before the stack goes down: a render queued meanwhile is not cut short.
queue_idle || exit 0

read -r TARGET HEAVY <"$PENDING"
run() {
  log "run: $*"
  if ! "$@" >>"$LOG" 2>&1; then
    log "error: '$*' failed; the restart is tried again in 2 minutes"
    exit 1
  fi
}
run make down
if [ "$HEAVY" = 1 ]; then
  run make build
  # The lockfile from git as it is: an install must not change the checkout (it would block
  # every later update as "local changes").
  run make install PNPM_INSTALL_FLAGS=--frozen-lockfile
fi
run make up
rm -f "$PENDING"
log "done: now at ${TARGET:0:7}"
