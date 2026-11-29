import { MOBILE_TEST_IDS } from '@buggybooks/contracts';
import { BaseMobileScreen, type MobileElement } from '../core/base-mobile.screen.js';

const ids = MOBILE_TEST_IDS.orders;

export class OrdersScreen extends BaseMobileScreen {
  private get screen(): MobileElement {
    return this.byTestId(ids.screen);
  }

  private get list(): MobileElement {
    return this.byTestId(ids.list);
  }

  private get emptyState(): MobileElement {
    return this.byTestId(ids.empty);
  }

  public async waitForReady(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.screen, 'Wait for Orders screen', timeoutMs);
  }

  public async waitForOrdersList(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.list, 'Wait for Orders list', timeoutMs);
  }

  public async waitForOrderWithBookTitle(bookTitle: string, timeoutMs?: number): Promise<void> {
    await this.waitForVisible(
      this.byTextContains(bookTitle),
      `Verify order history displays "${bookTitle}"`,
      timeoutMs,
    );
  }

  public async isEmptyVisible(): Promise<boolean> {
    return this.doesElementExist(this.emptyState, 'Check Orders empty state');
  }
}
