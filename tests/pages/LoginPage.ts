// Page object for the Expense Manager Login screen.
import { expect } from '@mobilewright/test';
import type { Screen } from '@mobilewright/core';

export class LoginPage {
  private readonly screen: Screen;

  constructor(screen: Screen) {
    this.screen = screen;
  }

  async expectLoaded() {
    await expect(this.screen.getByText('Welcome Back')).toBeVisible();
  }

  async isLoaded() {
    return this.screen.getByText('Welcome Back').isVisible({ timeout: 1000 });
  }

  async goToSignup() {
    await this.screen.getByLabel('Signup').tap();
  }

  /** Empty strings leave that field untouched (for validation tests). */
  async login(email: string, password: string) {
    if (email) await this.screen.getByTestId('email-input').fill(email);
    if (password) await this.screen.getByTestId('password-input').fill(password);
    // Dismiss the keyboard before tapping submit, same as on signup.
    await this.screen.getByText('Welcome Back').tap();
    await this.screen.getByTestId('submit-button').tap();
  }

  async expectError(text: string) {
    await expect(this.screen.getByText(text)).toBeVisible();
  }

  /** Native "Validation" alert; it blocks the screen until dismissed. */
  async expectValidationAlert(text: string) {
    await expect(this.screen.getByText('Validation')).toBeVisible();
    await expect(this.screen.getByText(text)).toBeVisible();
  }

  async dismissValidationAlert() {
    await this.screen.getByText('OK').tap();
  }

  async expectSignupLinkVisible() {
    await expect(this.screen.getByLabel('Signup')).toBeVisible();
  }
}
