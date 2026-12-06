// Page object for the Edit Group screen (Home -> "Edit Group" on a card).
import { expect } from '@mobilewright/test';
import type { Screen } from '@mobilewright/core';

export class EditGroupPage {
  private readonly screen: Screen;

  constructor(screen: Screen) {
    this.screen = screen;
  }

  async expectLoaded() {
    await expect(this.screen.getByTestId('edit-group-name-input')).toBeVisible();
  }

  async expectName(name: string) {
    await expect(this.screen.getByTestId('edit-group-name-input')).toHaveText(name);
  }

  /** The heading reads "<icon> Members (n)"; the icon is not matched. */
  async expectMemberCount(count: number) {
    const heading = this.screen.getByText(new RegExp(`Members \\(${count}\\)`));
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toBeVisible();
  }

  async expectMemberListed(email: string) {
    const member = this.screen.getByText(email);
    await member.scrollIntoViewIfNeeded();
    await expect(member).toBeVisible();
  }

  /** Leave without saving. */
  async goBack() {
    await this.screen.pressButton('BACK');
  }
}
