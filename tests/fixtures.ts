// Custom test fixtures for the Expense Manager app tests.
// `test` is @mobilewright/test's Playwright-based test, extended so each
// test receives ready-made page objects and fresh test data.
import { test as base } from '@mobilewright/test';
import {
  dismissNotRespondingDialog,
  ensureLoggedOut,
  randomGroupName,
  randomMemberEmail,
  randomTestUser,
  returnToHomeOrLogin,
  signUpToHome,
  warmUpBackend,
} from './helpers.js';
import { AboutPage } from './pages/AboutPage.js';
import { ManagePage } from './pages/ManagePage.js';
import { AddMembersPage } from './pages/AddMembersPage.js';
import { CreateGroupPage } from './pages/CreateGroupPage.js';
import { EditGroupPage } from './pages/EditGroupPage.js';
import { ExpensePage } from './pages/ExpensePage.js';
import { GroupPage } from './pages/GroupPage.js';
import { HomePage } from './pages/HomePage.js';
import { LoginPage } from './pages/LoginPage.js';
import { SignupPage } from './pages/SignupPage.js';
import { UI } from './ui-strings.js';

type AppFixtures = {
  loginPage: LoginPage;
  signupPage: SignupPage;
  homePage: HomePage;
  createGroupPage: CreateGroupPage;
  addMembersPage: AddMembersPage;
  editGroupPage: EditGroupPage;
  groupPage: GroupPage;
  expensePage: ExpensePage;
  aboutPage: AboutPage;
  managePage: ManagePage;
  signedInHome: HomePage;
  groupWithMember: { name: string; memberEmail: string };
  user: ReturnType<typeof randomTestUser>;
  startLoggedOut: void;
  screenshotAfterEach: void;
};

type TestOptions = {
  /**
   * Share one signed-in account across the tests of a file (or worker) instead
   * of signing up a new one per test. The backend limits signups to 5 per IP
   * per hour and logins to 10 per 15 minutes, so a suite that signs up for
   * every test cannot finish. Off by default: auth tests need fresh accounts,
   * and so do tests that assert on a brand-new account (empty Home).
   */
  reuseAccount: boolean;
};

type WorkerFixtures = {
  warmBackend: void;
  sharedAccount: { user: ReturnType<typeof randomTestUser>; registered: boolean };
};

export const test = base.extend<AppFixtures & TestOptions, WorkerFixtures>({
  reuseAccount: [false, { option: true }],
  // The account shared by tests that set `reuseAccount`; signed up on first use.
  sharedAccount: [
    async ({}, use) => {
      await use({ user: randomTestUser(), registered: false });
    },
    { scope: 'worker' },
  ],
  // Once per worker, before the first test: wake the sleeping backend so the
  // first signup of a run doesn't pay the ~70s cold start. Auto, so no test
  // asks for it, and with its own timeout so it can't eat a test's budget.
  warmBackend: [
    async ({}, use) => {
      await warmUpBackend();
      await use();
    },
    { scope: 'worker', auto: true, timeout: 150_000 },
  ],
  loginPage: async ({ screen }, use) => {
    await use(new LoginPage(screen));
  },
  signupPage: async ({ screen }, use) => {
    await use(new SignupPage(screen));
  },
  homePage: async ({ screen }, use) => {
    await use(new HomePage(screen));
  },
  createGroupPage: async ({ screen }, use) => {
    await use(new CreateGroupPage(screen));
  },
  addMembersPage: async ({ screen }, use) => {
    await use(new AddMembersPage(screen));
  },
  editGroupPage: async ({ screen }, use) => {
    await use(new EditGroupPage(screen));
  },
  groupPage: async ({ screen }, use) => {
    await use(new GroupPage(screen));
  },
  expensePage: async ({ screen }, use) => {
    await use(new ExpensePage(screen));
  },
  aboutPage: async ({ screen }, use) => {
    await use(new AboutPage(screen));
  },
  managePage: async ({ screen }, use) => {
    await use(new ManagePage(screen));
  },
  // Signs up the fresh `user` through the UI and returns the Home page, so
  // tests that aren't about auth start signed in without repeating the steps.
  // Signup alone takes ~28s on the free-tier backend and fixture setup counts
  // against the 60s test timeout, so it gets its own budget (like groupWithMember).
  signedInHome: [
    async (
      { loginPage, signupPage, homePage, user, screen, reuseAccount, sharedAccount },
      use,
      testInfo,
    ) => {
      if (!reuseAccount) {
        await loginPage.goToSignup();
        await signUpToHome(signupPage, homePage, user, testInfo);
        await homePage.expectLoadedAfterSignup();
      } else if (!sharedAccount.registered) {
        // First test to need the shared account in this worker: start from a clean
        // logged-out app (a session left by an earlier run is somebody else's
        // account) and sign up once. A new user each attempt, in case an earlier
        // attempt reached the server before failing.
        await ensureLoggedOut(screen);
        sharedAccount.user = randomTestUser();
        await loginPage.goToSignup();
        await signUpToHome(signupPage, homePage, sharedAccount.user, testInfo);
        await homePage.expectLoadedAfterSignup();
        sharedAccount.registered = true;
      } else if (!(await homePage.isLoggedIn())) {
        await loginPage.login(sharedAccount.user.email, sharedAccount.user.password);
        await homePage.expectLoaded();
      }
      await use(homePage);
    },
    { timeout: 150_000 },
  ],
  // Signed in, with one group that already has a second (invited) member, back
  // on Home. Groups of two give predictable equal-split figures in expenses.
  // Setup alone (signup, create, invite) takes about a minute, and fixture
  // setup runs before a test's own testInfo.setTimeout applies, so it needs its
  // own timeout rather than the 60s default.
  groupWithMember: [
    async ({ signedInHome, createGroupPage, addMembersPage }, use) => {
      const name = randomGroupName();
      const memberEmail = randomMemberEmail();
      await signedInHome.openCreateGroup();
      await createGroupPage.fillForm({ name });
      await createGroupPage.submit();
      await addMembersPage.inviteByEmail(memberEmail, UI.group.invitedAlert);
      await signedInHome.expectGroupListed(name);
      await use({ name, memberEmail });
    },
    { timeout: 150_000 },
  ],
  // A new random account's credentials for every test, so no test depends
  // on data left behind by another test or a previous run.
  user: async ({}, use) => {
    await use(randomTestUser());
  },
  // The app persists auth state across launches, so every test starts by
  // making sure it is on the Login screen. Auto: no test has to ask for it.
  // With `reuseAccount` the session is kept instead (see returnToHomeOrLogin).
  startLoggedOut: [
    async ({ screen, reuseAccount }, use, testInfo) => {
      // A system "isn't responding" dialog (CI emulator after boot) hides the
      // whole app from the driver, and once up it stays for every later test
      // (16 failures in one shard on 31 Dec). Clear it first, and note it.
      if (await dismissNotRespondingDialog(screen)) {
        testInfo.annotations.push({ type: 'not-responding-dialog', description: 'dismissed with Wait before the test' });
      }
      if (reuseAccount) await returnToHomeOrLogin(screen);
      else await ensureLoggedOut(screen);
      await use();
    },
    { auto: true },
  ],
  // After every test, pass or fail, attach a screenshot of the final screen
  // so a failed run shows what the app looked like. Best-effort: if the
  // driver connection is already gone, that must not mask the real failure.
  screenshotAfterEach: [
    async ({ screen }, use, testInfo) => {
      await use();
      try {
        const png = await screen.screenshot();
        await testInfo.attach('final-screen', { body: png, contentType: 'image/png' });
      } catch {
        // Screenshot unavailable (driver disconnected); keep the test's own result.
      }
    },
    // Own timeout, so the (slow) screenshot doesn't eat the test's budget.
    { auto: true, timeout: 30_000 },
  ],
});

export { expect } from '@mobilewright/test';
