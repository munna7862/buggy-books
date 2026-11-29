import { MOBILE_TEST_IDS, cartItemRemoveTestId, cartItemRowTestId } from '@buggybooks/contracts';
import { BaseMobileScreen, type MobileElement } from '../core/base-mobile.screen.js';

const ids = MOBILE_TEST_IDS.cart;
const CHECKOUT_A11Y_LABEL = 'Proceed to checkout';
const CLEAR_A11Y_LABEL = 'Clear cart';

export class CartScreen extends BaseMobileScreen {
  private get screen(): MobileElement {
    return this.byTestId(ids.screen);
  }

  private get emptyText(): MobileElement {
    return this.byTestId(ids.empty);
  }

  private get totalText(): MobileElement {
    return this.byTestId(ids.total);
  }

  private get checkoutButton(): MobileElement {
    return this.byTestId(ids.checkout);
  }

  private get clearButton(): MobileElement {
    return this.byTestId(ids.clear);
  }

  private itemRow(bookId: string): MobileElement {
    return this.byTestId(cartItemRowTestId(bookId));
  }

  private itemRemoveButton(bookId: string): MobileElement {
    return this.byTestId(cartItemRemoveTestId(bookId));
  }

  public async waitForReady(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.screen, 'Wait for Cart screen', timeoutMs);
  }

  public async waitForItemVisible(bookId: string, timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.itemRow(bookId), `Wait for cart item ${bookId}`, timeoutMs);
  }

  public async getTotalText(): Promise<string> {
    return this.doGetText(this.totalText, 'Read Cart total');
  }

  public async removeItem(bookId: string): Promise<void> {
    await this.doClick(this.itemRemoveButton(bookId), `Remove book ${bookId} from cart`);
  }

  public async clearCart(): Promise<void> {
    const button = await this.resolveWithFallback(ids.clear, CLEAR_A11Y_LABEL);
    await this.doClick(button, 'Tap Clear cart');
  }

  public async proceedToCheckout(): Promise<void> {
    const button = await this.resolveWithFallback(ids.checkout, CHECKOUT_A11Y_LABEL);
    await this.doClick(button, 'Tap Proceed to checkout');
  }

  public async waitForEmpty(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.emptyText, 'Wait for empty Cart state', timeoutMs);
  }
}
