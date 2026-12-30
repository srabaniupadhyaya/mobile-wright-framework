// Shared test data helpers for the Expense Manager app tests.
import type { Screen } from '@mobilewright/core';
import { CreateGroupPage } from './pages/CreateGroupPage.js';
import { HomePage } from './pages/HomePage.js';
import { LoginPage } from './pages/LoginPage.js';
import { SignupPage } from './pages/SignupPage.js';
import { UI } from './ui-strings.js';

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
  const login = new LoginPage(screen);
  if (await home.isLoggedIn()) {
    await home.tapLogout();
  } else if (await signup.isLoaded()) {
    // A previous test can leave a half-filled Signup form behind (e.g. after
    // an error); go back to Login rather than failing the next test's setup.
    await signup.goToLogin();
  } else if (!(await login.isLoaded())) {
    // A system "isn't responding" dialog hides the app from the driver, so
    // Home and Login both look absent. Clear it and look again before pressing
    // Back, which from Login or Home would leave the app.
    const cleared = await dismissNotRespondingDialog(screen);
    if (cleared && (await home.isLoggedIn())) {
      await home.tapLogout();
    } else if (!(cleared && (await login.isLoaded()))) {
      // Some other screen was left open (a group, Edit Group, About, an expense
      // form...). Back out until Home or Login shows. Never pressed from Home
      // or Login themselves: Back there leaves the app.
      for (let i = 0; i < 4; i++) {
        await screen.pressButton('BACK');
        if (await home.isLoggedIn()) {
          await home.tapLogout();
          break;
        }
        if (await login.isLoaded()) break;
      }
    }
  }
  await login.expectLoaded();
}

/**
 * Taps Wait on an Android "<app> isn't responding" dialog if one is showing and
 * returns whether it was. Seen on the CI emulator right after boot ("Pixel
 * Launcher isn't responding"): the dialog takes focus, so the driver sees only
 * the dialog and every wait for an app screen fails. Only called on the slow
 * path of ensureLoggedOut, so a healthy run never pays for the check.
 */
export async function dismissNotRespondingDialog(screen: Screen): Promise<boolean> {
  if (!(await screen.getByText(/isn't responding/).isVisible({ timeout: 1000 }))) return false;
  await screen.getByText('Wait').tap();
  return true;
}

/**
 * Like ensureLoggedOut, but keeps the session: backs out of whatever screen a
 * previous test left open until Home (signed in) or Login shows. Used when a
 * test file shares one account (`reuseAccount`), so the account is not logged
 * out and back in for every test; signup and login are both rate limited.
 */
export async function returnToHomeOrLogin(screen: Screen) {
  const home = new HomePage(screen);
  const signup = new SignupPage(screen);
  const login = new LoginPage(screen);
  if (await signup.isValidationAlertVisible()) await signup.dismissValidationAlert();
  const createGroup = new CreateGroupPage(screen);
  if (await createGroup.isLoaded()) await createGroup.cancel();
  if (await home.isLoggedIn()) return;
  if (await signup.isLoaded()) {
    await signup.goToLogin();
    return;
  }
  // A system "isn't responding" dialog hides the app; clear it before Back.
  if ((await dismissNotRespondingDialog(screen)) && (await home.isLoggedIn())) return;
  for (let i = 0; i < 4 && !(await login.isLoaded()); i++) {
    await screen.pressButton('BACK');
    if (await home.isLoggedIn()) return;
  }
}

const BACKEND_URL = 'https://expense-manager-udoo.onrender.com/';

/**
 * Wake the free-tier backend before any test runs. It sleeps after ~15
 * minutes idle and its first request then takes ~60-75s, which looks like a
 * hung UI and times out whichever test goes first. Best-effort: if it can't
 * be reached, the tests still run and report their own failures.
 */
export async function warmUpBackend() {
  try {
    await fetch(BACKEND_URL, { signal: AbortSignal.timeout(120_000) });
  } catch {
    // Unreachable or too slow; not this fixture's job to fail the run.
  }
}

/**
 * Fills and submits the signup form, then waits for Home. If the form shows
 * "Network error. Check your connection." (the first signup of a cold CI run
 * can fail like that while the backend is still waking), taps Create Account
 * again, up to `maxRetries` times. Nothing else is retried: any other outcome,
 * or the same error past the limit, fails the caller. There are no sleeps; it
 * polls and returns as soon as Home is up, and gives up at `limitMs` per try.
 * Pass the test's `testInfo` and a retry is noted on the test as a
 * `signup-network-retry` annotation, so the report shows the flake instead of
 * hiding it. Returns how many retries it needed.
 */
export async function signUpToHome(
  signupPage: SignupPage,
  homePage: HomePage,
  user: { name: string; email: string; password: string },
  testInfo?: { annotations: { type: string; description?: string }[] },
  maxRetries = 2,
  limitMs = 90_000,
): Promise<number> {
  await signupPage.signUp(user);
  let retries = 0;
  let deadline = Date.now() + limitMs;
  while (Date.now() < deadline) {
    if (await homePage.isLoggedIn()) {
      if (retries > 0) {
        testInfo?.annotations.push({
          type: 'signup-network-retry',
          description: `signup needed ${retries} retr${retries === 1 ? 'y' : 'ies'} after "Network error"`,
        });
      }
      return retries;
    }
    if (await signupPage.hasError(UI.signup.networkError)) {
      if (retries >= maxRetries) {
        throw new Error(`Signup still showed "${UI.signup.networkError}" after ${retries} retries`);
      }
      retries++;
      await signupPage.submit();
      deadline = Date.now() + limitMs;
    }
  }
  throw new Error(`Home did not load within ${limitMs / 1000}s of signing up`);
}

/** An address to invite as a group member; it needs no account behind it. */
export function randomMemberEmail() {
  return `member.${randomString(ALPHANUMERIC, 8)}@example.com`;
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
