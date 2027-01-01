import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from '../core/base/base.page';

export class WishlistPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  // Private Encapsulated Locators
  private get navWishlistLink(): Locator {
    return this.page.locator('#nav-wishlist-link');
  }

  private get wishlistContainer(): Locator {
    return this.page.locator('#wishlist-page');
  }

  private get wishlistList(): Locator {
    return this.page.locator('#wishlist-list');
  }

  private get wishlistItems(): Locator {
    return this.page.locator('#wishlist-list > li');
  }

  private get emptyState(): Locator {
    return this.page.locator('#wishlist-empty');
  }

  private get clearButton(): Locator {
    return this.page.locator('#wishlist-clear-btn');
  }

  private get statusBanner(): Locator {
    return this.page.locator('#wishlist-status');
  }

  private getWishlistItem(bookId: string): Locator {
    return this.page.locator(`#wishlist-item-${bookId}`);
  }

  private getPriorityBadge(bookId: string): Locator {
    return this.page.locator(`#wishlist-priority-${bookId}`);
  }

  private getMoveUpButton(bookId: string): Locator {
    return this.page.locator(`#wishlist-move-up-${bookId}`);
  }

  private getMoveDownButton(bookId: string): Locator {
    return this.page.locator(`#wishlist-move-down-${bookId}`);
  }

  private getMoveToCartButton(bookId: string): Locator {
    return this.page.locator(`#wishlist-move-to-cart-${bookId}`);
  }

  private getRemoveButton(bookId: string): Locator {
    return this.page.locator(`#wishlist-remove-${bookId}`);
  }

  // Public Action Methods
  public async openWishlist(): Promise<void> {
    await this.ensureNavElementVisible(this.navWishlistLink);
    const responsePromise = this.page.waitForResponse(
      (res) => res.url().includes('/api/wishlist') && res.request().method() === 'GET' && res.status() === 200,
    );
    await this.doClick(this.navWishlistLink, 'Clicking Wishlist link in navbar');
    await responsePromise;
    await this.waitForWishlistLoaded();
  }

  public async navigateToWishlist(baseUrl: string): Promise<void> {
    const cleanBase = baseUrl.replace(/\/+$/, '');
    await this.logMessage('INFO', `Navigating to wishlist page: ${cleanBase}/wishlist`);
    await this.page.goto(`${cleanBase}/wishlist`);
  }

  public async waitForWishlistLoaded(): Promise<void> {
    await this.wishlistContainer.waitFor({ state: 'visible', timeout: 30000 });
    await this.wishlistList.or(this.emptyState).first().waitFor({ state: 'visible', timeout: 30000 });
  }

  public async getWishlistBookIds(): Promise<string[]> {
    return await this.wishlistItems.evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-book-id')).filter((id): id is string => Boolean(id)),
    );
  }

  public async getItemPriorityText(bookId: string): Promise<string> {
    return (await this.doGetText(this.getPriorityBadge(bookId), `Reading priority badge for book ${bookId}`)).trim();
  }

  public async dragItemToItem(sourceBookId: string, targetBookId: string): Promise<void> {
    const source = this.getWishlistItem(sourceBookId);
    const target = this.getWishlistItem(targetBookId);
    await source.waitFor({ state: 'visible', timeout: 15000 });
    await target.waitFor({ state: 'visible', timeout: 15000 });

    const responsePromise = this.page.waitForResponse(
      (res) => res.url().includes('/api/wishlist/reorder') && res.request().method() === 'PUT' && res.status() === 200,
    );
    await this.logMessage('INFO', `Dragging wishlist book ${sourceBookId} onto book ${targetBookId}`);
    await source.dragTo(target);
    await responsePromise;
  }

  public async moveItemUp(bookId: string): Promise<void> {
    const responsePromise = this.page.waitForResponse(
      (res) => res.url().includes('/api/wishlist/reorder') && res.request().method() === 'PUT' && res.status() === 200,
    );
    await this.doClick(this.getMoveUpButton(bookId), `Moving wishlist book ${bookId} up`);
    await responsePromise;
  }

  public async moveItemDown(bookId: string): Promise<void> {
    const responsePromise = this.page.waitForResponse(
      (res) => res.url().includes('/api/wishlist/reorder') && res.request().method() === 'PUT' && res.status() === 200,
    );
    await this.doClick(this.getMoveDownButton(bookId), `Moving wishlist book ${bookId} down`);
    await responsePromise;
  }

  public async moveItemToCart(bookId: string): Promise<void> {
    const responsePromise = this.page.waitForResponse(
      (res) => res.url().includes(`/api/wishlist/${encodeURIComponent(bookId)}/move-to-cart`) && res.request().method() === 'POST' && res.status() === 200,
    );
    await this.doClick(this.getMoveToCartButton(bookId), `Moving wishlist book ${bookId} to cart`);
    await responsePromise;
    await expect(this.getWishlistItem(bookId)).toBeHidden({ timeout: 15000 });
  }

  public async removeItem(bookId: string): Promise<void> {
    const expectedPath = `/api/wishlist/${encodeURIComponent(bookId)}`;
    const responsePromise = this.page.waitForResponse((res) => {
      if (res.request().method() !== 'DELETE' || res.status() !== 200) return false;
      try {
        return new URL(res.url()).pathname === expectedPath;
      } catch {
        return false;
      }
    });
    await this.doClick(this.getRemoveButton(bookId), `Removing wishlist book ${bookId}`);
    await responsePromise;
    await expect(this.getWishlistItem(bookId)).toBeHidden({ timeout: 15000 });
  }

  public async clearWishlist(): Promise<void> {
    const responsePromise = this.page.waitForResponse(
      (res) => res.url().endsWith('/api/wishlist') && res.request().method() === 'DELETE' && res.status() === 200,
    );
    await this.doClick(this.clearButton, 'Clicking Clear Wishlist button');
    await responsePromise;
    await this.emptyState.waitFor({ state: 'visible', timeout: 15000 });
  }

  public async isEmptyStateVisible(): Promise<boolean> {
    return await this.doesElementExist(this.emptyState, 'Checking if wishlist empty state is visible');
  }

  public async getStatusText(): Promise<string> {
    return (await this.doGetText(this.statusBanner, 'Reading wishlist live status text')).trim();
  }
}
