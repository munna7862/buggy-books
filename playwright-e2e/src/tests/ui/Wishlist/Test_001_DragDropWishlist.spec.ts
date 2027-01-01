import { test, expect } from '../../../core/base/base.fixture';
import { envConfig } from '../../../config/env.config';
import TestData from '../../../test-data/ui/Wishlist/Test_001_DragDropWishlist.json';

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Drag-and-Drop Reading Wishlist', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${envConfig.apiBaseUrl}/api/test/reset`);
  });

  test.afterEach(async ({ request }) => {
    await request.post(`${envConfig.apiBaseUrl}/api/test/reset`);
  });

  test('UI_WISH_01: Save Books from Catalog and Reorder Wishlist via Drag-and-Drop with Reload Persistence @smoke @regression', async ({
    signUpPage,
    catalogPage,
    wishlistPage,
    commonFunctions,
    page,
  }) => {
    const testUser = TestData.USER_PREFIX + commonFunctions.generateRandomString(6);

    await test.step('Register user and save three books from Catalog to Wishlist', async () => {
      await page.goto(envConfig.baseUrl);
      await signUpPage.clickSignUp();
      await signUpPage.registerNewUser(`Full ${testUser}`, testUser, TestData.PASSWORD, TestData.PASSWORD);

      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.getBooksCount();
      for (const bookId of TestData.BOOK_IDS) {
        await catalogPage.saveBookToWishlist(bookId);
      }
    });

    await test.step('Open Wishlist and verify initial priority order', async () => {
      await wishlistPage.openWishlist();
      const initialIds = await wishlistPage.getWishlistBookIds();
      await commonFunctions.verifyValue(
        JSON.stringify(initialIds),
        JSON.stringify(TestData.EXPECTED_INITIAL_ORDER),
        'Verifying initial wishlist book order matches added order',
      );
      await commonFunctions.verifyValue(await wishlistPage.getItemPriorityText('1'), '#1', 'Verifying Book 1 priority #1');
      await commonFunctions.verifyValue(await wishlistPage.getItemPriorityText('3'), '#3', 'Verifying Book 3 priority #3');
    });

    await test.step('Drag Book 3 onto Book 1 and verify reordered list persists across page reload', async () => {
      await wishlistPage.dragItemToItem('3', '1');
      await expect.poll(async () => wishlistPage.getWishlistBookIds()).toEqual(TestData.EXPECTED_DRAG_ORDER);
      await commonFunctions.verifyValue(await wishlistPage.getItemPriorityText('3'), '#1', 'Verifying Book 3 moved to priority #1');
      await commonFunctions.verifyValue(await wishlistPage.getItemPriorityText('1'), '#2', 'Verifying Book 1 moved to priority #2');
      await commonFunctions.verifyValue(await wishlistPage.getItemPriorityText('2'), '#3', 'Verifying Book 2 moved to priority #3');

      await page.reload();
      await wishlistPage.waitForWishlistLoaded();
      const persistedIds = await wishlistPage.getWishlistBookIds();
      await commonFunctions.verifyValue(
        JSON.stringify(persistedIds),
        JSON.stringify(TestData.EXPECTED_DRAG_ORDER),
        'Verifying dragged wishlist order persisted across reload',
      );
    });
  });

  test('UI_WISH_02: Reorder Wishlist with Accessible Move Up and Move Down Controls @regression', async ({
    signUpPage,
    catalogPage,
    wishlistPage,
    commonFunctions,
    page,
  }) => {
    const testUser = TestData.USER_PREFIX + commonFunctions.generateRandomString(6);

    await test.step('Register user, save three books, and open Wishlist', async () => {
      await page.goto(envConfig.baseUrl);
      await signUpPage.clickSignUp();
      await signUpPage.registerNewUser(`Full ${testUser}`, testUser, TestData.PASSWORD, TestData.PASSWORD);

      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.getBooksCount();
      for (const bookId of TestData.BOOK_IDS) {
        await catalogPage.saveBookToWishlist(bookId);
      }
      await wishlistPage.openWishlist();
    });

    await test.step('Click Move Down on Book 1 and assert priority order and live status update', async () => {
      await wishlistPage.moveItemDown('1');
      await expect.poll(async () => wishlistPage.getWishlistBookIds()).toEqual(TestData.EXPECTED_BUTTON_ORDER);
      await commonFunctions.verifyValue(await wishlistPage.getItemPriorityText('2'), '#1', 'Verifying Book 2 promoted to #1');
      await commonFunctions.verifyValue(await wishlistPage.getItemPriorityText('1'), '#2', 'Verifying Book 1 moved to #2');
      await commonFunctions.verifyCondition(
        (await wishlistPage.getStatusText()).includes('priority #2'),
        'Verifying accessible live status message announces new priority',
      );
    });
  });

  test('UI_WISH_03: Move Wishlist Item to Cart, Remove Item, and Clear Wishlist @regression', async ({
    signUpPage,
    catalogPage,
    cartPage,
    wishlistPage,
    commonFunctions,
    page,
  }) => {
    const testUser = TestData.USER_PREFIX + commonFunctions.generateRandomString(6);

    await test.step('Register user, save three books, and open Wishlist', async () => {
      await page.goto(envConfig.baseUrl);
      await signUpPage.clickSignUp();
      await signUpPage.registerNewUser(`Full ${testUser}`, testUser, TestData.PASSWORD, TestData.PASSWORD);

      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.getBooksCount();
      for (const bookId of TestData.BOOK_IDS) {
        await catalogPage.saveBookToWishlist(bookId);
      }
      await wishlistPage.openWishlist();
    });

    await test.step('Move Book 1 to Cart, remove Book 2, and clear remaining item', async () => {
      await wishlistPage.moveItemToCart('1');
      await commonFunctions.verifyValue(
        JSON.stringify(await wishlistPage.getWishlistBookIds()),
        JSON.stringify(['2', '3']),
        'Verifying Book 1 removed from wishlist after Move to Cart',
      );

      await wishlistPage.removeItem('2');
      await commonFunctions.verifyValue(await wishlistPage.getItemPriorityText('3'), '#1', 'Verifying Book 3 re-indexed to #1');

      await wishlistPage.clearWishlist();
      await commonFunctions.verifyValue(
        await wishlistPage.isEmptyStateVisible(),
        true,
        'Verifying empty state shown after clearing wishlist',
      );
    });

    await test.step('Verify moved book appears in Cart', async () => {
      await cartPage.openCart();
      const cartCount = await cartPage.getCartItemsCount();
      await commonFunctions.verifyValue(cartCount, 1, 'Verifying Cart has 1 moved book');
    });
  });

  test('UI_WISH_04: Protected Route Guard Redirects Unauthenticated Wishlist Navigation to Login @regression', async ({
    wishlistPage,
    commonFunctions,
    page,
  }) => {
    await test.step('Navigate directly to /wishlist without session and verify redirect to /login', async () => {
      await wishlistPage.navigateToWishlist(envConfig.baseUrl);
      await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
      await commonFunctions.verifyCondition(page.url().includes('/login'), 'Verifying unauthenticated /wishlist redirects to /login');
    });
  });
});
