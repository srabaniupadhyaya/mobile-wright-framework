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

  /**
   * The summary card starts collapsed (one balance line) and the app remembers
   * the choice on the phone, so open it only if it is collapsed. Its expanded
   * accessibility label carries all three figures.
   */
  async expectSummary(total: string, share: string, balance: string) {
    if (await this.screen.getByTestId('summary-card-collapsed').isVisible()) {
      await this.screen.getByTestId('summary-toggle').tap();
    }
    await expect(
      this.screen.getByLabel(`Total: ${total}, Your share: ${share}, Balance: ${balance}`),
    ).toBeVisible();
  }

  /**
   * An expense card's label reads "Paid by <payer>, <title>, <amount>, your
   * share: <share>". The payer is "you" for an expense the signed-in user added.
   */
  private cardLabel(title: string, amount: string, share: string, payer: string) {
    return `Paid by ${payer}, ${title}, ${amount}, your share: ${share}`;
  }

  async expectExpense(title: string, amount: string, share: string, payer = 'you') {
    await expect(this.screen.getByLabel(this.cardLabel(title, amount, share, payer)).first()).toBeVisible();
  }

  /** Opens the Edit Expense form by tapping the expense's card. */
  async openExpense(title: string, amount: string, share: string, payer = 'you') {
    await this.screen.getByLabel(this.cardLabel(title, amount, share, payer)).first().tap();
  }

  async goBack() {
    await this.screen.pressButton('BACK');
  }
}
