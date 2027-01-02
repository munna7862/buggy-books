import {
  MOBILE_TEST_IDS,
  wishlistItemMoveDownTestId,
  wishlistItemMoveToCartTestId,
  wishlistItemMoveUpTestId,
  wishlistItemPriorityTestId,
  wishlistItemRemoveTestId,
  wishlistItemRowTestId,
} from '@buggybooks/contracts';
import { BaseMobileScreen, type MobileElement } from '../core/base-mobile.screen.js';

const ids = MOBILE_TEST_IDS.wishlist;
const CLEAR_A11Y_LABEL = 'Clear wishlist';

export class WishlistScreen extends BaseMobileScreen {
  private get screen(): MobileElement {
    return this.byTestId(ids.screen);
  }

  private get emptyText(): MobileElement {
    return this.byTestId(ids.empty);
  }

  private itemRow(bookId: string): MobileElement {
    return this.byTestId(wishlistItemRowTestId(bookId));
  }

  private itemPriority(bookId: string): MobileElement {
    return this.byTestId(wishlistItemPriorityTestId(bookId));
  }

  private itemMoveUpButton(bookId: string): MobileElement {
    return this.byTestId(wishlistItemMoveUpTestId(bookId));
  }

  private itemMoveDownButton(bookId: string): MobileElement {
    return this.byTestId(wishlistItemMoveDownTestId(bookId));
  }

  private itemMoveToCartButton(bookId: string): MobileElement {
    return this.byTestId(wishlistItemMoveToCartTestId(bookId));
  }

  private itemRemoveButton(bookId: string): MobileElement {
    return this.byTestId(wishlistItemRemoveTestId(bookId));
  }

  public async waitForReady(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.screen, 'Wait for Wishlist screen', timeoutMs);
  }

  public async waitForItemVisible(bookId: string, timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.itemRow(bookId), `Wait for wishlist item ${bookId}`, timeoutMs);
  }

  public async getItemPriority(bookId: string): Promise<string> {
    return this.doGetText(this.itemPriority(bookId), `Read priority for wishlist item ${bookId}`);
  }

  public async waitForItemPriority(bookId: string, expectedText: string, timeoutMs?: number): Promise<void> {
    await this.waitForVisible(
      this.byTestIdWithText(wishlistItemPriorityTestId(bookId), expectedText),
      `Wait for wishlist item ${bookId} priority ${expectedText}`,
      timeoutMs,
    );
  }

  public async moveItemUp(bookId: string): Promise<void> {
    await this.doClick(this.itemMoveUpButton(bookId), `Move wishlist item ${bookId} up`);
  }

  public async moveItemDown(bookId: string): Promise<void> {
    await this.doClick(this.itemMoveDownButton(bookId), `Move wishlist item ${bookId} down`);
  }

  public async moveItemToCart(bookId: string): Promise<void> {
    await this.doClick(this.itemMoveToCartButton(bookId), `Move wishlist item ${bookId} to cart`);
  }

  public async removeItem(bookId: string): Promise<void> {
    await this.doClick(this.itemRemoveButton(bookId), `Remove wishlist item ${bookId}`);
  }

  public async clearWishlist(): Promise<void> {
    const button = await this.resolveWithFallback(ids.clear, CLEAR_A11Y_LABEL);
    await this.doClick(button, 'Tap Clear wishlist');
  }

  public async waitForEmpty(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.emptyText, 'Wait for empty Wishlist state', timeoutMs);
  }
}
