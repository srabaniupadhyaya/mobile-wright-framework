# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

An automated UI test suite for the **Expense Manager** Android app
(staging build, `com.navindalmia.expensemanager.staging`), an Expo/EAS-built React Native app,
using [mobilewright](https://mobilewright.dev) — a Playwright-style
framework for native mobile apps (locators, auto-waiting `expect`, test
fixtures) instead of browsers. Tests drive a real Android emulator via
`adb`/`uiautomator`, not a simulator or mocked UI.

There is no application source code in this repo — only the test
framework, the built APK (`apps/demo-app.apk`, gitignored), and docs.

## Commands

```
npm test                                      # run all tests in tests/
npx mobilewright test tests/login.test.ts     # run a single file
npx mobilewright test tests/login.test.ts --reporter html  # HTML report incl. screenshots
npm run test:report                           # run, then generate the HTML report
npm run report                                # serve the last HTML report
npm run ci-report                             # download + serve the latest CI run's report
npm run ci-report -- <run-id>                 # a specific CI run (id is the end of its URL)
npx tsc --noEmit                              # type-check (must pass before every commit)
```

There is no lint script. `npx tsc --noEmit` is the only static check, and
it's load-bearing: `tsconfig.json` uses `"module": "nodenext"`, which means
relative imports must use explicit `.js` extensions even in `.ts` files
(`from './helpers.js'`, not `'./helpers'`) or `tsc` fails with TS2835.

A `PostToolUse` hook (`.claude/settings.json` → `.claude/hooks/typecheck.mjs`)
runs `npx tsc --noEmit` after every Write/Edit of a `.ts` file or
`tsconfig*.json` and hands any errors back. It adds ~2s per edit; an error
right after the first of two related edits can be expected and clears with the
second.

**Diagnostics** (mobilewright's own CLI, not project-specific — useful when
tests fail mysteriously, before suspecting the test code):
```
npx mobilewright doctor      # checks the environment (SDK, emulator, env vars) for problems
npx mobilewright devices     # lists connected devices/emulators mobilewright can see
npx mobilewright install     # installs the mobilewright agent on a connected device
npx mobilewright inspect     # opens the Mobilewright Inspector (browser UI) for live element inspection
```

Device runs are never parallel — locally there is exactly one emulator
(`emulator-5554`, AVD `Pixel_10_Pro_XL`). Never invoke `mobilewright test`
concurrently with another run, and never use `--workers 2` on one emulator
(both workers would drive the same app). CI gets its own emulator per job.

The laptop is short on RAM (~16 GB). Before a long local run, close Chrome and
VS Code, and start the emulator headless (`-no-window -no-audio`, see the
restart-emulator skill); a low-memory kill stops background runs part-way.

## Architecture

**Page Object Model + custom fixtures**, layered as:

- `tests/pages/*.ts` — one class per app screen (`LoginPage`, `SignupPage`,
  `HomePage`, `GroupPage`, `ExpensePage`, ...). Each class owns that screen's locators and any workaround
  needed to interact with it reliably (keyboard dismissal, settle delays),
  and exposes intent-level methods (`signup.signUp(user)`, `home.logOut()`).
  **Tests never call `screen.getBy*` directly** — all locators live in
  page classes. A new screen gets a new page class here.
- `tests/fixtures.ts` — extends `@mobilewright/test`'s `test` (a Playwright
  `TestType`, so `test.extend` works normally) with ready-made fixtures:
  `loginPage`, `signupPage`, `homePage`, a fresh `user` per test
  (`randomTestUser()`), and two **auto** fixtures that run for every test
  with no test opting in:
  - `startLoggedOut` — calls `ensureLoggedOut` before the test body runs,
    since the app persists auth state across launches with no reset
    between tests otherwise.
  - `screenshotAfterEach` — attaches a `final-screen` screenshot after
    every test, pass or fail, for the HTML report. Best-effort: swallows
    errors so a lost driver connection doesn't mask the test's real result.
  All test files import `test` (and `expect`) from `./fixtures.js`, never
  directly from `@mobilewright/test`.
- `tests/helpers.ts` — `randomTestUser()` (respects each field's actual
  validation, e.g. the name field rejects digits) and `ensureLoggedOut()`.
  Page files never import from here or from `fixtures.ts`; the dependency
  only runs one way (helpers/fixtures → pages).
- `tests/ui-strings.ts` — every exact user-facing error string the app
  shows (login/signup errors), observed by hand and centralized here so no
  test hard-codes UI copy. Update this file, not the test, when the app's
  copy changes.
- `mobilewright.config.ts` — `testDir`, `platform: 'android'`, `bundleId`,
  and the default 60s test timeout. Tests that sign up set their own
  (`testInfo.setTimeout(150_000)`), and fixtures that sign up have their own
  fixture `timeout`, because fixture setup counts against the test's budget.
- `.github/` — the CI workflow and its emulator script (see "CI" below).
- `scripts/ci-report.mjs` — behind `npm run ci-report`.

**Why fixtures wrap page objects**: this removes the three-line
"`new LoginPage(screen)` / `new SignupPage(screen)` / `new HomePage(screen)`"
boilerplate every test used to repeat, and centralizes the auto-login-out
and screenshot behavior in one place instead of every test file.

## Environment quirks worth knowing before touching tests

These are hard-won and will waste time again if re-discovered:

- **The app's on-screen keyboard eats the first tap after `fill()`.**
  Tapping the submit button while the keyboard is still open sometimes
  just dismisses the keyboard instead of reaching the button. `SignupPage`
  handles this by pressing the hardware `BACK` button once (reliable
  across emulator instances) rather than tapping a heading — an earlier
  "tap the heading to close the keyboard" approach worked on one emulator
  instance and silently stopped working on another.
- **`WebSocket connection closed` errors aren't always infra flake.**
  Known reproducible triggers: tapping Logout, and closing the keyboard —
  both cause a navigation/layout change that briefly drops the mobilewright
  driver's connection to the device (the app itself is fine). The fix is a
  settle delay (`HomePage.logOut()`, `SignupPage.submit()`) plus a bumped
  `testInfo.setTimeout(...)` on the test, never a blind retry. If a new
  navigation trigger causes this, confirm it's reproducible in isolation
  before assuming it's this same known cause.
- **If every test suddenly fails at its very first assertion**, suspect the
  emulator's display before the tests: after a snapshot restore, the app
  can be alive and focused (`uiautomator`/`dumpsys` see it fine) while the
  screen is actually black and `screen.viewTree()` returns only system-UI
  nodes. A plain restart does not fix this; only a cold boot does
  (`-no-snapshot-load` — see `.claude/skills/restart-emulator/`).
- **The backend can cold-start.** `expense-manager-udoo.onrender.com` is on
  a free tier that sleeps after inactivity; the first request after a
  while can exceed the test timeout, looking exactly like a hung UI. Worth
  checking before assuming a real regression, but don't wave away every
  timeout as this without checking either.
- **Signup is slow (~50s, longer for the first one of a cold CI run).**
  After a signup, wait for Home with `HomePage.expectLoadedAfterSignup()`
  (limit 90s), never a bare `expectLoaded()`. Screens that load from the
  backend (Home, a group's list, an expense card) show a spinner first; their
  page-class waits use generous limits (30s) for that reason.
- **Raise limits, never add sleeps.** A longer `timeout` on `toBeVisible`/`tap`
  returns the moment the element is there, so it costs nothing on a passing
  run. A fixed sleep always costs its full length. The only fixed settle
  delays allowed are the known driver-reconnect ones in `HomePage.logOut()`
  and `SignupPage.submit()`.
- **A driver call can hang far past the test timeout** (seen: a test "taking"
  46 minutes; `RPC call "device.dump.ui" timed out`). CI caps the test step
  with `timeout 55m` so a hang can't consume the whole job.
- **The staging signup/login rate limit** (5 signups per IP per hour, see
  `docs/TEST_PLAN.md` lesson 16) has been switched off on staging, so tests
  may sign up freely. If tests suddenly fail with Home never loading after
  signup, check for a "Too many requests" message first.
- Full name field only accepts letters/spaces/hyphens/apostrophes; email
  and password fields have no such restriction.
- **The Amount field drops input that starts with `-`** (app code: "Reject
  negative amounts"), so a negative amount can't be entered; it is not an
  inline validation error.

## Before calling a failure an app regression

Several "regressions" in this project turned out to be test or environment
problems. Before reporting one:

1. Read the failure's screenshot and error, not just the assertion text. The
   HTML report (`npm run ci-report`) attaches a `final-screen` for each test.
2. Check the app source for the behavior: `navindalmia/expense-manager` is
   public (`gh search code`, `gh api repos/navindalmia/expense-manager/...`).
   A test may rely on how input is entered, not on what the app does.
3. Confirm the build under test: compare the APK's sha256 with the one CI uses
   and read the staging banner (`embedded build` or `upd <hash>`).
4. Rerun the failing test alone before treating it as reproducible.
   `WebSocket connection closed` and first-test-of-the-run timeouts are known
   flakes with known fixes.
5. Say "test out of date" or "cause unknown" unless the app code or its history
   supports "regression".

## CI

`.github/workflows/nightly.yml` runs the whole suite on an emulator on
`ubuntu-latest` (via `.github/scripts/run-on-emulator.sh`):

- **When:** Saturday and Sunday 02:00 UTC (GitHub often starts it hours late),
  or manually from the Actions tab. Don't trigger a second run while one is in
  progress; runs queue behind each other.
- **APK:** downloaded from the `APK_URL` repository **secret** (an EAS
  artifact link). The repo is public, so it is a secret to keep it masked in
  logs. Leave the manual `apk_url` input empty; a typed value is visible. A
  new build means updating the secret (Settings → Secrets and variables →
  Actions).
- **Shards:** the suite runs as 3 parallel jobs, one emulator each (`--shard
  N/3`; the count is the length of `matrix.shard` in the workflow). Specs are
  dealt out whole, in file order, so adding or renaming a spec can move others
  between shards; the current split is in `docs/TEST_PLAN.md` (section 5).
  A manual run with the `tests` input is not sharded (shard 1 runs it).
- **Limits:** the test step is capped at 55 minutes and the job at 75 (per
  shard). A sequential full run took about 36 minutes; with 3 shards the slowest
  shard (`expenses`) takes about 15 minutes of tests.
- **Report:** a `report` job merges the shards' blob reports into the
  `mobilewright-report` artifact (HTML report plus `ci-diagnostics/<shard>/`),
  uploaded even when tests fail and kept 14 days. Each shard also uploads its own
  `shard-N` artifact (its own HTML report, blobs, diagnostics) as a fallback. Open
  it with `npm run ci-report`: it downloads and serves it locally, keeps each
  run in `ci-reports/<run-id>/` (gitignored), and deletes saved runs older than
  30 days on every run (`--no-prune` to skip).
- **Run logs** of a public repo are readable by anyone. Don't print secrets in
  steps.

## Project-specific skills

- `.claude/skills/restart-emulator/` — cold-boots the emulator and
  verifies the screen actually renders (not just that it booted). Prefer
  this over restarting manually; it encodes the black-screen fix above.
- `.claude/skills/update-apk/` — fetches a new EAS build artifact, verifies
  the package name and hash, and reinstalls it, without ever overwriting
  the current APK before validating the new one.

## Docs

- `docs/TEST_PLAN.md` — the living app map (verified screens/elements),
  prioritized test coverage backlog, and a numbered lessons-learned list.
  Read this before writing new tests; update it (app map + lessons) after
  discovering new UI behavior or environment quirks.
- `docs/PLAN.md` — historical log of the initial environment setup
  (SDK, AVD, `mobilewright.config.ts`). Not a live doc.
- `docs/superpowers/plans/` — dated implementation plans for specific
  batches of test work, executed task-by-task per the `superpowers`
  skill set.
