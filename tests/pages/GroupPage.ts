// Page object for a group's expense list (Home -> tap a group card).
import { expect } from '@mobilewright/test';
import type { Screen } from '@mobilewright/core';

export class GroupPage {
  private readonly screen: Screen;

  constructor(screen: Screen) {
    this.screen = screen;
  }

  /**
   * A group's list shows a "Loading expenses..." spinner while the free-tier
   * backend answers, which on CI outlasts the default ~5s assertion wait. The
   * check returns as soon as the list is visible.
   */
  async expectLoaded(timeout = 30_000) {
    await expect(this.screen.getByTestId('expense-list-screen')).toBeVisible({ timeout });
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

  // The list refreshes from the slow free-tier backend after a save, so a card
  // can take longer than the default ~5s to show. These are limits, not waits:
  // each call returns as soon as the card is there.
  async expectExpense(title: string, amount: string, share: string, payer = 'you') {
    await expect(this.screen.getByLabel(this.cardLabel(title, amount, share, payer)).first()).toBeVisible({
      timeout: 30_000,
    });
  }

  /** Opens the Edit Expense form by tapping the expense's card. */
  async openExpense(title: string, amount: string, share: string, payer = 'you') {
    await this.screen.getByLabel(this.cardLabel(title, amount, share, payer)).first().tap({ timeout: 30_000 });
  }

  // --- Expense list display (staging 10 Dec, #205) -------------------------
  // The Compact view switch and the summary card's open/closed state are
  // remembered on the phone, so they can carry over from an earlier test.
  // Tests that depend on them set them first and put them back afterwards.

  /** Compact view (on by default) keeps every card collapsed. */
  async setCompactView(on: boolean) {
    const compact = this.screen.getByTestId('compact-view-switch');
    if ((await compact.isChecked()) !== on) await compact.tap();
    if (on) await expect(compact).toBeChecked();
    else await expect(compact).not.toBeChecked();
  }

  async expectCompactView(on: boolean) {
    const compact = this.screen.getByTestId('compact-view-switch');
    if (on) await expect(compact).toBeChecked();
    else await expect(compact).not.toBeChecked();
  }

  async setSummaryExpanded(expanded: boolean) {
    const collapsed = await this.screen.getByTestId('summary-card-collapsed').isVisible();
    if (collapsed === expanded) await this.screen.getByTestId('summary-toggle').tap();
  }

  /** The collapsed summary is one balance line: "Show summary. Balance: <balance>". */
  async expectSummaryCollapsed(balance: string) {
    await expect(this.screen.getByLabel(`Show summary. Balance: ${balance}`)).toBeVisible();
  }

  /** Taps the arrow beside the first collapsed card's amount. */
  async expandFirstCard() {
    await this.screen.getByLabel('Show details').first().tap();
  }

  async collapseFirstCard() {
    await this.screen.getByLabel('Hide details').first().tap();
  }

  async expectCardCollapsed() {
    await expect(this.screen.getByLabel('Show details').first()).toBeVisible();
  }

  /** An expanded card shows its category and the Spend / Status rows. */
  async expectCardExpanded() {
    await expect(this.screen.getByLabel('Hide details').first()).toBeVisible();
    await expect(this.screen.getByText('Status:').first()).toBeVisible();
  }

  async countCollapsedCards() {
    return this.screen.getByLabel('Show details').count();
  }

  async countExpandedCards() {
    return this.screen.getByLabel('Hide details').count();
  }

  /** Expenses sit under a day header whose id carries the ISO date. */
  async expectDateHeader(isoDate: string) {
    await expect(this.screen.getByTestId(`date-header-${isoDate}`)).toHaveText(/^\d{1,2} [A-Z][a-z]{2} \d{4}$/);
  }

  async goBack() {
    await this.screen.pressButton('BACK');
  }

  /**
   * Back to Home from the group. A single BACK press can be lost right after an
   * alert is dismissed (CI, 31 Dec: the list stayed up and Home never showed), so
   * press again, but only while Home is not showing: BACK on Home leaves the app.
   */
  async goBackToHome() {
    for (let i = 0; i < 3; i++) {
      await this.screen.pressButton('BACK');
      if (await this.screen.getByTestId('home-screen').isVisible({ timeout: 8_000 })) return;
    }
  }
}
