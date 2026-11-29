import { MOBILE_TEST_IDS, bookRowTestId } from '@buggybooks/contracts';
import { BaseMobileScreen, type MobileElement } from '../core/base-mobile.screen.js';

const ids = MOBILE_TEST_IDS.catalog;
const SEARCH_A11Y_LABEL = 'Search books';
const LOAD_MORE_A11Y_LABEL = 'Load more books';

export class CatalogScreen extends BaseMobileScreen {
  private get screen(): MobileElement {
    return this.byTestId(ids.screen);
  }

  private get welcomeHeader(): MobileElement {
    return this.byTestId(ids.welcome);
  }

  private get bookCountText(): MobileElement {
    return this.byTestId(ids.bookCount);
  }

  private get searchInput(): MobileElement {
    return this.byTestId(ids.search);
  }

  private get errorText(): MobileElement {
    return this.byTestId(ids.error);
  }

  private get retryButton(): MobileElement {
    return this.byTestId(ids.retry);
  }

  private get logoutButton(): MobileElement {
    return this.byTestId(ids.logout);
  }

  private bookRow(bookId: string): MobileElement {
    return this.byTestId(bookRowTestId(bookId));
  }

  public async waitForReady(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.screen, 'Wait for Catalog screen', timeoutMs);
  }

  public async getWelcomeText(): Promise<string> {
    return this.doGetText(this.welcomeHeader, 'Read Catalog welcome header');
  }

  public async hasBaselineSearchId(): Promise<boolean> {
    return this.doesElementExist(this.searchInput, 'Check whether baseline catalog-search ID is visible', 2000);
  }

  public async searchBooks(query: string): Promise<void> {
    const input = await this.resolveWithFallback(ids.search, SEARCH_A11Y_LABEL);
    await this.doEnterText(input, query, `Search catalog for "${query}"`);
  }

  public async waitForBookVisible(bookId: string, timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.bookRow(bookId), `Wait for book row ${bookId}`, timeoutMs);
  }

  public async openBook(bookId: string): Promise<void> {
    const row = this.bookRow(bookId);
    await this.doClick(row, `Open book ${bookId} from catalog`);
  }

  public async tapLoadMore(): Promise<void> {
    const button = await this.resolveWithFallback(ids.loadMore, LOAD_MORE_A11Y_LABEL);
    await this.doClick(button, 'Tap Load more books');
  }

  public async waitForErrorVisible(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.errorText, 'Wait for Catalog error banner', timeoutMs);
  }

  public async tapRetry(): Promise<void> {
    await this.doClick(this.retryButton, 'Tap Retry on Catalog error');
  }

  public async getBookCountText(): Promise<string> {
    return this.doGetText(this.bookCountText, 'Read Catalog book count');
  }

  public async logout(): Promise<void> {
    await this.doClick(this.logoutButton, 'Tap Sign Out on Catalog');
  }
}
