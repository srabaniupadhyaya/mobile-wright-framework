// Expense list display tests (staging release of 10 Dec, #205): collapsible
// cards, the Compact view switch, the collapsed summary card and day headers.
import { test } from './fixtures.js';

// One signed-in account shared by every test in the run (signup is rate limited).
test.use({ reuseAccount: true });
import { UI } from './ui-strings.js';
import { expect } from '@mobilewright/test';

/** Today as YYYY-MM-DD in the local time zone, the format of the date-header ids. */
function todayIso() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

test('an expense card expands and collapses with its arrow, without opening the editor', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(180_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.createExpense({ title: 'Coffee', amount: '12' }, UI.expense.createdAlert);
  await groupPage.expectLoaded();
  await groupPage.setCompactView(true);

  await groupPage.expectCardCollapsed();
  await groupPage.expandFirstCard();
  await groupPage.expectLoaded(); // still the list, not the Edit Expense form
  await groupPage.expectCardExpanded();

  await groupPage.collapseFirstCard();
  await groupPage.expectLoaded();
  await groupPage.expectCardCollapsed();
});

test('the Compact view switch collapses and expands every card', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(240_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.createExpense({ title: 'Coffee', amount: '12' }, UI.expense.createdAlert);
  await groupPage.openAddExpense();
  await expensePage.createExpense({ title: 'Lunch', amount: '20' }, UI.expense.createdAlert);
  await groupPage.expectLoaded();

  try {
    await groupPage.setCompactView(false);
    expect(await groupPage.countCollapsedCards()).toBe(0);
    expect(await groupPage.countExpandedCards()).toBe(2);

    await groupPage.setCompactView(true);
    expect(await groupPage.countExpandedCards()).toBe(0);
    expect(await groupPage.countCollapsedCards()).toBe(2);
  } finally {
    // The choice is remembered on the phone: leave it at the default (on).
    await groupPage.setCompactView(true);
  }
});

test('the summary card shows one balance line and expands to the full card', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(180_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.createExpense({ title: 'Coffee', amount: '12' }, UI.expense.createdAlert);
  await groupPage.expectLoaded();

  try {
    await groupPage.setSummaryExpanded(false);
    await groupPage.expectSummaryCollapsed('Owed GBP 6.00');

    await groupPage.setSummaryExpanded(true);
    await groupPage.expectSummary('GBP 12.00', 'GBP 6.00', 'Owed GBP 6.00');
  } finally {
    // The summary starts collapsed and the app remembers the choice.
    await groupPage.setSummaryExpanded(false);
  }
});

test("an expense is grouped under today's date header", async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(180_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.createExpense({ title: 'Coffee', amount: '12' }, UI.expense.createdAlert);

  await groupPage.expectLoaded();
  await groupPage.expectDateHeader(todayIso());
});

// Release notes: "The choice is remembered on this phone."
test('the Compact view choice is remembered after the app restarts', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
  device,
  bundleId,
}, testInfo) => {
  testInfo.setTimeout(300_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.createExpense({ title: 'Coffee', amount: '12' }, UI.expense.createdAlert);
  await groupPage.expectLoaded();

  try {
    await groupPage.setCompactView(false);

    await device.terminateApp(bundleId!);
    await device.launchApp(bundleId!);

    // The session persists, so the app comes back on Home.
    await signedInHome.expectLoaded();
    await signedInHome.openGroup(groupWithMember.name);
    await groupPage.expectLoaded();
    await groupPage.expectCompactView(false);
  } finally {
    // Back to the default so later tests start from it.
    await groupPage.setCompactView(true);
  }
});
