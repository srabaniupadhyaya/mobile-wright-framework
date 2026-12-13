// Add Member tests for the Expense Manager app. Regression cover for the
// staging fixes "Home member count refreshes after adding a member" (#143) and
// "Add no longer hits WhatsApp Share" (#144).
import { test } from './fixtures.js';
import { randomGroupName, randomMemberEmail } from './helpers.js';
import { UI } from './ui-strings.js';

// One signed-in account shared by every test in the run (signup is rate limited).
test.use({ reuseAccount: true });

test('inviting a member while creating a group updates the Home member count', async ({
  signedInHome,
  createGroupPage,
  addMembersPage,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const name = randomGroupName();
  const email = randomMemberEmail();

  await signedInHome.openCreateGroup();
  await createGroupPage.fillForm({ name });
  await createGroupPage.submit();

  // The creator is the only member until someone is added.
  await addMembersPage.expectLoaded();
  await addMembersPage.expectMemberCount(1);

  // Add completes the creation with the invite alert; reaching it also shows
  // the tap went to Add and not to WhatsApp Share (#144).
  await addMembersPage.inviteByEmail(email, UI.group.invitedAlert);

  // Home shows the new count straight away, with no refresh needed (#143).
  await signedInHome.expectGroupListed(name);
  await signedInHome.expectGroupSummary('0 expenses • 2 members');
});

test('an invited member is listed in Edit Group', async ({
  signedInHome,
  groupWithMember,
  editGroupPage,
}, testInfo) => {
  testInfo.setTimeout(120_000);

  await signedInHome.openEditGroup();

  await editGroupPage.expectLoaded();
  await editGroupPage.expectName(groupWithMember.name);
  await editGroupPage.expectMemberCount(2);
  await editGroupPage.expectMemberListed(groupWithMember.memberEmail);
});
