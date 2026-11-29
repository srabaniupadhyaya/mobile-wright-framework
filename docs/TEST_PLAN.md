# Expense Manager — Test Plan

A guide for writing the next set of automated tests against the Expense
Manager Android app using mobilewright. Written for someone new to both
mobile testing and mobilewright — start with the primer below if the test
code in `tests/` looks unfamiliar.

See `docs/PLAN.md` for how the environment (emulator, SDK, `mobilewright.config.ts`)
was originally set up — that doc is a historical setup log. This one is about
what to test next and how.

---

## 1. Mobilewright primer

Mobilewright is a Playwright-style framework, but for native mobile apps
instead of browsers. If you've never used Playwright either, the concepts to
know are:

- **`screen`** — the fixture every test gets, representing the current app
  UI. You query it for elements and act on them.
- **Locators** — you don't grab elements by pixel coordinates. You describe
  *what* you want:
  - `screen.getByText('Expense Groups')` — matches by visible text.
  - `screen.getByLabel('Logout')` — matches by accessibility label
    (Android's `content-desc`).
  - `screen.getByPlaceholder('John Doe')` — matches a text input by its
    placeholder/hint text.
  - `screen.getByTestId('submit-button')` — matches an explicit test
    ID/element ID the app exposes (Android `resource-id` /
    React Native `testID`). **Prefer this over placeholder/label for form
    fields and buttons when the app provides one** — it's the most robust
    against copy changes and doesn't rely on any single rendered string.
    The signup/login form inputs (`name-input`, `email-input`,
    `password-input`, `submit-button`) all have these; the current tests
    use `getByTestId` for them.
  - Locators are lazy — building one doesn't search the screen yet. Actions
    (`.tap()`, `.fill()`) and assertions do.
- **Actions**: `.tap()`, `.fill(text)`, `.clear()`. These auto-wait for the
  element to become visible/enabled before acting, and auto-retry briefly if
  the layout is still settling — you rarely need manual `sleep`s.
- **Assertions**: `await expect(locator).toBeVisible()`,
  `.not.toBeVisible()`, `.toHaveText(...)`, etc. — these retry for up to the
  test timeout (30s by default here, see `mobilewright.config.ts`) before
  failing, so don't wrap them in extra retry loops yourself.
- **`.first()` / `.nth(i)`** — when a query matches more than one element
  (e.g. `getByText('Create Account')` matches both a screen heading and a
  button's label), disambiguate with these instead of making the text more
  specific than it needs to be.
- **Fixtures**: `test('name', async ({ screen, device }) => { ... })`.
  `device` gives you lower-level access (screenshots, `pressButton`,
  orientation) when a locator-level action isn't enough.

**Running tests:**
```
npm test                    # mobilewright test — runs everything in tests/
npx mobilewright test tests/logout.test.ts   # a single file
npm run test:report         # runs, then serves an HTML report with
npm run report              #   screenshots/traces per test (open separately)
```

**Test data isolation:** each test should create its own fresh
account/data rather than depending on state left by another test or a
previous run. `tests/helpers.ts` has `randomTestUser()` for this, plus
`ensureLoggedOut(screen)`, since the app persists auth state across
launches and there's no automatic reset between tests otherwise. Both are
wired into the fixtures (see below): the `user` fixture gives each test a
fresh account, and the auto `startLoggedOut` fixture calls `ensureLoggedOut`
before every test, so tests don't call either by hand.
Between full local runs, `adb shell pm clear com.navindalmia.expensemanager.staging`
wipes the app entirely — use this if a test fails and you suspect stale
state (e.g. a leftover group) that `ensureLoggedOut` alone won't fix.

**Page objects:** each app screen has one class in `tests/pages/`
(`LoginPage`, `SignupPage`, `HomePage`). A page class owns that screen's
locators and its workarounds (dismissing the keyboard before submit, the
settle delay after logout), and exposes intent-level methods such as
`signup.signUp(user)` or `home.logOut()`. Tests call those methods and
don't use `screen.getBy*` directly. A new screen gets a new page class.

**Fixtures:** `tests/fixtures.ts` extends `@mobilewright/test`'s `test`
(a Playwright `TestType`, so `test.extend` works) with `loginPage`,
`signupPage`, `homePage`, a fresh `user` per test, and an auto fixture
`startLoggedOut` that runs `ensureLoggedOut` before every test. Tests import
`test` from `./fixtures.js` and destructure what they need. A new page
class gets a fixture entry there.

**If every test suddenly fails at its first assertion:** check the
emulator's actual display before suspecting the tests. After a snapshot
restore the app can be alive (`uiautomator` sees it) while the screen is
black and the driver's `screen.viewTree()` shows only system UI. A plain
restart didn't fix it; a cold boot (`emulator -avd Pixel_10_Pro_XL
-no-snapshot-load`) did.

---

## 2. App map (what's been verified so far)

Confirmed by walking the app manually and via the existing tests
(`tests/signup.test.ts`, `tests/logout.test.ts`):

| Screen | Key elements | Notes |
|---|---|---|
| **Login** | `getByTestId`: `email-input`, `password-input`, `submit-button`; `getByLabel('Signup')` link | Heading text: "Expense Manager" / "Welcome Back". Wrong password shows inline text "Invalid email or password" and stays on Login. |
| **Signup** | `getByTestId`: `name-input`, `email-input`, `password-input`, `submit-button` (labeled "Create Account"); `getByLabel('Login')` link | Full name only accepts letters/spaces/hyphens/apostrophes — reject digits. Submit tap must happen after the keyboard is dismissed (see §4). Duplicate email shows inline "Unable to create account. Please try another email." Field validation instead opens a native alert titled "Validation" with an "OK" button, reporting only the first failing field: "Email is required" (all empty), "Please enter a valid email", "Password must be at least 8 characters". The alert must be dismissed before the screen can be used again. All strings live in `tests/ui-strings.ts`. |
| **Home (Expense Groups)** | `getByTestId`: `home-screen`, `home-menu-button` (the ⋮ overflow menu, label "Menu"), `staging-banner`, `add-group-button` (label "Create new group"), `groups-flat-list`, `empty-state`, `create-group-button` (label "Create a new group"). Menu items: About, Themes, Labels, **Logout** | Reached after signup/login. **Staging build:** header reads "Expense Groups • STAGING" as one text element (so exact `getByText('Expense Groups')` no longer matches — use `home-screen`), and Logout is only reachable through the ⋮ menu. A STAGING banner ("test data only") sits under the header. |
| **Create Group** | `getByTestId`: `group-name-input`, `group-description-input` (counter text "n/500"), `currency-<CODE>` radios (AUD CAD CHF CNY EUR GBP HKD INR JPY NZD SEK SGD USD; GBP default), `group-theme-picker-button` (optional), `cancel-button`, `create-button` | Empty name shows inline "Group name is required". Create opens an **Add Members** step (`add-member-email-input`, `add-member-add-button`, `add-member-close-button`, share via WhatsApp); closing it raises a native "Success / Group created!" alert; OK lands on Home, where the group card shows name, currency, "0 expenses • 1 members". Card ids are numeric (`group-card-<id>`), so find a group by its name. |

**Not yet explored — needs a manual walkthrough before writing tests:**
- Opening a created group (expense list within a group, empty state, totals)
- Adding/editing/deleting an individual expense
- Splitting an expense between members / who-owes-who ("settle up")
- Inviting or managing group members
- Editing or deleting a group
- Any account/profile screen, password reset, or email verification flow
  (the API response includes a `requireEmailVerification` flag — worth
  checking what UI that drives)

Do this exploration once, screenshot each screen (`await
screen.screenshot()`, write to a PNG, inspect it), and fill in this table
before writing the next batch of tests — don't guess at element labels.

---

## 3. Proposed test coverage, in priority order

### P0 — Auth (mostly done)
- [x] Sign up with a new random account (`signup.test.ts`) — also covers
  app launch reaching the Login screen, via `ensureLoggedOut`
- [x] Log out (`logout.test.ts`)
- [x] **Log in** with an existing account (`login.test.ts`: sign up, log
  out, then log back in with the same credentials — verifies the account
  actually persisted server-side, not just the in-session state)
- [x] Login with wrong password shows an error and stays on Login
  (`login-errors.test.ts`)
- [x] Signup with an already-registered email shows an error
  (`signup-errors.test.ts`)
- [x] Signup validation: empty fields, invalid email format, short
  password (`signup-errors.test.ts`, one test per case) — asserts the
  native "Validation" alert text, then dismisses it with OK
- [x] Login with an unregistered email shows the same "Invalid email or
  password" as a wrong password, so the app doesn't reveal which emails
  exist (`login-errors.test.ts`)
- [x] Login validation: empty fields ("Email is required") and email with
  no password ("Password is required"), both native "Validation" alerts
  (`login-errors.test.ts`)
- [x] Signup name with digits shows the inline "Name can only contain
  letters, spaces, hyphens, and apostrophes" (`signup-errors.test.ts`)
- [ ] Signup password rules beyond length: a special character is required
  ("Password must contain special character (!@#$%^&*)"), found while
  probing; other rules (uppercase, digit) not yet checked

### P1 — Group management
- [x] Create a group with just the required Group Name; verify it appears
  in the home list (`create-group.test.ts`; default currency GBP shown)
- [x] Create a group with description + non-default currency (JPY); the
  card shows the currency. The description isn't shown on the card, so
  only the currency is asserted (`create-group.test.ts`)
- [x] Group Name is required — inline "Group name is required"
  (`create-group.test.ts`)
- [x] Cancel creates nothing; new-account empty state; description counter
  tracks input (`create-group.test.ts`)
- [x] Two groups both list (opening each is not covered: group detail is
  still unmapped)
- [ ] Description 500-char cap: confirmed by hand (typing 520 characters
  stops at "500/500"), **not automated** — one `fill()` of 500+ characters
  drops the driver's WebSocket. Needs a driver-friendly way to enter long
  text (e.g. chunked typing) before it can be a test.

### P1 — Expense management (pending exploration, see §2)
- [ ] Add an expense to a group with an amount/description; verify it
  appears in the group's expense list and any running total updates
- [ ] Edit an existing expense
- [ ] Delete an expense
- [ ] Add an expense with invalid amount (negative, zero, non-numeric) —
  verify validation

### P2 — Cross-cutting / edge cases
- [ ] Session persistence: log in, kill and relaunch the app
  (`device.terminateApp()` / relaunch — check what `@mobilewright/test`'s
  `autoAppLaunch` does here), confirm still logged in (or confirm it
  requires re-login, whichever is the intended behavior — this is worth
  clarifying as a product question, not assuming)
- [ ] Logout actually clears session: after logout, relaunch and confirm
  Login screen appears, not Home
- [ ] Empty states render correctly: brand-new account's Home screen,
  a group with zero expenses

### P3 — Non-functional (lower priority, do once the above is stable)
- [ ] Screen rotation doesn't break layout mid-flow (if the app supports
  landscape at all — check first)
- [ ] Basic performance sanity: signup/login complete within a reasonable
  time when the backend is warm (see §4 re: cold starts)

---

## 4. Lessons learned this session — read before writing new tests

These are real issues hit while building the existing three tests. Avoid
repeating the investigation:

1. **A tap right after `.fill()` can get eaten by the keyboard.** On this
   app, tapping a submit button while the on-screen keyboard is still open
   sometimes just dismisses the keyboard instead of registering the tap on
   the button underneath. Pattern used in `signup.test.ts`: tap a harmless
   non-interactive element (e.g. the screen heading) first to close the
   keyboard, *then* tap the real button.

2. **Don't assert on the absence of ambiguous text.** The original signup
   test asserted `getByText('Create Account')` became *not* visible after
   submit — but that text matches both the screen heading and (transiently)
   the submit button's own label, so the assertion was weak and masked a
   real bug for a while. Prefer asserting the presence of something that
   only exists on the *destination* screen (e.g. `"Expense Groups"` after
   signup succeeds).

3. **Random test data needs to respect field validation.** The original
   `randomString()` helper mixed letters and digits and used it for the
   name field too — but the name field rejects digits, so ~most runs failed
   signup validation silently. `tests/helpers.ts` now uses a letters-only
   generator for anything that becomes a "name". Check each field's actual
   validation rules before generating random data for it.

4. **The backend can cold-start.** The API
   (`expense-manager-udoo.onrender.com`) is hosted on a free tier that
   sleeps after inactivity; the first request after a while can take much
   longer than the test timeout, which looks exactly like a hung UI (a
   permanent loading spinner). If a test fails this way after a period of
   no activity, retry before assuming it's a real regression — but also
   don't wave away *every* timeout as this cause without checking.

5. **`WebSocket connection closed` isn't always infra flake — check for a
   navigation trigger first.** This looked identical to a random driver
   disconnect for a while, but it turned out reproducible: tapping Logout
   causes the app's navigation reset to briefly drop the mobilewright
   driver's WebSocket connection to the device (the app itself lands on
   the Login screen fine — it's purely the driver reconnecting). The fix
   in `logout.test.ts` is a settle delay after the Logout tap plus a bumped
   test timeout, not a retry. If you hit this error after a *different*
   navigation/state transition, check whether it's reproducible in
   isolation before assuming it's the same known cause or unrelated infra
   flake — don't paper over it with a blind retry.

6. **`nodenext` module resolution needs explicit `.js` extensions** on
   relative imports even in `.ts` files (e.g. `from './helpers.js'`, not
   `'./helpers'`) — `tsc --noEmit` will catch this (TS2835) if missed.

7. **Tests target the staging build** (`com.navindalmia.expensemanager.staging`,
   `bundleId` in `mobilewright.config.ts`). Its Home screen differs from
   production: Logout is behind the ⋮ menu and the header text is
   "Expense Groups • STAGING". When all tests fail at their first or second
   assertion after an APK/package change, look at a screenshot of the
   real screen before changing anything else.

8. **Validation errors are native alerts, not inline text**, and an error
   leaves the Signup form half-filled. `ensureLoggedOut` therefore also
   recovers from a lingering Signup screen (taps the Login link), so the
   next test's auto `startLoggedOut` doesn't fail on leftover state.


9. **The backend sleeps after ~15 minutes idle and the first request then
   takes ~73s** (measured; 0.6s once warm). Any gap in test activity
   (e.g. while writing code) can make the next run's first signup time out
   or hang. Check with
   `curl -s -o /dev/null -w "%{time_total}\n" https://expense-manager-udoo.onrender.com/`
   before suspecting the tests. A warm-up request before the run would
   remove this.

10. **The driver drops its connection on very long input and when the
    device is under load.** A single `fill()` of 500+ characters ends in
    `WebSocket connection closed`, even though the app itself handles it
    (the 500-char cap was confirmed by hand). Keep `fill()` text short.
    Most other flake seen is the same symptom: when a test fails alone but
    passes in isolation, check backend latency and emulator load first.

11. **On the 21 Nov staging build the Create Group form shrinks around the
    keyboard**, so Cancel and Create collapse to zero height behind it and
    `getByTestId('cancel-button')` finds nothing (bounds like
    `[48,2413][654,2143]`, bottom above top). Close the keyboard first
    (`CreateGroupPage.submit()` and `cancel()` tap the "Group Name *" label).
    When a locator that exists in the dump is "not found", check its bounds.

---

## 5. Suggested next steps, concretely

Done: the P0 auth happy and error paths (`login`, `logout`, `signup`,
`login-errors`, `signup-errors`; 8 tests, all green on the staging build).

1. Finish P0: login with an unregistered email, login with empty fields,
   signup name rejecting digits (see §3).
2. Do the manual exploration in §2 for group detail and add/edit/delete
   expense, screenshot each screen, and fill in the app map. Don't write
   expense tests before this.
3. Add `CreateGroupPage` plus a `signedInHome` fixture (sign up the fresh
   `user` and land on Home) so non-auth tests skip the repeated signup
   boilerplate, then write `tests/create-group.test.ts` for the P1 cases.
4. Once expense screens are mapped, add `ExpensePage`/`GroupDetailPage`
   and `tests/expenses.test.ts`.
5. Consider seeding users/groups through the backend API instead of the
   UI: signup + logout costs ~40s per test, mostly settle delays.
6. The signup test runs at ~28s against the 30s default timeout. Raise
   `testInfo.setTimeout` there, or the default in `mobilewright.config.ts`
   once cold-start behavior (§4.4) is understood; a warm-up request in
   global setup would also help.
