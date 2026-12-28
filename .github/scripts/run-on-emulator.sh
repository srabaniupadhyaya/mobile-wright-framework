#!/usr/bin/env bash
# Runs inside the emulator (called by android-emulator-runner). Lines of the
# action's `script:` run as separate shells, so the logic lives here instead.
set -u
PKG=com.navindalmia.expensemanager.staging
mkdir -p ci-diagnostics

adb install -r apps/demo-app.apk
npx mobilewright install
npx mobilewright doctor || true

# --- Smoke gate: prove the app actually renders before burning 40 min on 42 tests.
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 45
adb exec-out screencap -p > ci-diagnostics/after-launch.png
adb shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp" > ci-diagnostics/focus.txt
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
adb pull /sdcard/ui.xml ci-diagnostics/ui.xml >/dev/null 2>&1
adb logcat -d > ci-diagnostics/logcat.txt
adb shell getprop ro.product.cpu.abi > ci-diagnostics/abi.txt
cat ci-diagnostics/focus.txt
adb shell am force-stop "$PKG"

# --- Real run, capped so a hang costs minutes, not the whole job.
timeout 55m npx mobilewright test --reporter list,html
status=$?
adb logcat -d > ci-diagnostics/logcat-after-tests.txt
exit $status
