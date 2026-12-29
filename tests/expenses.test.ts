// Expense tests for the Expense Manager app. Groups here have two members
// (the user and an invited address), so an equal split is half of the total.
import { test } from './fixtures.js';

// One signed-in account shared by every test in the run (signup is rate limited).
test.use({ reuseAccount: true });
import { randomGroupName } from './helpers.js';
import { UI } from './ui-strings.js';

test('a new group shows no expenses', async ({
  signedInHome,
  groupWithMember,
  groupPage,
}, testInfo) => {
  testInfo.setTimeout(120_000);

  await signedInHome.openGroup(groupWithMember.name);

  await groupPage.expectLoaded();
  await groupPage.expectGroupName(groupWithMember.name);
  await groupPage.expectEmpty();
});

test('an added expense appears in the list with the totals', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(150_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.expectLoaded();
  await expensePage.createExpense({ title: 'Coffee', amount: '12' }, UI.expense.createdAlert);

  // Equal split between two members: the user's share is half.
  await groupPage.expectLoaded();
  await groupPage.expectExpense('Coffee', 'GBP 12.00', 'GBP 6.00');
  await groupPage.expectSummary('GBP 12.00', 'GBP 6.00', 'Owed GBP 6.00');
});

test('cancelling a new expense creates nothing', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(120_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.fillForm({ title: 'Never saved', amount: '5' });
  await expensePage.cancel();

  await groupPage.expectLoaded();
  await groupPage.expectEmpty();
});

// Regression cover for the 21 Nov staging fix (#180): suggestions appear under
// the Title without stealing focus, and picking one fills the form.
test('an expense title suggestion fills in the form', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(180_000);

  // Suggestions come from all of the account's groups, and the account is shared.
  // This expense stays on the account, so it must not start with a word that
  // other tests type: with "Coffee xxxx" here, a later test typing "Coffee" was
  // offered it, and its amount "12" ended up appended to the title. So the title
  // starts with a random word that is new on every run, and what the test types
  // is the start of that word, which no other test or run can share.
  // The keyword goes last: the app files a title under Food when it has the
  // whole word "dinner" anywhere in it (backend categoryKeywordDictionary), and
  // under Other otherwise, which would make the category check below meaningless.
  const word = randomGroupName().slice(-8).toLowerCase();
  const title = `${word} dinner`;
  const typed = word.slice(0, 4);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.createExpense({ title, amount: '12' }, UI.expense.createdAlert);

  // A second expense: type a few letters and the earlier one is offered.
  await groupPage.openAddExpense();
  await expensePage.typeTitle(typed);
  await expensePage.expectSuggestion(`${title} — GBP 12`);
  // Typing carried on in the Title instead of jumping to Amount.
  await expensePage.expectTitle(typed);

  await expensePage.pickSuggestion(`${title} — GBP 12`);
  await expensePage.expectTitle(title);
  await expensePage.expectAmount('12');
  // The category is filled from the past expense ("Food" for a dinner).
  await expensePage.expectCategory('Food');
});

test('editing an expense updates the list and the totals', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(180_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.createExpense({ title: 'Coffee', amount: '12' }, UI.expense.createdAlert);
  await groupPage.openExpense('Coffee', 'GBP 12.00', 'GBP 6.00');
  await expensePage.expectTitle('Coffee');
  await expensePage.changeAmountAndSave('20', UI.expense.updatedAlert);

  await groupPage.expectLoaded();
  await groupPage.expectExpense('Coffee', 'GBP 20.00', 'GBP 10.00');
  await groupPage.expectSummary('GBP 20.00', 'GBP 10.00', 'Owed GBP 10.00');
});

test('deleting an expense removes it from the group', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(180_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.createExpense({ title: 'Coffee', amount: '12' }, UI.expense.createdAlert);
  await groupPage.openExpense('Coffee', 'GBP 12.00', 'GBP 6.00');
  await expensePage.deleteExpense('Coffee', true);

  await groupPage.expectLoaded();
  await groupPage.expectEmpty();
});

test('cancelling the delete confirmation keeps the expense', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(180_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.createExpense({ title: 'Coffee', amount: '12' }, UI.expense.createdAlert);
  await groupPage.openExpense('Coffee', 'GBP 12.00', 'GBP 6.00');
  await expensePage.deleteExpense('Coffee', false);
  // Still on the form: Cancel is reachable and the expense is untouched.
  await expensePage.cancelFromBottom();

  await groupPage.expectLoaded();
  await groupPage.expectExpense('Coffee', 'GBP 12.00', 'GBP 6.00');
});

// The app refuses these without creating anything; the copy is in ui-strings.
const invalidExpenses: { name: string; fields: { title?: string; amount?: string }; inline?: string }[] = [
  { name: 'an empty title', fields: { amount: '12' }, inline: UI.expense.titleRequired },
  { name: 'an empty amount', fields: { title: 'Tea' }, inline: UI.expense.amountPositive },
  { name: 'a zero amount', fields: { title: 'Tea', amount: '0' }, inline: UI.expense.amountPositive },
];

for (const { name, fields, inline } of invalidExpenses) {
  test(`an expense with ${name} is refused and creates nothing`, async ({
    signedInHome,
    groupWithMember,
    groupPage,
    expensePage,
  }, testInfo) => {
    testInfo.setTimeout(150_000);

    await signedInHome.openGroup(groupWithMember.name);
    await groupPage.openAddExpense();
    await expensePage.fillForm(fields);
    await expensePage.trySave();
    await expensePage.expectFieldError(inline!);
    await expensePage.cancelFromBottom();

    await groupPage.expectLoaded();
    await groupPage.expectEmpty();
  });
}

// The app drops any Amount input that starts with "-" (EditExpenseScreen and
// CreateExpenseScreen: "Reject negative amounts"), so a negative amount can't be
// entered at all. That is input filtering, not the inline "Amount must be > 0"
// error, and depending on how the text is entered the field ends up empty or
// holding "5". Either way it never holds a minus sign; nothing is saved here.
test('a minus sign cannot be typed into the amount', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(150_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.fillForm({ title: 'Tea', amount: '-5' });
  await expensePage.expectAmountHasNoMinus();
  await expensePage.cancelFromBottom();

  await groupPage.expectLoaded();
  await groupPage.expectEmpty();
});

test('letters in the amount are rejected with an error alert and create nothing', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(150_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.fillForm({ title: 'Tea', amount: 'abc' });
  await expensePage.trySave();
  await expensePage.expectErrorAlert(UI.expense.rejectedAlert);
  await expensePage.cancelFromBottom();

  await groupPage.expectLoaded();
  await groupPage.expectEmpty();
});

// Staging fix #204 (10 Dec): an expense's label can be set back to "No label".
test("an expense's label can be cleared", async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(240_000);
  // Labels belong to the (shared) account, so use a name no other test uses.
  const label = `Lbl${randomGroupName().slice(-6)}`;

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.fillForm({ title: 'Tea', amount: '5' });
  await expensePage.closeKeyboard();
  await expensePage.addLabel(label);
  await expensePage.expectLabel(label);
  await expensePage.saveScrolled(UI.expense.createdAlert);

  // The label was saved with the expense.
  await groupPage.expectLoaded();
  await groupPage.openExpense('Tea', 'GBP 5.00', 'GBP 2.50');
  await expensePage.expectLabel(label);

  // Choose "No label", save, and reopen: the label is gone.
  await expensePage.clearLabel();
  await expensePage.saveScrolled(UI.expense.updatedAlert);
  await groupPage.expectLoaded();
  await groupPage.openExpense('Tea', 'GBP 5.00', 'GBP 2.50');
  await expensePage.expectLabel(UI.expense.noLabel);
});

// Staging release of 10 Dec (#205): a settled balance is a neutral "GBP 0.00",
// not a red "Owe". An expense paid and used only by the user leaves nothing owed.
test('a settled balance shows a neutral GBP 0.00', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(240_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.fillForm({ title: 'Solo', amount: '30' });
  await expensePage.closeKeyboard();
  await expensePage.excludeFromSplit(groupWithMember.memberEmail.replace(/@.*/, ''));
  await expensePage.saveScrolled(UI.expense.createdAlert);

  await groupPage.expectLoaded();
  // The whole amount is the user's share.
  await groupPage.expectExpense('Solo', 'GBP 30.00', 'GBP 30.00');
  try {
    await groupPage.setSummaryExpanded(false);
    await groupPage.expectSummaryCollapsed('GBP 0.00');
    await groupPage.setSummaryExpanded(true);
    await groupPage.expectSummary('GBP 30.00', 'GBP 30.00', 'GBP 0.00');
  } finally {
    await groupPage.setSummaryExpanded(false);
  }
});
