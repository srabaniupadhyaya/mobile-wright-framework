// Shared test data helpers for the Expense Manager app tests.
import type { Screen } from '@mobilewright/core';
import { CreateGroupPage } from './pages/CreateGroupPage.js';
import { HomePage } from './pages/HomePage.js';
import { LoginPage } from './pages/LoginPage.js';
import { SignupPage } from './pages/SignupPage.js';

function randomString(chars: string, length: number): string {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const ALPHANUMERIC = `${LETTERS}0123456789`;

/**
 * Ensure the app starts each test from the logged-out (Login) screen.
 *
 * A previous test in the same run (or a leftover session from a prior run)
 * can leave the app signed in, since the app persists auth state across
 * launches and there's no automatic reset between tests. Tests that assume
 * they start at the Login screen call this first so they're self-contained
 * regardless of what ran before them.
 */
export async function ensureLoggedOut(screen: Screen) {
  const home = new HomePage(screen);
  const signup = new SignupPage(screen);
  // A failed test can leave a native "Validation" alert open, which blocks
  // the whole screen; clear it before looking for anything else.
  if (await signup.isValidationAlertVisible()) {
    await signup.dismissValidationAlert();
  }
  // Likewise a test can end on the Create Group form; cancel back to Home.
  const createGroup = new CreateGroupPage(screen);
  if (await createGroup.isLoaded()) {
    await createGroup.cancel();
  }
  if (await home.isLoggedIn()) {
    await home.tapLogout();
  } else if (await signup.isLoaded()) {
    // A previous test can leave a half-filled Signup form behind (e.g. after
    // an error); go back to Login rather than failing the next test's setup.
    await signup.goToLogin();
  }
  await new LoginPage(screen).expectLoaded();
}

/** A unique, letters-only group name so a test can find its own card. */
export function randomGroupName() {
  return `Trip ${randomString(LETTERS, 8)}`;
}

export function randomTestUser() {
  // The full name field only accepts letters, spaces, hyphens, and
  // apostrophes, so its suffix must stay letters-only. The email/password
  // suffix has no such restriction, so it can use digits too.
  const nameSuffix = randomString(LETTERS, 8);
  const emailSuffix = randomString(ALPHANUMERIC, 8);
  return {
    name: `Test User ${nameSuffix}`,
    email: `test.${emailSuffix}@example.com`,
    password: `Pw${randomString(ALPHANUMERIC, 6)}!9`,
  };
}
