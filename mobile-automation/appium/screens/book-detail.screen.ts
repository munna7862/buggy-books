import { MOBILE_TEST_IDS } from '@buggybooks/contracts';
import { BaseMobileScreen, type MobileElement } from '../core/base-mobile.screen.js';

const ids = MOBILE_TEST_IDS.bookDetail;
const ADD_TO_CART_A11Y_LABEL = 'Add to cart';
const SAVE_WISHLIST_A11Y_LABEL = 'Save to wishlist';

export class BookDetailScreen extends BaseMobileScreen {
  private get screen(): MobileElement {
    return this.byTestId(ids.screen);
  }

  private get backButton(): MobileElement {
    return this.byTestId(ids.back);
  }

  private get titleText(): MobileElement {
    return this.byTestId(ids.title);
  }

  private get priceText(): MobileElement {
    return this.byTestId(ids.price);
  }

  private get stockText(): MobileElement {
    return this.byTestId(ids.stock);
  }

  private get addToCartButton(): MobileElement {
    return this.byTestId(ids.addToCart);
  }

  private get addedFeedbackBanner(): MobileElement {
    return this.byTestId(ids.addedFeedback);
  }

  private get wishlistFeedbackBanner(): MobileElement {
    return this.byTestId(ids.wishlistFeedback);
  }

  public async waitForReady(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.screen, 'Wait for Book Detail screen', timeoutMs);
    await this.waitForVisible(this.titleText, 'Wait for Book title to load', timeoutMs);
  }

  public async getTitle(): Promise<string> {
    return this.doGetText(this.titleText, 'Read Book title');
  }

  public async getPrice(): Promise<string> {
    return this.doGetText(this.priceText, 'Read Book price');
  }

  public async getStock(): Promise<string> {
    return this.doGetText(this.stockText, 'Read Book stock status');
  }

  public async hasBaselineAddToCartId(): Promise<boolean> {
    return this.doesElementExist(
      this.addToCartButton,
      'Check whether baseline book-detail-add-to-cart ID is visible',
      2000,
    );
  }

  public async addToCart(): Promise<void> {
    const button = await this.resolveWithFallback(ids.addToCart, ADD_TO_CART_A11Y_LABEL);
    await this.doClick(button, 'Tap Add to Cart');
  }

  public async waitForAddedFeedback(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.addedFeedbackBanner, 'Wait for Added to cart confirmation', timeoutMs);
  }

  public async saveToWishlist(): Promise<void> {
    const button = await this.resolveWithFallback(ids.saveWishlist, SAVE_WISHLIST_A11Y_LABEL);
    await this.doClick(button, 'Tap Save to Wishlist');
  }

  public async waitForWishlistFeedback(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.wishlistFeedbackBanner, 'Wait for Wishlist feedback confirmation', timeoutMs);
  }

  public async goBackToCatalog(): Promise<void> {
    await this.doClick(this.backButton, 'Tap Back to catalog');
  }
}
