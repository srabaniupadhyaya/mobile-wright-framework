// Page object for the Expense Manager Create Group flow: the form, the
// "Add Members" step that follows it, and the "Group created!" alert.
import { expect } from '@mobilewright/test';
import type { Screen } from '@mobilewright/core';

export type GroupFields = { name?: string; description?: string; currency?: string };

export class CreateGroupPage {
  private readonly screen: Screen;

  constructor(screen: Screen) {
    this.screen = screen;
  }

  async expectLoaded() {
    await expect(this.screen.getByTestId('group-name-input')).toBeVisible();
  }

  async isLoaded() {
    return this.screen.getByTestId('group-name-input').isVisible({ timeout: 1000 });
  }

  /** Fills only the fields provided; the currency is picked from the radio list. */
  async fillForm(fields: GroupFields) {
    if (fields.name) await this.screen.getByTestId('group-name-input').fill(fields.name);
    if (fields.description) {
      await this.screen.getByTestId('group-description-input').fill(fields.description);
    }
    if (fields.currency) await this.screen.getByTestId(`currency-${fields.currency}`).tap();
  }

  async submit() {
    // Same keyboard issue as the signup form: tap a non-interactive label so
    // the open keyboard doesn't swallow the tap on Create.
    await this.screen.getByText('Group Name *').tap();
    await this.screen.getByTestId('create-button').tap();
  }

  async cancel() {
    // With the keyboard open the form shrinks around it and Cancel/Create
    // collapse to zero height behind it (seen on the 21 Nov staging build),
    // so close the keyboard first, as submit() does.
    await this.screen.getByText('Group Name *').tap();
    await this.screen.getByTestId('cancel-button').tap();
  }

  async expectNameRequiredError(text: string) {
    await expect(this.screen.getByText(text)).toBeVisible();
  }

  /** The "n/500" counter under the description field. */
  async expectDescriptionCounter(text: string) {
    await expect(this.screen.getByText(text)).toBeVisible();
  }

  /**
   * After a successful create the app shows an "Add Members" step; closing
   * it raises a native "Group created!" alert, and accepting that lands on Home.
   */
  async finishAddMembers() {
    await this.screen.getByTestId('add-member-close-button').tap();
    await expect(this.screen.getByText('Group created!')).toBeVisible();
    await this.screen.getByText('OK').tap();
  }

  /** Whole happy path: fill, submit, and return to Home. */
  async createGroup(fields: GroupFields & { name: string }) {
    await this.fillForm(fields);
    await this.submit();
    await expect(this.screen.getByTestId('add-member-close-button')).toBeVisible();
    await this.finishAddMembers();
  }
}
