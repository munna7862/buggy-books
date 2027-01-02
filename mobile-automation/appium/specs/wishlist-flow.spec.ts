import { addFeature, addStory, addTestId } from '@wdio/allure-reporter';
import { MOBILE_TEST_IDS, SEEDED_BOOKS, SEEDED_USERS } from '@buggybooks/contracts';
import { LoginScreen } from '../screens/login.screen.js';
import { CatalogScreen } from '../screens/catalog.screen.js';
import { BookDetailScreen } from '../screens/book-detail.screen.js';
import { WishlistScreen } from '../screens/wishlist.screen.js';
import { CartScreen } from '../screens/cart.screen.js';
import { NavigationBar } from '../screens/navigation.bar.js';
import { MobileApiUtil } from '../utils/mobile-api.util.js';

describe('Appium Proving Ground - Mobile Wishlist Parity', () => {
  const api = new MobileApiUtil();
  const loginScreen = new LoginScreen();
  const catalogScreen = new CatalogScreen();
  const bookDetailScreen = new BookDetailScreen();
  const wishlistScreen = new WishlistScreen();
  const cartScreen = new CartScreen();
  const navBar = new NavigationBar();

  beforeEach(async () => {
    await api.resetBackend();
    await loginScreen.relaunchApp(MOBILE_TEST_IDS.login.screen, { clearData: true });
  });

  afterEach(async () => {
    await api.resetBackend();
  });

  it('MOB_M3_05: saves books to wishlist, reorders priority, moves item to cart, and clears wishlist', async () => {
    await addFeature('Mobile Wishlist Parity');
    await addStory('Save, Reorder, Move to Cart & Clear');
    await addTestId('MOB_M3_05');

    const user = SEEDED_USERS.testuser;
    const firstBook = SEEDED_BOOKS[0];
    const secondBook = SEEDED_BOOKS[2];

    await loginScreen.login(user.username, user.password);
    await catalogScreen.waitForReady();

    await catalogScreen.openBook(firstBook.id);
    await bookDetailScreen.waitForReady();
    await bookDetailScreen.saveToWishlist();
    await bookDetailScreen.waitForWishlistFeedback();
    await bookDetailScreen.goBackToCatalog();

    await catalogScreen.openBook(secondBook.id);
    await bookDetailScreen.waitForReady();
    await bookDetailScreen.saveToWishlist();
    await bookDetailScreen.waitForWishlistFeedback();
    await bookDetailScreen.goBackToCatalog();

    await navBar.waitForWishlistBadgeText('2');

    await navBar.openWishlist();
    await wishlistScreen.waitForReady();
    await wishlistScreen.waitForItemVisible(firstBook.id);
    await wishlistScreen.waitForItemVisible(secondBook.id);
    await wishlistScreen.verifyValue(await wishlistScreen.getItemPriority(firstBook.id), '#1', 'First book starts at #1');
    await wishlistScreen.verifyValue(await wishlistScreen.getItemPriority(secondBook.id), '#2', 'Second book starts at #2');

    await wishlistScreen.moveItemUp(secondBook.id);
    await wishlistScreen.waitForItemPriority(secondBook.id, '#1');
    await wishlistScreen.waitForItemPriority(firstBook.id, '#2');

    await wishlistScreen.moveItemToCart(secondBook.id);
    await navBar.waitForCartBadgeText('1');
    await navBar.waitForWishlistBadgeText('1');
    await wishlistScreen.waitForItemPriority(firstBook.id, '#1');

    await wishlistScreen.clearWishlist();
    await wishlistScreen.waitForEmpty();
    await navBar.waitForWishlistBadgeHidden();

    await navBar.openCart();
    await cartScreen.waitForReady();
    await cartScreen.waitForItemVisible(secondBook.id);
  });
});
