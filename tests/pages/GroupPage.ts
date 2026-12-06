// Page object for a group's expense list (Home -> tap a group card).
import { expect } from '@mobilewright/test';
import type { Screen } from '@mobilewright/core';

export class GroupPage {
  private readonly screen: Screen;

  constructor(screen: Screen) {
    this.screen = screen;
  }

  async expectLoaded() {
    await expect(this.screen.getByTestId('expense-list-screen')).toBeVisible();
  }

  async expectGroupName(name: string) {
    await expect(this.screen.getByTestId('header-title')).toHaveText(name);
  }

  async openAddExpense() {
    await this.screen.getByTestId('add-expense-button').tap();
  }

  async expectEmpty() {
    await expect(this.screen.getByTestId('empty-state')).toBeVisible();
  }

  /** The summary card's accessibility label carries all three figures. */
  async expectSummary(total: string, share: string, balance: string) {
    await expect(
      this.screen.getByLabel(`Total: ${total}, Your share: ${share}, Balance: ${balance}`),
    ).toBeVisible();
  }

  /** An expense card's label reads "<title>, <amount>, your share: <share>". */
  async expectExpense(title: string, amount: string, share: string) {
    await expect(
      this.screen.getByLabel(`${title}, ${amount}, your share: ${share}`).first(),
    ).toBeVisible();
  }

  /** Opens the Edit Expense form by tapping the expense's card. */
  async openExpense(title: string, amount: string, share: string) {
    await this.screen.getByLabel(`${title}, ${amount}, your share: ${share}`).first().tap();
  }

  async goBack() {
    await this.screen.pressButton('BACK');
  }
}
