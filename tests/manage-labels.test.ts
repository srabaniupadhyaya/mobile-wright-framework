// Manage Labels: rename a label made on the expense form. This screen's buttons
// have no accessibility labels and numeric ids, so the test runs on a fresh
// account (no reuseAccount) where the one row's "Edit" text is unambiguous.
import { test } from './fixtures.js';
import { UI } from './ui-strings.js';

function word() {
  let w = '';
  for (let i = 0; i < 8; i++) w += 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)];
  return w;
}

test('a label made on the expense form is renamed on Manage Labels', async ({
  signedInHome,
  groupWithMember,
  groupPage,
  expensePage,
  managePage,
}, testInfo) => {
  testInfo.setTimeout(240_000);
  const own = `Trip ${word()}`;
  const renamed = `Work ${word()}`;

  await signedInHome.openGroup(groupWithMember.name);
  await groupPage.openAddExpense();
  await expensePage.fillForm({ title: `Court ${word()}`, amount: '20' });
  await expensePage.addLabel(own);
  await expensePage.expectLabel(own);
  await expensePage.save(UI.expense.createdAlert);
  await groupPage.goBackToHome();
  await signedInHome.expectLoaded(90_000);

  await managePage.open('labels');
  await managePage.renameOnlyRow('labels', renamed);
  await managePage.expectNoRow(own);
});
