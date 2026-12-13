// Create Group tests for the Expense Manager app.
import { test } from './fixtures.js';
import { randomGroupName } from './helpers.js';
import { UI } from './ui-strings.js';

const LIMIT = UI.group.descriptionLimit;

// One signed-in account shared by the tests below (signup is rate limited).
test.use({ reuseAccount: true });

// The one test that needs a brand-new account, so it signs up its own.
test.describe('a brand-new account', () => {
  test.use({ reuseAccount: false });

  test('sees the empty state on Home', async ({ signedInHome }) => {
    await signedInHome.expectEmptyState();
  });
});

test('create a group with only a name and it appears on Home', async ({
  signedInHome,
  createGroupPage,
}) => {
  const name = randomGroupName();

  await signedInHome.openCreateGroup();
  await createGroupPage.expectLoaded();
  await createGroupPage.createGroup({ name });

  await signedInHome.expectLoaded();
  await signedInHome.expectGroupListed(name);
  // GBP is the default currency.
  await signedInHome.expectCurrencyShown('GBP');
});

test('create a group with a description and a non-default currency', async ({
  signedInHome,
  createGroupPage,
}) => {
  const name = randomGroupName();

  await signedInHome.openCreateGroup();
  await createGroupPage.createGroup({ name, description: 'Weekend away', currency: 'JPY' });

  await signedInHome.expectGroupListed(name);
  await signedInHome.expectCurrencyShown('JPY');
});

test('group name is required', async ({ signedInHome, createGroupPage }) => {
  await signedInHome.openCreateGroup();
  await createGroupPage.expectLoaded();
  await createGroupPage.submit();

  await createGroupPage.expectNameRequiredError(UI.group.nameRequiredError);
  await createGroupPage.expectLoaded();
});

// The 500-character cap itself (typing 520 characters stops at "500/500") was
// confirmed by hand. It isn't automated: a single fill() of 500+ characters
// drops the driver's WebSocket connection, which is a driver limit, not an
// app bug.
test('description counter tracks what is typed', async ({
  signedInHome,
  createGroupPage,
}) => {
  const text = 'x'.repeat(40);

  await signedInHome.openCreateGroup();
  await createGroupPage.expectDescriptionCounter(`0/${LIMIT}`);
  await createGroupPage.fillForm({ description: text });
  await createGroupPage.expectDescriptionCounter(`${text.length}/${LIMIT}`);
});

test('cancel creates nothing', async ({ signedInHome, createGroupPage }) => {
  const name = randomGroupName();

  await signedInHome.openCreateGroup();
  await createGroupPage.fillForm({ name });
  await createGroupPage.cancel();

  await signedInHome.expectLoaded();
  await signedInHome.expectGroupNotListed(name);
});

test('two groups both appear on Home', async ({ signedInHome, createGroupPage }, testInfo) => {
  // Signup plus two full create-group flows.
  testInfo.setTimeout(150_000);

  const first = randomGroupName();
  const second = randomGroupName();

  await signedInHome.openCreateGroup();
  await createGroupPage.createGroup({ name: first });
  await signedInHome.expectGroupListed(first);

  await signedInHome.openCreateGroup();
  await createGroupPage.createGroup({ name: second });

  await signedInHome.expectGroupListed(first);
  await signedInHome.expectGroupListed(second);
});
