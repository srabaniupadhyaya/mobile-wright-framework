// Manage Categories (#226): rename, disable, enable, and the read-only built-ins. Categories are created from the expense form,
// so every test makes one there first. Names carry a random word because the
// account is shared and the names stay on it (TEST_PLAN lesson 21).
import { test } from './fixtures.js';
import { UI } from './ui-strings.js';

test.use({ reuseAccount: true });

function word() {
  let w = '';
  for (let i = 0; i < 8; i++) w += 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)];
  return w;
}

test('a category made on the expense form is renamed on Manage Categories, built-ins stay read-only', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
  managePage,
}, testInfo) => {
  testInfo.setTimeout(240_000);
  const own = `Padel ${word()}`;
  const renamed = `Tennis ${word()}`;

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.fillForm({ title: `Court ${word()}`, amount: '20' });
  await expensePage.addCategory(own);
  await expensePage.expectCategoryChosen(own);
  await expensePage.save(UI.expense.createdAlert);
  await groupPage.goBackToHome();
  await signedInHome.expectLoaded(90_000);

  await managePage.open('categories');
  await managePage.expectReadOnly('Food');
  await managePage.expectManageable(own);
  await managePage.rename('categories', own, renamed);
  await managePage.expectNoRow(own);
});

test('renaming a category to a built-in name is refused inline', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
  managePage,
}, testInfo) => {
  testInfo.setTimeout(240_000);
  const own = `Padel ${word()}`;

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.fillForm({ title: `Court ${word()}`, amount: '20' });
  await expensePage.addCategory(own);
  await expensePage.expectCategoryChosen(own);
  await expensePage.save(UI.expense.createdAlert);
  await groupPage.goBackToHome();
  await signedInHome.expectLoaded(90_000);

  await managePage.open('categories');
  await managePage.startRename(own);
  await managePage.fillRename('categories', 'Food');
  await managePage.saveRename('categories');
  await managePage.expectRenameError('categories');
  await managePage.cancelRename('categories');
  await managePage.expectRow(own);
});

test('a category can be disabled and enabled again', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
  managePage,
}, testInfo) => {
  testInfo.setTimeout(240_000);
  const own = `Padel ${word()}`;

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.fillForm({ title: `Court ${word()}`, amount: '20' });
  await expensePage.addCategory(own);
  await expensePage.expectCategoryChosen(own);
  await expensePage.save(UI.expense.createdAlert);
  await groupPage.goBackToHome();
  await signedInHome.expectLoaded(90_000);

  await managePage.open('categories');
  await managePage.disable(own);
  await managePage.expectDisabledTagShown(true);
  await managePage.enable(own);
  await managePage.expectDisabledTagShown(false);
});

test('typing a built-in category name selects the built-in instead of making a twin (#222)', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
}, testInfo) => {
  testInfo.setTimeout(240_000);

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.fillForm({ title: `Court ${word()}`, amount: '20' });
  await expensePage.addCategory(' food ');
  await expensePage.expectCategoryChosen('Food');
});
