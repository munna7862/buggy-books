import { test, expect } from '../../../core/base/base.fixture';
import { envConfig } from '../../../config/env.config';
import TestData from '../../../test-data/ui/BookCatalog/Test_003_VirtualizedInfiniteScrollCatalog.json';

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Virtualized Infinite-Scroll Catalog Hurdle', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${envConfig.apiBaseUrl}/api/test/reset`);
  });

  test.afterEach(async ({ request }) => {
    await request.post(`${envConfig.apiBaseUrl}/api/test/reset`);
  });

  test('UI_VIRT_01: Progressive Infinite Scroll Loads All Books While Recycling Offscreen DOM Rows and Supports Add to Cart @smoke @regression @chaos', async ({
    request,
    signUpPage,
    catalogPage,
    cartPage,
    commonFunctions,
    page,
  }) => {
    const testUser = TestData.USER_PREFIX + commonFunctions.generateRandomString(6);

    await test.step('Register user and enable useVirtualizedCatalog via chaos API', async () => {
      await page.goto(envConfig.baseUrl);
      await signUpPage.clickSignUp();
      await signUpPage.registerNewUser(`Full ${testUser}`, testUser, TestData.PASSWORD, TestData.PASSWORD);

      const cfgRes = await request.post(`${envConfig.apiBaseUrl}/api/test/config`, {
        data: { useVirtualizedCatalog: true },
      });
      expect(cfgRes.status()).toBe(200);
    });

    await test.step('Open Catalog and verify initial virtualized batch and hidden pagination', async () => {
      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.waitForVirtualCatalogLoaded();

      await commonFunctions.verifyValue(await catalogPage.isVirtualCatalogVisible(), true, 'Verifying virtualized viewport is visible');
      await commonFunctions.verifyValue(await catalogPage.isPaginationVisible(), false, 'Verifying classic pagination is hidden');

      const stats = await catalogPage.getVirtualCatalogStats();
      await commonFunctions.verifyValue(stats.loadedCount, TestData.INITIAL_LIMIT, 'Verifying initial batch loaded 5 books');
      await commonFunctions.verifyValue(stats.totalBooks, TestData.TOTAL_BOOKS, 'Verifying total books count is 15');
      await commonFunctions.verifyCondition(stats.renderedCount < stats.loadedCount, 'Verifying DOM windowing mounts fewer rows than loaded batch');
      await commonFunctions.verifyValue(await catalogPage.isVirtualBookRowVisible(TestData.TARGET_BOTTOM_BOOK_ID), false, 'Verifying Book 15 is not initially in DOM');
    });

    await test.step('Scroll progressively to Book 15, verify DOM recycling and end marker, and add Book 15 to cart', async () => {
      await catalogPage.scrollVirtualCatalogUntilBookVisible(TestData.TARGET_BOTTOM_BOOK_ID);

      const bottomStats = await catalogPage.getVirtualCatalogStats();
      await commonFunctions.verifyValue(bottomStats.loadedCount, TestData.TOTAL_BOOKS, 'Verifying all 15 books loaded after scrolling');
      await commonFunctions.verifyCondition(bottomStats.renderedCount < TestData.TOTAL_BOOKS, 'Verifying DOM windowing remains active at bottom');
      await commonFunctions.verifyValue(await catalogPage.isVirtualBookRowVisible(TestData.TOP_BOOK_ID), false, 'Verifying Book 1 was recycled out of DOM at bottom');
      await commonFunctions.verifyValue(await catalogPage.isVirtualEndMarkerVisible(), true, 'Verifying end-of-catalog marker is visible');

      await catalogPage.addBookToCart(Number(TestData.TARGET_BOTTOM_BOOK_ID));
      await cartPage.openCart();
      await commonFunctions.verifyValue(await cartPage.getCartItemsCount(), 1, 'Verifying Cart contains 1 book');
      await commonFunctions.verifyCondition(
        (await cartPage.getCartItemText()).includes('Don Quixote de la Repository'),
        'Verifying Cart contains Book 15 (Don Quixote de la Repository)',
      );
    });
  });

  test('UI_VIRT_02: Search Filters Infinite Scroll and Clear Resets Viewport Back to Top @regression @chaos', async ({
    request,
    catalogPage,
    commonFunctions,
  }) => {
    await test.step('Enable useVirtualizedCatalog and load catalog', async () => {
      const cfgRes = await request.post(`${envConfig.apiBaseUrl}/api/test/config`, {
        data: { useVirtualizedCatalog: true },
      });
      expect(cfgRes.status()).toBe(200);
      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.waitForVirtualCatalogLoaded();
    });

    await test.step('Search Classic, scroll to load all 8 matching books, then clear search', async () => {
      await catalogPage.searchBooks(TestData.SEARCH_TERM);
      await expect.poll(async () => (await catalogPage.getVirtualCatalogStats()).totalBooks).toBe(TestData.EXPECTED_SEARCH_TOTAL);
      const resultText = await catalogPage.getResultCountText();
      await commonFunctions.verifyCondition(resultText.includes(`${TestData.EXPECTED_SEARCH_TOTAL} results for "${TestData.SEARCH_TERM}"`), 'Verifying search count text matches 8 Classic books');

      await catalogPage.scrollVirtualCatalogUntilBookVisible(TestData.TARGET_BOTTOM_BOOK_ID);
      await expect.poll(async () => (await catalogPage.getVirtualCatalogStats()).loadedCount).toBe(TestData.EXPECTED_SEARCH_TOTAL);
      await commonFunctions.verifyValue(await catalogPage.isVirtualEndMarkerVisible(), true, 'Verifying end marker visible after loading all search matches');

      await catalogPage.clearSearch();
      await expect.poll(async () => (await catalogPage.getVirtualCatalogStats()).totalBooks).toBe(TestData.TOTAL_BOOKS);
      const resetStats = await catalogPage.getVirtualCatalogStats();
      await commonFunctions.verifyValue(resetStats.windowStart, 0, 'Verifying viewport reset to windowStart 0 after clear');
      await commonFunctions.verifyValue(resetStats.loadedCount, TestData.INITIAL_LIMIT, 'Verifying initial batch size restored after clear');
      await commonFunctions.verifyValue(await catalogPage.isVirtualBookRowVisible(TestData.TOP_BOOK_ID), true, 'Verifying Book 1 is rendered again at top after clearing search');
    });
  });

  test('UI_VIRT_03: Activate Virtualized Infinite-Scroll Catalog via Chaos Control Dashboard @regression @chaos', async ({
    chaosDashboardPage,
    catalogPage,
    commonFunctions,
  }) => {
    await test.step('Enable virtualized catalog toggle from Chaos Dashboard and apply', async () => {
      await chaosDashboardPage.navigateToDashboard(envConfig.baseUrl);
      await commonFunctions.verifyValue(await chaosDashboardPage.isVirtualizedCatalogToggleChecked(), false, 'Verifying virtualized catalog toggle defaults to unchecked');
      await chaosDashboardPage.toggleVirtualizedCatalog(true);
      await commonFunctions.verifyValue(await chaosDashboardPage.isVirtualizedCatalogToggleChecked(), true, 'Verifying virtualized catalog toggle is checked');
      await chaosDashboardPage.applyChaosConfig();
    });

    await test.step('Navigate to Catalog and verify virtualized viewport replaces pagination', async () => {
      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.waitForVirtualCatalogLoaded();
      await commonFunctions.verifyValue(await catalogPage.isVirtualCatalogVisible(), true, 'Verifying virtualized catalog viewport is visible');
      await commonFunctions.verifyValue(await catalogPage.isPaginationVisible(), false, 'Verifying classic pagination bar is hidden');
    });

    await test.step('Disable toggle from Chaos Dashboard and confirm classic pagination returns', async () => {
      await chaosDashboardPage.navigateToDashboard(envConfig.baseUrl);
      await chaosDashboardPage.toggleVirtualizedCatalog(false);
      await chaosDashboardPage.applyChaosConfig();

      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.waitForBookCardsVisible();
      await commonFunctions.verifyValue(await catalogPage.isVirtualCatalogVisible(), false, 'Verifying virtualized catalog viewport is hidden');
      await commonFunctions.verifyValue(await catalogPage.isPaginationVisible(), true, 'Verifying classic pagination bar is restored');
    });
  });
});
