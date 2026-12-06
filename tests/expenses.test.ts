// Expense tests for the Expense Manager app. Groups here have two members
// (the user and an invited address), so an equal split is half of the total.
import { test } from './fixtures.js';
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
  await groupPage.expectSummary('GBP 12.00', 'GBP 6.00', 'owed GBP 6.00');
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

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.createExpense({ title: 'Coffee', amount: '12' }, UI.expense.createdAlert);

  // A second expense: type a few letters and the earlier one is offered.
  await groupPage.openAddExpense();
  await expensePage.typeTitle('Cof');
  await expensePage.expectSuggestion('Coffee — GBP 12');
  // Typing carried on in the Title instead of jumping to Amount.
  await expensePage.expectTitle('Cof');

  await expensePage.pickSuggestion('Coffee — GBP 12');
  await expensePage.expectTitle('Coffee');
  await expensePage.expectAmount('12');
  // The category is filled from the past expense ("Food" for a coffee).
  await expensePage.expectCategory('Food');
});
