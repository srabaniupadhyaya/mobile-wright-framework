// Signup flow test for the Expense Manager app.
// for documentation see: https://mobilewright.dev/docs/
import { test } from './fixtures.js';
import { signUpToHome } from './helpers.js';

test('user can sign up with a new random account', async ({
  loginPage,
  signupPage,
  homePage,
  user,
}, testInfo) => {
  // Signup alone takes ~50s on the free-tier backend, so the default 60s is too tight.
  testInfo.setTimeout(150_000);

  // Navigate from Login to the Signup screen.
  await loginPage.goToSignup();
  await signupPage.expectLoaded();

  // Fill out the signup form with random credentials and submit.
  await signUpToHome(signupPage, homePage, user, testInfo);

  // Signup succeeds and navigates to the home screen.
  await homePage.expectLoadedAfterSignup();
});
