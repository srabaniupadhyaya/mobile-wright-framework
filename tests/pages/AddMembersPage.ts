// Page object for the "Add Members" step shown after Create Group, and the
// same modal opened from Edit Group ("+ Add or Invite Members").
import { expect } from '@mobilewright/test';
import type { Screen } from '@mobilewright/core';

export class AddMembersPage {
  private readonly screen: Screen;

  constructor(screen: Screen) {
    this.screen = screen;
  }

  async expectLoaded() {
    await expect(this.screen.getByTestId('add-member-email-input')).toBeVisible();
  }

  /** The members list heading, e.g. "Group Members (1)". */
  async expectMemberCount(count: number) {
    await expect(this.screen.getByText(`Group Members (${count})`)).toBeVisible();
  }

  async expectMemberListed(email: string) {
    await expect(this.screen.getByText(email)).toBeVisible();
  }

  /**
   * Type an email and tap Add. On the create-group step this finishes the
   * creation: the app raises a native "Group created! Members invited."
   * alert; accepting it returns to Home.
   */
  async inviteByEmail(email: string, alertText: string) {
    await this.screen.getByTestId('add-member-email-input').fill(email);
    // Close the keyboard first, as on the other forms, with a heading tap.
    await this.screen.getByText('Add Members').tap();
    await this.screen.getByTestId('add-member-add-button').tap();
    await expect(this.screen.getByText(alertText)).toBeVisible();
    await this.screen.getByText('OK').tap();
  }
}
