// Page object for the Expense Manager Home (Expense Groups) screen.
import { expect } from '@mobilewright/test';
import type { Screen } from '@mobilewright/core';

export class HomePage {
  private readonly screen: Screen;

  constructor(screen: Screen) {
    this.screen = screen;
  }

  /**
   * Home shows a "Loading groups..." spinner while the free-tier backend
   * answers, which on CI outlasts the default ~5s assertion wait. The check
   * returns as soon as Home is visible, so a longer limit costs nothing when
   * the app is fast.
   */
  async expectLoaded(timeout = 30_000) {
    await expect(this.screen.getByTestId('home-screen')).toBeVisible({ timeout });
    await expect(this.screen.getByTestId('home-menu-button')).toBeVisible({ timeout });
  }

  /**
   * Home right after a signup, the slowest request: ~50s normally and longer
   * for the first signup of a cold CI run. This is only a limit; the check
   * returns as soon as Home is visible.
   */
  async expectLoadedAfterSignup() {
    await this.expectLoaded(90_000);
  }

  async expectNotLoaded() {
    await expect(this.screen.getByTestId('home-menu-button')).not.toBeVisible();
  }

  async openCreateGroup() {
    await this.screen.getByTestId('add-group-button').tap();
  }

  async expectEmptyState() {
    await expect(this.screen.getByTestId('empty-state')).toBeVisible();
  }

  /** A group card shows the group's name; names are unique per test. */
  async expectGroupListed(name: string) {
    await expect(this.screen.getByText(name)).toBeVisible();
  }

  async expectGroupNotListed(name: string) {
    await expect(this.screen.getByText(name)).not.toBeVisible();
  }

  /** Currency code shown on a group card (only valid with a single group on screen). */
  async expectCurrencyShown(code: string) {
    await expect(this.screen.getByText(code)).toBeVisible();
  }

  /** Group card summary line, e.g. "0 expenses • 2 members". */
  async expectGroupSummary(summary: string) {
    await expect(this.screen.getByText(summary)).toBeVisible();
  }

  /** Open a group's expense list by tapping its card (names are unique per test). */
  async openGroup(name: string) {
    await this.screen.getByText(name).tap();
  }

  /** Only valid with a single group on screen. */
  async openEditGroup() {
    await this.screen.getByText(/Edit Group/).first().tap();
  }

  /**
   * The version shown in the staging banner ("... | upd 01a1fee 21 Nov 16:23"),
   * returned as its short hash so it can be compared with the About screen.
   */
  async bannerVersion() {
    const banner = await this.screen.getByText(/upd [0-9a-f]+/).getText();
    const hash = /upd ([0-9a-f]+)/.exec(banner)?.[1];
    if (!hash) throw new Error(`No version found in the banner text: "${banner}"`);
    return hash;
  }

  /**
   * Whether the banner carries an OTA update hash ("... | upd <hash> ..."). A
   * fresh install runs the embedded build and says "embedded build" instead.
   */
  async hasBannerVersion() {
    return this.screen.getByText(/upd [0-9a-f]+/).isVisible({ timeout: 3000 });
  }

  async openMenu() {
    await this.screen.getByTestId('home-menu-button').tap();
  }

  async openAbout() {
    await this.openMenu();
    await this.screen.getByTestId('home-menu-about').tap();
  }

  async isLoggedIn() {
    return this.screen.getByTestId('home-menu-button').isVisible({ timeout: 2000 });
  }

  // Logout lives in the header's overflow menu (staging build), not on Home.
  async tapLogout() {
    await this.screen.getByTestId('home-menu-button').tap();
    await this.screen.getByLabel('Logout').tap();
  }

  /**
   * Log out, then wait for the driver to settle. The logout navigation
   * transition briefly drops the automation WebSocket connection (the app
   * itself lands on the Login screen fine; this is purely the driver
   * reconnecting). Without the pause, the very next assertion can hit the
   * drop and time out.
   */
  async logOut() {
    await this.tapLogout();
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}
