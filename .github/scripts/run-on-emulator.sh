#!/usr/bin/env bash
# Runs inside the emulator (called by android-emulator-runner). Lines of the
# action's `script:` run as separate shells, so the logic lives here instead.
set -u
PKG=com.navindalmia.expensemanager.staging
mkdir -p ci-diagnostics

# SHARD / SHARD_TOTAL come from the workflow matrix. A run narrowed to some files
# (TESTS) is not sharded: shard 1 runs them, the other shards have nothing to do.
if [ -n "${TESTS:-}" ] && [ "${SHARD:-1}" != "1" ]; then
  echo "tests filter set: shard ${SHARD} has nothing to run"
  exit 0
fi

BACKEND_HOST=expense-manager-udoo.onrender.com

adb install -r apps/demo-app.apk
npx mobilewright install
npx mobilewright doctor || true

# --- Network gate. Right after a cold boot the emulator's own network can lag
# the runner's, and the first signup of the run then fails with "Network error.
# Check your connection." (the only thing that ever failed the first test).
# Poll until the emulator can open a connection to the backend; this returns on
# the first success, so a ready emulator costs nothing. Never fails the job: it
# logs what it found and the tests decide.
adb shell 'command -v nc ping' > ci-diagnostics/net-tools.txt 2>&1
net_ready=no
for i in $(seq 1 24); do
  if adb shell "echo | nc -w 5 $BACKEND_HOST 443" >/dev/null 2>&1 \
     || adb shell "ping -c 1 -W 3 $BACKEND_HOST" >/dev/null 2>&1; then
    net_ready=yes
    break
  fi
  sleep 5   # poll interval, not a settle delay: at most 24 tries
done
echo "emulator network to backend ready: $net_ready (after $i tries)" | tee ci-diagnostics/net-ready.txt

# --- Smoke gate: prove the app actually renders before burning 40 min on 42 tests.
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null
# Wait for the staging banner to be on screen (up to ~60s) instead of a fixed sleep.
for i in $(seq 1 20); do
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb shell cat /sdcard/ui.xml 2>/dev/null | grep -q "STAGING" && break
  sleep 3
done
adb exec-out screencap -p > ci-diagnostics/after-launch.png
adb shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp" > ci-diagnostics/focus.txt
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
adb pull /sdcard/ui.xml ci-diagnostics/ui.xml >/dev/null 2>&1
adb logcat -d > ci-diagnostics/logcat.txt
adb shell getprop ro.product.cpu.abi > ci-diagnostics/abi.txt
cat ci-diagnostics/focus.txt
adb shell am force-stop "$PKG"

# --- Real run, capped so a hang costs minutes, not the whole job.
# TESTS (the workflow's optional "tests" input) narrows the run to some files;
# empty means everything. Anything starting with "-" is refused so the input
# can only name tests, never pass flags.
read -ra filters <<< "${TESTS:-}"
for f in ${filters[@]+"${filters[@]}"}; do
  case "$f" in -*) echo "Refusing test filter starting with '-': $f"; exit 2 ;; esac
done
echo "test filter: ${TESTS:-<all tests>}"
# The blob reporter is what the workflow's `report` job merges; html stays as a
# per-shard fallback.
shard_args=()
if [ -z "${TESTS:-}" ] && [ -n "${SHARD:-}" ] && [ -n "${SHARD_TOTAL:-}" ]; then
  shard_args=(--shard "${SHARD}/${SHARD_TOTAL}")
fi
echo "shard: ${shard_args[*]:-<none>}"
timeout 55m npx mobilewright test ${filters[@]+"${filters[@]}"} ${shard_args[@]+"${shard_args[@]}"} --reporter list,html,blob
status=$?
adb logcat -d > ci-diagnostics/logcat-after-tests.txt
exit $status
