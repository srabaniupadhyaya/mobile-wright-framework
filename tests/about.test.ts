// About screen tests for the Expense Manager staging app.
import { test } from './fixtures.js';

// One signed-in account shared by every test in the run (signup is rate limited).
test.use({ reuseAccount: true });

test('About shows the staging environment, version and release notes', async ({
  signedInHome,
  aboutPage,
}) => {
  await signedInHome.openAbout();

  await aboutPage.expectLoaded();
  await aboutPage.expectStagingSummary();
  await aboutPage.expectCheckForUpdateButton();
  // The notes come from GitHub's API, which rate-limits shared CI addresses. If it
  // is still limiting after Retry, the release list can't be checked right now:
  // skip (visible in the report) instead of failing on something we don't control.
  test.skip(
    await aboutPage.releaseNotesRateLimited(),
    'GitHub is rate-limiting the release notes request, so "What\'s new" cannot be checked',
  );
  await aboutPage.expectWhatsNew();
});

test('About "Update" matches the version in the Home banner', async ({
  signedInHome,
  aboutPage,
}) => {
  // A fresh install (e.g. CI) runs the embedded build, which has no OTA hash.
  test.skip(
    !(await signedInHome.hasBannerVersion()),
    'Banner says "embedded build": no OTA update applied, so there is no version to compare',
  );

  // Read the hash from the banner at run time: OTA updates change it between
  // runs, so it must not be hard-coded.
  const hash = await signedInHome.bannerVersion();

  await signedInHome.openAbout();
  await aboutPage.expectLoaded();
  await aboutPage.expectUpdateContains(hash);
});
