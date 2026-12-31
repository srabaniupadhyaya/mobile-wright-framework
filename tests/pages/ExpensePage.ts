// Page object for the Create Expense form (group -> "+ Add").
import { expect } from '@mobilewright/test';
import type { Screen } from '@mobilewright/core';

export type ExpenseFields = { title?: string; amount?: string };

export class ExpensePage {
  private readonly screen: Screen;

  constructor(screen: Screen) {
    this.screen = screen;
  }

  async expectLoaded() {
    await expect(this.screen.getByTestId('edit-expense-title-input')).toBeVisible();
  }

  /** Fills only the fields provided; omitted fields keep their defaults. */
  async fillForm(fields: ExpenseFields) {
    if (fields.title) await this.screen.getByTestId('edit-expense-title-input').fill(fields.title);
    if (fields.amount) await this.screen.getByTestId('edit-expense-amount-input').fill(fields.amount);
  }

  async typeTitle(text: string) {
    await this.screen.getByTestId('edit-expense-title-input').fill(text);
  }

  /** A past expense offered under the Title, labelled "<title> — <currency> <amount>". */
  async expectSuggestion(label: string) {
    await expect(this.screen.getByLabel(label)).toBeVisible();
  }

  async pickSuggestion(label: string) {
    await this.screen.getByLabel(label).tap();
  }

  async expectTitle(title: string) {
    await expect(this.screen.getByTestId('edit-expense-title-input')).toHaveText(title);
  }

  async expectAmount(amount: string) {
    await expect(this.screen.getByTestId('edit-expense-amount-input')).toHaveText(amount);
  }

  async expectCategory(category: string) {
    await expect(this.screen.getByTestId('edit-expense-category-picker-button')).toHaveText(category);
  }

  /**
   * Save is below the fold, and the keyboard would cover it, so tap a label
   * to close the keyboard and scroll the button into view first. Saving raises
   * a native "Expense created" alert; accepting it returns to the group.
   */
  async save(alertText: string) {
    await this.screen.getByText('Title *').tap();
    const save = this.screen.getByTestId('edit-expense-save-button');
    await save.scrollIntoViewIfNeeded();
    await save.tap();
    // The alert follows a server round trip, so it can take a while on CI.
    await expect(this.screen.getByText(alertText)).toBeVisible({ timeout: 30_000 });
    await this.screen.getByText('OK').tap();
  }

  async cancel() {
    await this.screen.getByText('Title *').tap();
    const cancel = this.screen.getByTestId('edit-expense-cancel-button');
    await cancel.scrollIntoViewIfNeeded();
    await cancel.tap();
  }

  /** Taps Save expecting the form to refuse: no "created" alert is awaited. */
  async trySave() {
    await this.screen.pressButton('BACK');
    const save = this.screen.getByTestId('edit-expense-save-button');
    await save.scrollIntoViewIfNeeded();
    await save.tap();
  }

  /** Inline errors sit beside their field at the top, so scroll the form back up first. */
  async expectFieldError(text: string) {
    for (let i = 0; i < 3; i++) await this.screen.swipe('down');
    await expect(this.screen.getByText(text)).toBeVisible();
  }

  /** The Amount field never holds a minus sign: the app drops input that starts with "-". */
  async expectAmountHasNoMinus() {
    await expect(this.screen.getByTestId('edit-expense-amount-input')).not.toContainText('-');
  }

  async expectErrorAlert(text: string) {
    await expect(this.screen.getByText(text)).toBeVisible();
    await this.screen.getByText('OK').tap();
  }

  /** Closes the keyboard with the hardware BACK button (the Title label may be scrolled away). */
  async closeKeyboard() {
    await this.screen.pressButton('BACK');
  }

  /**
   * Takes a member out of the split. Each member's toggle is labelled "Remove
   * <name> from split" (the name is the user's full name, or the local part of
   * an invited email); its numeric testID is not predictable.
   */
  async excludeFromSplit(name: string) {
    const toggle = this.screen.getByLabel(`Remove ${name} from split`);
    await toggle.scrollIntoViewIfNeeded();
    await toggle.tap();
    await expect(this.screen.getByLabel(`Add ${name} to split`)).toBeVisible();
  }

  // --- Label picker (create a label from the expense form; #204 clears one) ---

  /** Creates a new label from the picker. The new label is selected and the picker closes. */
  async addLabel(name: string) {
    const picker = this.screen.getByTestId('edit-expense-label-picker-button');
    await picker.scrollIntoViewIfNeeded();
    await picker.tap();
    await this.screen.getByTestId('edit-expense-label-add-new-button').tap();
    await this.screen.getByTestId('edit-expense-label-create-input').fill(name);
    await this.screen.getByTestId('edit-expense-label-create-submit-button').tap();
  }

  /** The label button reads the chosen label, or "Select label..." when there is none. */
  async expectLabel(name: string) {
    const picker = this.screen.getByTestId('edit-expense-label-picker-button');
    await picker.scrollIntoViewIfNeeded();
    await expect(picker).toHaveText(name);
  }

  /** Picks "No label" (the first option) in the picker. */
  async clearLabel() {
    const picker = this.screen.getByTestId('edit-expense-label-picker-button');
    await picker.scrollIntoViewIfNeeded();
    await picker.tap();
    await this.screen.getByTestId('edit-expense-label-option-0').tap();
  }

  /** Save from wherever the form is scrolled (the bottom), with no keyboard open. */
  async saveScrolled(alertText: string) {
    const save = this.screen.getByTestId('edit-expense-save-button');
    await save.scrollIntoViewIfNeeded();
    await save.tap();
    await expect(this.screen.getByText(alertText)).toBeVisible();
    await this.screen.getByText('OK').tap();
  }

  /** Edit form: change the amount, then save. Closes the keyboard with BACK, as the Title label is scrolled away. */
  async changeAmountAndSave(amount: string, alertText: string) {
    await this.screen.getByTestId('edit-expense-amount-input').fill(amount);
    await this.screen.pressButton('BACK');
    const save = this.screen.getByTestId('edit-expense-save-button');
    await save.scrollIntoViewIfNeeded();
    await save.tap();
    await expect(this.screen.getByText(alertText)).toBeVisible();
    await this.screen.getByText('OK').tap();
  }

  /** Leaves the edit form from where it is scrolled (the bottom), without touching the Title label. */
  async cancelFromBottom() {
    const cancel = this.screen.getByTestId('edit-expense-cancel-button');
    await cancel.scrollIntoViewIfNeeded();
    await cancel.tap();
  }

  /** Delete button, then the native confirmation naming the expense: confirm or cancel it. */
  async deleteExpense(title: string, confirm: boolean) {
    const del = this.screen.getByTestId('delete-expense-button');
    await del.scrollIntoViewIfNeeded();
    await del.tap();
    await expect(
      this.screen.getByText(`Are you sure you want to delete "${title}"? This cannot be undone.`),
    ).toBeVisible();
    await this.screen.getByText(confirm ? 'DELETE' : 'CANCEL').tap();
  }

  // --- Category picker (create a category from the expense form, #214/#222) ---

  async openCategoryPicker() {
    const picker = this.screen.getByTestId('edit-expense-category-picker-button');
    await picker.scrollIntoViewIfNeeded();
    await picker.tap();
  }

  /** Opens the picker and submits a new category name; the picker closes if it worked. */
  async addCategory(name: string) {
    await this.openCategoryPicker();
    await this.screen.getByTestId('edit-expense-category-add-new-button').tap();
    await this.screen.getByTestId('edit-expense-category-create-input').fill(name);
    await this.screen.getByTestId('edit-expense-category-create-submit-button').tap();
  }

  /** The category button reads the chosen category. */
  async expectCategoryChosen(name: string) {
    await expect(this.screen.getByTestId('edit-expense-category-picker-button')).toHaveText(name, { timeout: 30_000 });
  }

  async expectCategoryOption(name: string, present: boolean) {
    const option = this.screen.getByLabel(name);
    if (present) await expect(option).toBeVisible();
    else await expect(option).not.toBeVisible();
  }

  async closeCategoryPicker() {
    await this.screen.getByTestId('edit-expense-category-modal-close-button').tap();
  }

  /** Add Expense with just a title and amount, then return to the group. */
  async createExpense(fields: ExpenseFields & { title: string; amount: string }, alertText: string) {
    await this.fillForm(fields);
    await this.save(alertText);
  }
}
