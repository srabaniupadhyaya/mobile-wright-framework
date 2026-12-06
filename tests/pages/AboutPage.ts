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

  async expectWhatsNew() {
    await expect(this.screen.getByTestId('whats-new-section')).toBeVisible();
    await expect(this.screen.getByTestId('whats-new-release-0')).toBeVisible();
    await expect(this.screen.getByTestId('whats-new-release-0-date')).toHaveText(/^\d{4}-\d{2}-\d{2}$/);
  }

  async goBack() {
    await this.screen.pressButton('BACK');
  }
}
