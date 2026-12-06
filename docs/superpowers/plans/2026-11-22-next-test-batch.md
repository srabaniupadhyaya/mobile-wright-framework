# Next Test Batch: Add Member, Expense Suggestions, About, Expenses

> **Status (6 Dec): mostly done.** Batches 0-3 landed (warm-up fixture, Add Member,
> About, suggestions). Batch 4 landed apart from custom splits: expense edit,
> delete and invalid input are covered and the settlement breakdown is still
> open. Custom Amount/Percentage splits wait on app issue #201 (stable `testID`s).
> Batch 5 and the Edit Group / remove-member items are next; see
> `docs/TEST_PLAN.md` §5 for the live list. The text below is the original
> draft, kept for history. Facts in it come from
> the app repo's release notes (`navindalmia/expense-manager`), the open issues,
> and what the existing suite has observed. Anything marked **(unknown)** has
> not been seen on a device yet and must be explored by hand before a test is
> written (see `docs/TEST_PLAN.md` §2: "don't guess at element labels").

**Goal:** cover what changed in the staging app since this suite last had full
coverage (24 Oct to 21 Nov), then finish the group and expense areas that are
still unmapped.

**Spec:** `docs/TEST_PLAN.md` §3 (P1 Expense management, P2 cross-cutting) and
§5 (next steps).

## What changed in the app (staging release notes)

| Date | Commit | Change | Issue | Test coverage today |
|---|---|---|---|---|
| 31 Oct | `834cc4a` | Home member count refreshes after adding/removing a member | #143 | none |
| 31 Oct | `99f7dc1` | Add Member "Add" tap no longer triggers WhatsApp Share | #144 | none |
| 1 Nov | `c0c6c42` | Create Group Cancel always leaves the screen | #142 | covered (`cancel creates nothing`) |
| 4 Nov | `f16a6fa` | "What's new" section on the About screen | n/a | none |
| 21 Nov | `b630800` | Expense suggestions fill title/category/label/theme; typing pause no longer moves focus to Amount | n/a (PR #180) | none |

Delivery is OTA: the installed APK (runtime 1.0.0) fetches new JS on launch, so
the app under test can change between runs without a reinstall. The banner
("upd <sha> <date>") shows which version is running.

## Prerequisites (Batch 0)

1. **Confirm the app version on the emulator.** Launch, read the banner, and
   confirm it is `b630800` (21 Nov). The 24 Oct and 1 Nov versions were both seen
   earlier. If it has not updated, find out why before writing tests.
2. **APK decision (open).** The link sent on 22 Nov was the production package
   (`com.navindalmia.expensemanager`), not staging. Either get a staging-profile
   artifact link or stay on the current staging APK, which already receives OTA
   updates. `bundleId` must match whatever is installed.
3. **Backend warm-up.** The free-tier backend sleeps after ~15 minutes idle and
   takes ~73s on its first request. Add a warm-up request in global setup so the
   first test of a run does not time out. (Lesson 9 in `TEST_PLAN.md` §4.)
4. **Emulator health check** before a run (`restart-emulator` skill when the
   driver drops connections in bulk).

## Exploration checklist (manual, before any new test)

Dump each screen with `uiautomator` and record test IDs, labels and error copy
in `TEST_PLAN.md` §2. Already mapped: Login, Signup, Home, Create Group, the
Add Members step, and the Success alert.

- [ ] Add Member: valid registered email, unregistered email, duplicate member,
  invalid email format, remove member, WhatsApp share button behavior
- [ ] Home card after adding a member (member count text)
- [ ] Open a group (card tap): group detail, expense list, empty state, totals
- [ ] Add Expense: fields, suggestions dropdown, split options, validation
- [ ] Expense detail / edit / delete
- [ ] Edit Group (`edit-group-button-<id>`)
- [ ] ⋮ menu items: About ("What's new"), Themes, Labels
- [ ] Settle up / who owes whom (if present)

## Batches, in priority order

### Batch 1: Add Member (regression for #143, #144)

Highest risk: two recent fixes, no coverage, and the flow touches membership
and counts. Known test IDs: `add-member-email-input`, `add-member-add-button`,
`add-member-members-scroll`, `add-member-remove-button-<id>`,
`add-member-whatsapp-share-button`, `add-member-close-button`.

- [ ] Add a registered user by email: they appear under "Group Members (2)"
- [ ] After closing and returning Home, the group card reads "2 members" (#143)
- [ ] Tapping Add does not open the WhatsApp share sheet (#144)
- [ ] Remove a member: list and Home count both drop back
- [ ] Add an unregistered / invalid / duplicate email: error copy **(unknown)**

Needs: a second registered user. Create it through the UI in the test, or seed
it through the API (see Infrastructure). New page object: `AddMembersPage`.

### Batch 2: Expense suggestions (regression for #180)

Requires Add Expense to be mapped first. Per the release's "What to check":

- [ ] Typing a few letters of a title and pausing shows suggestions under the
  Title; the cursor stays in the Title and typing continues
- [ ] Tapping a suggestion fills title, category, amount and members; label and
  theme fill in when the past expense had them
- [ ] The cursor ends at the end of the Title (assertable only if the driver
  exposes focus **(unknown)**)

Needs: a past expense to suggest from, so a prior "add expense" in the same
test. New page objects: `GroupDetailPage`, `ExpensePage`.

### Batch 3: About screen "What's new"

- [ ] ⋮ menu → About opens; "What's new" is present and lists release notes
- [ ] The latest entry matches the running build (assert against the banner,
  not a hard-coded string, so it survives OTA updates)
- [ ] Themes and Labels open and close (smoke; behavior **(unknown)**)

### Batch 4: Expense CRUD (carried over from `TEST_PLAN.md`)

- [ ] Add, edit, delete an expense; totals update
- [ ] Invalid amount (zero, negative, non-numeric)
- [ ] Open each of two groups and see the right expenses

Scope depends on exploration; split further once the screens are mapped.

### Batch 5: Group and session leftovers

- [ ] Edit Group (name, currency, theme)
- [ ] Description 500-char cap (confirmed by hand, not automated: one long
  `fill()` drops the driver; needs chunked typing or another input route)
- [ ] Session persistence across app kill / relaunch (a product question first)
- [ ] Remaining password rules (uppercase, digit) beyond length and special char

## Known app issues: tests that document current behavior

Open issues filed from this suite: **#169** (errors are native alerts in some
cases, inline in others; only the first failing field is reported) and **#170**
(the "Group created!" alert appears only after Close). Our tests assert the
current behavior. If the team changes it, update `tests/ui-strings.ts` and the
page objects, not each test, and expect `signup-errors` and `create-group` to
need a pass. Issue **#142** (Cancel does nothing) looks fixed in `c0c6c42`; the
existing cancel test passes.

## Infrastructure to land alongside

- Backend warm-up in global setup (Batch 0)
- API-seeded users and groups so non-auth tests skip a ~30s UI signup. Needs
  the app's endpoints and a token, so inspect network calls first.
- Keep `fill()` input short (driver drops on very long input)
- Flake budget: about 1 in 12 tests failed intermittently in the last full
  runs with driver or emulator errors, not app errors. Investigate if that
  rises; do not add blind retries.
- Update `TEST_PLAN.md` (app map, §3 checkboxes, lessons) as each batch lands

## Suggested order and exit criteria

1. Batch 0 (prerequisites), then the exploration checklist
2. Batch 1 (Add Member), then Batch 3 (About), which is small
3. Batch 2 (suggestions) and Batch 4 (expenses) once Add Expense is mapped
4. Batch 5 as time allows

Done when each batch's tests pass in the full suite on a settled emulator
(twice in a row), `tsc --noEmit` is clean, and `TEST_PLAN.md` is updated.
