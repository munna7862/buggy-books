import { MOBILE_TEST_IDS } from '@buggybooks/contracts';
import { BaseMobileScreen, type MobileElement } from '../core/base-mobile.screen.js';

const navIds = MOBILE_TEST_IDS.nav;
const appIds = MOBILE_TEST_IDS.app;

export class NavigationBar extends BaseMobileScreen {
  private get catalogTab(): MobileElement {
    return this.byTestId(navIds.catalogTab);
  }

  private get wishlistTab(): MobileElement {
    return this.byTestId(navIds.wishlistTab);
  }

  private get wishlistBadge(): MobileElement {
    return this.byTestId(navIds.wishlistBadge);
  }

  private get cartTab(): MobileElement {
    return this.byTestId(navIds.cartTab);
  }

  private get cartBadge(): MobileElement {
    return this.byTestId(navIds.cartBadge);
  }

  private get ordersTab(): MobileElement {
    return this.byTestId(navIds.ordersTab);
  }

  private get profileTab(): MobileElement {
    return this.byTestId(navIds.profileTab);
  }

  private get offlineBanner(): MobileElement {
    return this.byTestId(appIds.offlineBanner);
  }

  private get offlineRetryButton(): MobileElement {
    return this.byTestId(appIds.offlineRetry);
  }

  public async openCatalog(): Promise<void> {
    await this.doClick(this.catalogTab, 'Switch to Catalog tab');
  }

  public async openWishlist(): Promise<void> {
    await this.doClick(this.wishlistTab, 'Switch to Wishlist tab');
  }

  public async openCart(): Promise<void> {
    await this.doClick(this.cartTab, 'Switch to Cart tab');
  }

  public async openOrders(): Promise<void> {
    await this.doClick(this.ordersTab, 'Switch to Orders tab');
  }

  public async openProfile(): Promise<void> {
    await this.doClick(this.profileTab, 'Switch to Profile tab');
  }

  public async getWishlistBadgeText(): Promise<string> {
    return this.doGetText(this.wishlistBadge, 'Read Wishlist badge count');
  }

  public async waitForWishlistBadgeText(expectedText: string, timeoutMs?: number): Promise<void> {
    await this.waitForVisible(
      this.byTestIdWithText(navIds.wishlistBadge, expectedText),
      `Wait for Wishlist badge text "${expectedText}"`,
      timeoutMs,
    );
  }

  public async waitForWishlistBadgeHidden(): Promise<void> {
    await this.waitForHidden(this.wishlistBadge, 'Wait for Wishlist badge to disappear');
  }

  public async getCartBadgeText(): Promise<string> {
    return this.doGetText(this.cartBadge, 'Read Cart badge count');
  }

  public async waitForCartBadgeText(expectedText: string, timeoutMs?: number): Promise<void> {
    await this.waitForVisible(
      this.byTestIdWithText(navIds.cartBadge, expectedText),
      `Wait for Cart badge text "${expectedText}"`,
      timeoutMs,
    );
  }

  public async waitForCartBadgeHidden(): Promise<void> {
    await this.waitForHidden(this.cartBadge, 'Wait for Cart badge to disappear');
  }

  public async waitForOfflineBannerVisible(): Promise<void> {
    await this.waitForVisible(this.offlineBanner, 'Wait for global offline banner');
  }

  public async tapOfflineRetry(): Promise<void> {
    await this.doClick(this.offlineRetryButton, 'Tap Retry on offline banner');
  }

  public async waitForOfflineBannerDismissed(): Promise<void> {
    await this.waitForHidden(this.offlineBanner, 'Wait for offline banner to clear');
  }
}
