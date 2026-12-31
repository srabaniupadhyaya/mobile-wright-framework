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
| **Add Members** (step after Create; also opened from Edit Group via "+ Add or Invite Members") | `getByTestId`: `add-member-email-input`, `add-member-add-button`, `add-member-members-scroll`, `add-member-remove-button-<userId>`, `add-member-whatsapp-share-button`, `add-member-close-button`; heading "Group Members (n)" | **Add** with an email finishes the creation: native "Success / Group created! Members invited." alert, OK lands on Home with the new count ("0 expenses • 2 members"). **Close** instead gives "Group created!" and count 1. An email with **no account is counted as a member at once** (named after its prefix, e.g. "nobody.zzz"); unclear whether that is a pending invite. The creator's own row also has a Remove button. |
| **Edit Group** (Home card → "✏️ Edit Group") | `getByTestId`: `edit-group-name-input`, `edit-group-description-input`, `edit-group-currency-option-<CODE>`, `edit-group-theme-picker-button`, `edit-group-manage-members-button` ("+ Add or Invite Members"), `edit-group-delete-button`, `edit-group-cancel-button`, `edit-group-save-button`; heading "Members (n)" | Lists members with name and email. Cancel/Save/Delete are below the fold (scroll or use Back). Save, Delete and member removal are not yet tested. |
| **Group (expense list)** (Home → tap a card) | `getByTestId`: `expense-list-screen`, `header-title`, `add-expense-button` ("+ Add"), `expenses-flat-list`, `empty-state`, `empty-state-add-button`; `summary-card` (label "Total: GBP 12.00, Your share: GBP 6.00, Balance: owed GBP 6.00"), `expense-item-<id>` (label "Coffee, GBP 12.00, your share: GBP 6.00"), `expense-title-<id>`, `expense-amount-<id>`, `expense-category-<id>` | Summary card says "Tap to see settlement breakdown →" (not yet explored). Each expense card shows "THIS EXPENSE" and "TOTAL TILL NOW" spend and status. |
| **Create Expense** (group → "+ Add") | `getByTestId`: `edit-expense-paid-by-picker-button`, `edit-expense-title-input`, `edit-expense-currency-input`, `edit-expense-amount-input`, `edit-expense-split-type-picker-button` (Equal), `edit-expense-category-picker-button`, `edit-expense-date-picker-button`, `edit-expense-label-picker-button`, `edit-expense-theme-picker-button`, `split-member-toggle-<userId>`, `accordion-section-header-toggle` (Additional Notes), `edit-expense-save-button`, `edit-expense-cancel-button` | Save raises a native "Success / Expense created" alert. Typing in Title shows `edit-expense-title-suggestions` with `edit-expense-title-suggestion-<id>` ("Coffee — GBP 12"); picking one fills title, amount and category (label and theme only if the past expense had them). Category defaulted to "Food" for "Coffee". Save/Cancel sit below the fold and the keyboard covers them: close the keyboard and scroll first. Validation errors not yet explored. |
| **About** (⋮ → About) | `getByTestId`: `about-screen`, `about-app-name` ("Expense Manager (Staging)"), `about-version`, `about-environment` ("Environment: Staging"), `about-build`, `about-update` ("<hash> (<date>)", matches the Home banner), `update-check-button`, `device-diagnostics`, `whats-new-section`, `whats-new-release-0` (+ `-date`) | "What's new" mirrors the latest staging release notes on GitHub. "Check for update" is not tapped by any test (would reload the app). |
| **Manage Categories** (⋮ → Categories, `home-menu-categories`; staging #226) | `manage-categories-list`, `manage-categories-row-<id>`, `manage-categories-edit-<id>`, `-disable-<id>` / `-enable-<id>`, `-disabled-tag-<id>`; buttons also labelled "Edit <name>", "Disable <name>", "Enable <name>"; rename modal `manage-categories-rename-input`, `-rename-save-button`, `-rename-cancel-button`, `-rename-error` | Built-ins are listed read-only (no Edit/Disable). Own categories show "n groups, n expenses". Match rows by name, not id. Categories are created in the expense form: `edit-expense-category-picker-button` > `-add-new-button` > `-create-input` + `-create-submit-button` (also `-filter-input`, `-option-<id>`, `-modal-close-button`). **Typing a built-in name (" food ") selects the built-in, no twin is made.** Renaming to a built-in name shows the inline `-rename-error` (its text is not asserted). Source: `ManageMasterDataScreen.tsx`. |
| **Themes** / **Labels** (⋮ menu: `home-menu-themes`, `home-menu-labels`) | Themes: `manage-themes-list`, `manage-themes-row-<id>` ("Dark mode — 0 groups, 0 expenses"). Labels: `manage-labels-empty-state` | Labels are created from the expense-editing screen. Labels rename works the same way (`manage-labels-rename-*`) but its buttons have **no accessibility labels**, only numeric `manage-labels-edit-<id>` ids, so the test uses the visible "Edit" text on a fresh account. Themes: same layout, not yet automated. |

**Not yet explored — needs a manual walkthrough before writing tests:**
- Editing and deleting an individual expense; expense validation (empty title, zero/negative/non-numeric amount)
- The settlement breakdown behind "Tap to see settlement breakdown →"
- Edit Group Save / Delete, removing a member (including the creator), and what a Remove does to expenses
- What "Check for update" does, and whether a pending invite is a real invite
- Themes and Labels management (create, rename, delete)
- Any account/profile screen, password reset, or email verification flow
  (the API response includes a `requireEmailVerification` flag — worth
  checking what UI that drives)

Dump each screen with `uiautomator` (see the helper pattern in §4) or take a
screenshot (`await screen.screenshot()`), and fill in this table before
writing tests: don't guess at element labels.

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

### P0 — Broken by the 10 Dec staging release (repaired 13 Dec)
Staging `e129a4d` (OTA, banner `01a25e8`, PR #205) redesigned the expense list.
Run on that build (13 Dec): 10 of 14 expense/About tests pass, **4 fail**, all
on the old card label `"<title>, <amount>, your share: <share>"`, which no
longer exists on a collapsed card:
- [x] `an added expense appears in the list with the totals` (`GroupPage.expectExpense`)
- [x] `editing an expense updates the list and the totals` (`GroupPage.openExpense`)
- [x] `deleting an expense removes it from the group` (`openExpense`)
- [x] `cancelling the delete confirmation keeps the expense` (`openExpense`)
- [x] Mapped the new list by hand on `e129a4d` (13 Dec). **Group list screen:**
  - Empty group: `empty-state`, `empty-state-add-button` ("Add First Expense"), `add-expense-button`.
  - Date header: `date-header-<YYYY-MM-DD>` (text `13 Dec 2026`), so it can be found without guessing.
  - Card, collapsed: `expense-item-<id>` with label `"Paid by you, Coffee, GBP 12.00, your share: GBP 6.00"` (note the new "Paid by <name>, " prefix); parts are `expense-title-<id>`, `expense-amount-<id>`, `expense-paid-by-<id>` (`-label-`, `-name-`), `expense-share-row-<id>` / `expense-share-label-<id>` (text `Your share: GBP 6.00`). The ids are numeric (unknown in advance), so find a card by its label.
  - Expand arrow: `expense-toggle-<id>`, label "Show details" / "Hide details" (▾ / ▴). Expanded adds `expense-details-<id>` and `expense-category-<id>` (text "Food"), plus "Spend:" and "Status:" rows.
  - Compact view: `compact-view-switch` (an `android.widget.Switch`). It is **ON by default** (`isChecked: true`) and turning it off sets `isChecked: false`. Still to confirm: that it expands every card at once, and that it persists across a relaunch.
  - Summary, collapsed: `summary-card-collapsed` > `summary-collapsed-row`, toggle `summary-toggle` labelled "Show summary" / "Hide summary", accessibility label `"Show summary. Balance: Owed GBP 6.00"`. The visible text reads "Owed GBP 6.00"; the old accessibility label said "owed" in lower case, so it changed case too.
  - Summary, expanded: `summary-card` with the old label `"Total: GBP 12.00, Your share: GBP 6.00, Balance: Owed GBP 6.00"` (the balance word is now "Owed", capitalised) and "Tap to see settlement breakdown →". Expanding it pushes the Compact switch down the screen.
  - Repaired in `GroupPage` (all 4 pass again on `e129a4d`): `expectExpense` and `openExpense` need the "Paid by <name>, " prefix (payer is "you" for the creator); `expectSummary` taps `summary-toggle` only if `summary-card-collapsed` is showing (the app remembers the choice on the phone, so the state can differ between tests) and expects the capitalised "Owed".
- [ ] Not yet explored on the new list: tapping the card opens the editor (release notes say yes), the arrow not opening it, Compact view expanding all cards, persistence after relaunch, and the zero-balance "GBP 0.00" text.
Tapping the card still opens the editor; a miss-tap on the arrow no longer does.

### P1 — New in the 10 Dec release (#204, #205): cover once the list is mapped
- [x] Expand/collapse one card with its arrow without opening the editor; the
  category and spend/status rows show only when expanded (`expense-list.test.ts`)
- [x] "Compact view" switch collapses/expands every card (`expense-list.test.ts`;
  restored to on afterwards), and it is remembered after the app is
  terminated and relaunched (`expense-list.test.ts`, via `device.terminateApp` /
  `launchApp`; the session persists, so the app returns to Home) It persists on the phone, so a test
  that flips it must put it back or it leaks into later tests
- [x] The summary card shows one balance line; expanding it shows the full
  card (`expense-list.test.ts`). The settlement-breakdown link is not covered
- [x] Expenses are grouped under a day header (`date-header-<YYYY-MM-DD>`)
  (`expense-list.test.ts`). Newest-first ordering across days is not covered
- [x] A settled balance shows a neutral "GBP 0.00" (no red "Owe", no "Even"):
  collapsed label "Show summary. Balance: GBP 0.00", expanded "Total: GBP 30.00,
  Your share: GBP 30.00, Balance: GBP 0.00". Reached by un-ticking the invited
  member from the split, which also covers un-ticking a member (`expenses.test.ts`)
- [x] #204: edit an expense that has a label, choose "No label", save, reopen:
  the label is gone (`expenses.test.ts`). Labels are **not** created on the Labels
  screen (it only lists them: `manage-labels-empty-state`, "Labels are created from
  the expense-editing screen"). Create one from the label picker on the expense
  form: `edit-expense-label-picker-button` > `edit-expense-label-add-new-button` >
  `edit-expense-label-create-input` + `edit-expense-label-create-submit-button`
  (the new label is selected and the picker closes; the button then reads the
  name, or "Select label..." when none). In the picker `edit-expense-label-option-0`
  is "No label", plus `edit-expense-label-filter-input` and
  `edit-expense-label-modal-close-button` ("Done"). "No theme" was not re-tested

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

### P1 — Members (regression for staging fixes #143, #144)
- [x] Inviting a member while creating a group updates the Home member
  count to "2 members" straight away, and Add reaches the "Members invited"
  alert instead of WhatsApp Share (`add-member.test.ts`)
- [x] An invited member is listed in Edit Group with the right count
  (`add-member.test.ts`)
- [ ] Remove a member (in Edit Group / the Add Members modal) and the count
  drops; removing the creator (unclear whether allowed)
- [ ] Edit Group: rename, change currency, Save; Delete Group
- [ ] Invalid / duplicate member email: error copy not yet seen

### P1 — Expense management
- [x] Add an expense to a group; it appears in the list with the right
  amount and share, and the summary card totals update (`expenses.test.ts`)
- [x] A new group shows no expenses; cancelling a new expense creates
  nothing (`expenses.test.ts`)
- [x] Expense title suggestions (staging fix #180): suggestions appear under
  the Title without stealing focus, and picking one fills title, amount and
  category (`expenses.test.ts`)
- [x] Edit an existing expense: tapping a card opens the same form as Add, titled "Edit Expense"; saving raises a native "Expense updated" alert and the list, share and summary recalculate (`expenses.test.ts`)
- [x] Delete an expense: `delete-expense-button` at the bottom of the edit form raises a native "Delete Expense" confirmation (`Are you sure you want to delete "<title>"? This cannot be undone.`, CANCEL / DELETE); confirming returns to the empty group, cancelling keeps the form (`expenses.test.ts`)
- [x] Invalid expense input (`expenses.test.ts`): an empty title shows inline "Title is required"; an empty or zero amount shows inline "Amount must be > 0"; a negative amount cannot be entered, as the app drops input starting with "-" (`Reject negative amounts` in EditExpenseScreen and CreateExpenseScreen), so the field holds no minus sign and nothing is created (the errors sit beside the field at the top of the form, so scroll up to see them); letters in Amount pass the form and are refused by the server with a native "Error / Validation failed. Please check your input." alert (same inline-vs-alert inconsistency as #169). Nothing is created in any case
- [ ] Settlement breakdown behind the summary card
- [ ] Split types other than Equal; changing who is in the split. **Custom Amount/Percentage values are blocked on app issue #201** (stable per-member `testID`s); un-ticking a member can be tested now by label. Explored, not yet automated: the Split Type picker (`edit-expense-split-type-picker-button`) offers Equal, Amount ("Each person's share") and Percentage (`edit-expense-split-type-option-EQUAL|AMOUNT|PERCENTAGE`, `edit-expense-split-type-modal-close-button` "Done"). Each member has `split-member-toggle-<id>`, labelled "Remove <name> from split" / "Add <name> to split" (the name is the user's full name, or the invited email's local part, so target by label rather than the numeric id). Equal shows each share (30 -> 15.00 / 15.00); Amount adds `split-member-amount-input-<id>` pre-filled 15.00; Percentage adds `split-member-percentage-input-<id>` pre-filled 50.00 beside a "%" suffix. Un-ticking the invited member (Equal, amount 30) gives the user 30.00 and the member 0.00; the saved card reads "your share: GBP 30.00" and the summary "Balance: owe GBP 0.00" (status text "Even GBP 0.00"). The per-member input ids are numeric and unknown in advance, so custom Amount/Percentage values need a way to find them (e.g. by order) before they can be tested.

### P1 — About and menu (staging)
- [x] About shows the staging environment, version, "Check for update" and
  a "What's new" section (`about.test.ts`)
- [x] About's "Update" hash matches the hash in the Home banner, read at run
  time so OTA updates don't break it (`about.test.ts`)
- [ ] About "Check for update" (`update-check-button`): tapping it adds
  `update-check-status` reading "You already have the latest update." and the
  app stays on About (seen on `e129a4d`, no reload). Explored, not automated.
  The text depends on the build being current, so assert that a status
  appears, or accept this string only when up to date. The Home banner hash
  (`01a25e8`) and the release-note commit (`e129a4d`) are different strings for
  the same build, so never compare banner to GitHub commit
- [x] Manage Categories: rename, rename to a built-in name refused, disable/enable, built-ins read-only, a built-in name selects the built-in (`manage.test.ts`); Manage Labels rename (`manage-labels.test.ts`)
- [ ] Manage Themes (create from the expense form theme picker, rename, disable); label disable/enable; the emoji hint ("Emojis are not allowed in names."); rename to an existing own name; another member seeing a renamed shared category (needs two accounts)

### P2 — Cross-cutting / edge cases
- [ ] Session persistence: log in, kill and relaunch the app
  (`device.terminateApp()` / relaunch — check what `@mobilewright/test`'s
  `autoAppLaunch` does here), confirm still logged in (or confirm it
  requires re-login, whichever is the intended behavior — this is worth
  clarifying as a product question, not assuming)
- [ ] Logout actually clears session: after logout, relaunch and confirm
  Login screen appears, not Home
- [x] Empty states render correctly: brand-new account's Home screen,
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

12. **Fixture setup runs under the default test timeout, before a test's
    own `testInfo.setTimeout` applies.** A fixture that signs up, creates a
    group and invites a member takes about a minute, so tests using it timed
    out at exactly 60s with `WebSocket connection closed`. Give the fixture
    its own timeout (`groupWithMember: [fn, { timeout: 150_000 }]`) instead of
    raising the global default.

13. **Mapping a screen by hand.** A throwaway probe test signs up, drives to
    the screen and sleeps (`await new Promise(r => setTimeout(r, 420_000))`)
    while you dump it:
    `adb shell uiautomator dump /sdcard/u.xml; adb shell cat /sdcard/u.xml`,
    then read `resource-id` (the `testID`), `content-desc` (the label), `text`
    and `bounds`. Delete the probe afterwards and never run a test while
    poking the device. On Windows Git Bash set `MSYS_NO_PATHCONV=1` so
    `/sdcard/...` isn't rewritten.
14. **Driver quirks found while exploring the expense form.** `fill('')` fails
    with "text is required", so leave a field untouched to keep it empty.
    `getByLabel` takes a string, not a regex. `scrollIntoViewIfNeeded()` only
    scrolls down; to get back to the top of a form (where inline errors sit)
    use `screen.swipe('down')` a few times. Once the form is scrolled to the
    bottom the `Title *` label is off-screen, so close the keyboard with the
    hardware `BACK` button instead of tapping it. A native alert shows up in
    the view tree as `android:id/message` / `button1`, so its text is matched
    with `getByText`.

15. **An OTA release can break tests with no APK change.** The app updates
    itself on launch, so the build under test can change between runs. The
    10 Dec release (#205) reworded every expense card's label and broke four
    tests that matched the composed label. Before resuming work after a gap,
    check the latest release (`gh release list -R navindalmia/expense-manager`)
    and the Home banner hash, then run `about.test.ts` and `expenses.test.ts`
    first. Composed labels (`"<title>, <amount>, your share: …"`, the summary
    card's `"Total: …, Your share: …"`) are the most fragile locators we use;
    prefer a `testID` when the app has one.

16. **The backend rate limits auth, so do not sign up per test.** Since the
    #186 hardening (staging 10 Dec, master 12 Dec) `POST /signup` allows 5
    requests per client IP per hour and `POST /login` 10 per 15 minutes (fixed
    windows, held in the server's memory, so a restart resets them; see
    `backend/src/middlewares/rateLimitMiddleware.ts` in the app repo). Past the
    limit the app shows "Too many requests. Please try again later." and the
    sign-in fixture fails with Home never loading, which looks like a UI bug.
    Tests that only need *a* signed-in user set `test.use({ reuseAccount: true })`:
    one account is signed up per worker and kept (`sharedAccount`,
    `returnToHomeOrLogin`) instead of a new one per test. Auth tests and tests that
    need a brand-new account (empty Home) leave it off. Because the account is
    shared, anything that reads across a user's data (title suggestions come from
    all of the user's groups) must use titles no other test uses.
    **Update, Dec 2026:** the staging service has switched the rate limit off
    (`RATE_LIMIT_DISABLED=true`, the app team's switch for CI/e2e), so tests may
    sign up freely. `reuseAccount` stays because a signup costs ~50s, not
    because of the limit. If Home suddenly never loads after a signup, check for
    "Too many requests" first.

17. **Signup is slow, and the first one after a cold boot can fail.** Signup
    takes ~50s on the free-tier backend (it was ~28s earlier in December, and
    is longer on a cold CI run). Wait for Home with `HomePage.expectLoadedAfterSignup()` (90s limit), not
    a bare `expectLoaded()`. On a cold-booted CI emulator the very first signup
    sometimes shows the inline "Network error. Check your connection." even
    though the emulator can reach the backend (the CI log said so). A test
    that signs up and expects Home uses `signUpToHome` (tests/helpers.ts): it
    polls, taps Create Account again on that exact message (max 2 retries) and
    adds a `signup-network-retry` annotation to the report, so a flake stays
    visible. Error-path tests that expect an error keep the plain `signUp`.

18. **Raise limits, never add sleeps.** A bigger `timeout` on `toBeVisible` or
    `tap` returns as soon as the element is there, so it costs nothing on a
    passing run; a fixed sleep always costs its full length. The only fixed
    delays are the driver-reconnect ones in `HomePage.logOut()` and
    `SignupPage.submit()`. Check a fix helps before adding a wait: several CI
    failures looked like "too slow" and were not (a wrong title, a system dialog,
    a rate limit).

19. **A system dialog can hide the whole app from the driver.** On a freshly
    booted CI emulator, "Pixel Launcher isn't responding" (an Android ANR dialog)
    took focus. The driver then saw only the dialog, so every wait for an app
    screen failed, though the app was fine underneath (the failure screenshot
    shows both). `ensureLoggedOut` and `returnToHomeOrLogin` call
    `dismissNotRespondingDialog` (taps **Wait**) on their slow path, so a
    healthy run pays nothing. Pressing Back is wrong here: from Login or Home it
    leaves the app.

20. **About "What's new" depends on GitHub and can be rate limited.** The release
    notes are fetched from GitHub, which limits requests per IP address, and CI
    runners share addresses. The section then reads "GitHub is limiting requests
    right now…" with a Retry button. `AboutPage.releaseNotesRateLimited()` taps
    Retry up to twice and the test skips (with the reason in the report) if it is
    still limited. Not caused by sharding or by a flaw in the test. A real fix
    belongs in the app (send a token, or cache the list).

21. **Data that stays on the shared account can leak into other tests.** The
    suggestion test in `expenses.test.ts` saved "Coffee xxxx" on the account;
    a later test that typed "Coffee" was then offered it, and the "12" it typed
    for the amount ended up appended to the title ("Coffee tzjc12"), so the card
    it looked for never existed. Anything that stays on the account must start
    with a random word no other test types (the test now uses `<random> dinner`;
    the app files a title under Food when it contains the whole word "dinner").

22. **The Amount field drops input that starts with "-"** (app code: "Reject
    negative amounts", on both create and edit). A negative amount can't be
    entered, and there is no inline error. The test is "a minus sign cannot be
    typed into the amount" (`expectAmountHasNoMinus`).

23. **Reading a CI failure.** The reported duration of a test excludes fixture
    setup, so a test shown as "17s" can have spent 2.5 minutes before it (signup,
    waits). Look at the `final-screen` screenshot first: it showed the cause in
    every CI failure so far (spinner, "Network error", a dialog, a rate-limit
    message, a wrong title). GitHub serves a run's logs only after it ends, so
    don't try to read an in-progress run. Per run: `npm run ci-report` opens the
    merged report; each shard also keeps its own `shard-N` artifact.

24. **A native build is not an OTA update.** After a new APK the banner reads
    "embedded build" (no hash) until the app downloads an update, so
    `about` test 2 ("Update" matches the Home banner) skips: expected, not a
    failure. `/update-apk <link>` installs the APK and offers to update the CI
    `APK_URL` secret; the next CI run tests that build. For a native build,
    expect failures only in screens the build changed.

---

## 5. CI sharding (3 shards, one emulator each)

`mobilewright test --shard N/3` deals out **whole spec files in file order**; it
does not balance by time. Checked with `--list --shard N/3` on 30 Dec 2026
(48 tests). Times are wall time per spec from the full run of that day,
including fixture setup; the manage and manage-labels figures are estimates from
single runs (about 2 min per test), not from a full run.

| Shard | Specs (tests) | Tests | About |
|---|---|---|---|
| 1/3 | about (2), add-member (2), create-group (7), expense-list (5) | 16 | 12 min |
| 2/3 | expenses (14), login-errors (4) | 18 | ~17 min |
| 3/3 | login (1), logout (1), manage (4), manage-labels (1), signup (1), signup-errors (5) | 13 | ~16 min |

Per spec: manage ~8 (est.), manage-labels ~2.3 (est.), expenses 14.5 min, expense-list 5.8, signup-errors 3.2, create-group
3.1, login-errors 2.1, about 1.4, add-member 1.3, login 1.0, logout 0.7,
signup 0.6.

- `expenses.test.ts` alone sets the floor (~15 min), so a 4th shard does not help:
  with 4 the split pairs `expense-list` with `expenses` (~20 min). To go past 3,
  split `expenses.test.ts` into two spec files first.
- Re-run `npx mobilewright test --list --shard N/3` after adding or renaming a
  spec: the assignment shifts with file order.
- Each shard signs up its own shared account (a few extra signups per run).

---

## 6. Suggested next steps, concretely

Done (on the 21 Nov build): P0 auth, P1 group creation, P1 members, expenses
(add, totals, suggestions, cancel, edit, delete, invalid input) and About,
across `login`, `logout`, `signup`, `login-errors`, `signup-errors`,
`create-group`, `add-member`, `expenses` and `about`: 35 tests, with
occasional driver flake (§4.9–4.10). On the 10 Dec build (`e129a4d`) 4 expense
tests broke and were repaired (see "Broken by the 10 Dec staging release"
in §3); the other 31 still passed. Plan for the next batch:
`docs/superpowers/plans/2026-11-22-next-test-batch.md`.

### Pending, in the order I would do them

1. ~~Repair the 4 broken expense tests~~ Done 13 Dec.
2. ~~Cover the 10 Dec changes~~ Done 13 Dec: arrow, Compact switch and its
   persistence, summary card, date header, neutral zero balance, #204. Not
   covered: newest-first ordering across days, the settlement-breakdown link,
   and "No theme". Same screens as step 1, so do
   them in the same exploration pass.
3. **About "Check for update"** (small): tap `update-check-button`, expect
   `update-check-status`.
4. ~~Un-tick a member from the split~~ Done via the settled-balance test.
5. **Batch B: Edit Group** (rename, currency, Save, Delete Group), **remove a
   member**, **invalid/duplicate member email**. Explore first.
6. ~~Categories and Labels rename~~ Done 31 Dec. Left: Themes, label disable/enable. Labels are also
   needed for the #204 test.
7. Settlement breakdown behind the summary card.
8. P2: session persistence across an app kill, and logout clearing the
   session (a product question first).
9. Remaining signup password rules (uppercase, digit).
10. Speed: seed users and groups through the backend API instead of the UI.
    Signup plus group setup costs 45–60s per test.
11. Description 500-char cap needs a driver-friendly way to enter long text.
12. P3: rotation, performance sanity.

### Blocked on the app team
- Custom Amount/Percentage split values: **#201** (stable per-member
  `testID`s, inline error `testID`s). Raised 6 Dec, still open with no
  comments on 13 Dec.
- #169 (inconsistent error display) and #170 (Group created! alert timing):
  tests document current behavior; expect a pass over `signup-errors` and
  `create-group` if they change.
- Also worth raising: the creator having a Remove button, and unregistered
  invitees counting as members.
