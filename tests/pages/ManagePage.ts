// Page object for the Manage Categories / Labels / Themes screens (Home menu).
// All three share one layout (ManageMasterDataScreen): rows with Edit and
// Disable/Enable buttons labelled "Edit <name>", "Disable <name>", "Enable <name>",
// and a rename modal whose ids start with "manage-<kind>-rename".
import { expect } from '@mobilewright/test';
import type { Screen } from '@mobilewright/core';

export type ManageKind = 'categories' | 'labels' | 'themes';

export class ManagePage {
  private readonly screen: Screen;

  constructor(screen: Screen) {
    this.screen = screen;
  }

  async open(kind: ManageKind) {
    await this.screen.getByTestId('home-menu-button').tap();
    await this.screen.getByTestId(`home-menu-${kind}`).tap();
    await this.expectLoaded(kind);
  }

  /** The list shows once the first load finishes (a spinner comes first). */
  async expectLoaded(kind: ManageKind) {
    await expect(this.screen.getByTestId(`manage-${kind}-list`)).toBeVisible({ timeout: 30_000 });
  }

  async expectRow(name: string) {
    await expect(this.screen.getByText(name)).toBeVisible({ timeout: 15_000 });
  }

  async expectNoRow(name: string) {
    await expect(this.screen.getByText(name)).not.toBeVisible();
  }

  async expectManageable(name: string) {
    await expect(this.screen.getByLabel(`Edit ${name}`)).toBeVisible();
  }

  /** Built-in rows have no Edit or Disable buttons. */
  async expectReadOnly(name: string) {
    await this.expectRow(name);
    await expect(this.screen.getByLabel(`Edit ${name}`)).not.toBeVisible();
    await expect(this.screen.getByLabel(`Disable ${name}`)).not.toBeVisible();
  }

  async startRename(name: string) {
    await this.screen.getByLabel(`Edit ${name}`).tap();
  }

  async fillRename(kind: ManageKind, newName: string) {
    await this.screen.getByTestId(`manage-${kind}-rename-input`).fill(newName);
  }

  async saveRename(kind: ManageKind) {
    await this.screen.getByTestId(`manage-${kind}-rename-save-button`).tap();
  }

  async cancelRename(kind: ManageKind) {
    await this.screen.getByTestId(`manage-${kind}-rename-cancel-button`).tap();
  }

  async rename(kind: ManageKind, from: string, to: string) {
    await this.startRename(from);
    await this.fillRename(kind, to);
    await this.saveRename(kind);
    await this.expectRow(to);
  }

  /** For a fresh account whose list has one row: its visible "Edit" text is unique. */
  async renameOnlyRow(kind: ManageKind, to: string) {
    await this.screen.getByText('Edit').tap();
    await this.fillRename(kind, to);
    await this.saveRename(kind);
    await this.expectRow(to);
  }

  /** The modal stays open and shows the server's message inline. */
  async expectRenameError(kind: ManageKind) {
    await expect(this.screen.getByTestId(`manage-${kind}-rename-error`)).toBeVisible({ timeout: 15_000 });
  }

  async disable(name: string) {
    await this.screen.getByLabel(`Disable ${name}`).tap();
    await expect(this.screen.getByLabel(`Enable ${name}`)).toBeVisible({ timeout: 15_000 });
  }

  async enable(name: string) {
    await this.screen.getByLabel(`Enable ${name}`).tap();
    await expect(this.screen.getByLabel(`Disable ${name}`)).toBeVisible({ timeout: 15_000 });
  }

  async expectDisabledTagShown(on: boolean) {
    const tag = this.screen.getByText('Disabled');
    if (on) await expect(tag).toBeVisible();
    else await expect(tag).not.toBeVisible();
  }

  async goBack() {
    await this.screen.pressButton('BACK');
  }
}
