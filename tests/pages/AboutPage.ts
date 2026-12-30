// Page object for the staging About screen (Home menu -> About).
import { expect } from '@mobilewright/test';
import type { Screen } from '@mobilewright/core';

export class AboutPage {
  private readonly screen: Screen;

  constructor(screen: Screen) {
    this.screen = screen;
  }

  async expectLoaded() {
    await expect(this.screen.getByTestId('about-screen')).toBeVisible();
  }

  async expectStagingSummary() {
    await expect(this.screen.getByTestId('about-app-name')).toHaveText('Expense Manager (Staging)');
    await expect(this.screen.getByTestId('about-version')).toHaveText(/^Version \d+\.\d+\.\d+/);
    await expect(this.screen.getByTestId('about-environment')).toHaveText('Environment: Staging');
  }

  /** The "Update" row reads "<hash> (<date>)"; it must match the Home banner's hash. */
  async expectUpdateContains(hash: string) {
    await expect(this.screen.getByTestId('about-update')).toContainText(hash);
  }

  async expectCheckForUpdateButton() {
    await expect(this.screen.getByTestId('update-check-button')).toBeVisible();
  }

  /**
   * The release notes come from GitHub, which limits requests per IP address,
   * and CI runners share addresses with many other users. When the section shows
   * "GitHub is limiting requests right now" instead of the notes, taps Retry (up
   * to 2 times) and returns true only if it is still limited. Returns false as
   * soon as the notes are there, and also when neither shows (a real failure, left
   * to `expectWhatsNew` to report). It polls, so a healthy run returns at once.
   */
  async releaseNotesRateLimited(): Promise<boolean> {
    const notes = this.screen.getByTestId('whats-new-release-0');
    const limited = this.screen.getByText(/GitHub is limiting requests/);
    for (let retry = 0; retry <= 2; retry++) {
      const deadline = Date.now() + 30_000;
      let isLimited = false;
      while (Date.now() < deadline) {
        if (await notes.isVisible({ timeout: 1000 })) return false;
        isLimited = await limited.isVisible({ timeout: 1000 });
        if (isLimited) break;
      }
      if (!isLimited) return false;
      if (retry < 2) await this.screen.getByText('Retry').tap();
    }
    return true;
  }

  async expectWhatsNew() {
    await expect(this.screen.getByTestId('whats-new-section')).toBeVisible();
    await expect(this.screen.getByTestId('whats-new-release-0')).toBeVisible();
    await expect(this.screen.getByTestId('whats-new-release-0-date')).toHaveText(/^\d{4}-\d{2}-\d{2}$/);
  }

  async goBack() {
    await this.screen.pressButton('BACK');
  }
}
