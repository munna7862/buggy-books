import { addFeature, addStory, addTestId } from '@wdio/allure-reporter';
import { MOBILE_TEST_IDS, SEEDED_BOOKS, SEEDED_USERS } from '@buggybooks/contracts';
import { LoginScreen } from '../screens/login.screen.js';
import { CatalogScreen } from '../screens/catalog.screen.js';
import { BookDetailScreen } from '../screens/book-detail.screen.js';
import { CartScreen } from '../screens/cart.screen.js';
import { NavigationBar } from '../screens/navigation.bar.js';
import { MobileApiUtil } from '../utils/mobile-api.util.js';

describe('Appium Proving Ground - Core Auth, Catalog & Cart', () => {
  const api = new MobileApiUtil();
  const loginScreen = new LoginScreen();
  const catalogScreen = new CatalogScreen();
  const bookDetailScreen = new BookDetailScreen();
  const cartScreen = new CartScreen();
  const navBar = new NavigationBar();

  beforeEach(async () => {
    await api.resetBackend();
    await loginScreen.relaunchApp(MOBILE_TEST_IDS.login.screen, { clearData: true });
  });

  afterEach(async () => {
    await api.resetBackend();
  });

  it('MOB_M3_01: signs in, searches catalog, adds book to cart, and verifies badge and cart total', async () => {
    await addFeature('Mobile Core E2E');
    await addStory('Auth, Search & Cart');
    await addTestId('MOB_M3_01');

    const user = SEEDED_USERS.testuser;
    const targetBook = SEEDED_BOOKS[2];

    await loginScreen.login(user.username, user.password);
    await catalogScreen.waitForReady();

    const welcome = await catalogScreen.getWelcomeText();
    await catalogScreen.verifyCondition(welcome.includes(user.username), `Welcome banner mentions ${user.username}`);

    await catalogScreen.searchBooks('1984');
    await catalogScreen.waitForBookVisible(targetBook.id);
    await catalogScreen.openBook(targetBook.id);

    await bookDetailScreen.waitForReady();
    const title = await bookDetailScreen.getTitle();
    await bookDetailScreen.verifyValue(title, targetBook.title, 'Book detail title matches seeded contract');

    await bookDetailScreen.addToCart();
    await bookDetailScreen.waitForAddedFeedback();
    await bookDetailScreen.goBackToCatalog();

    const badge = await navBar.getCartBadgeText();
    await navBar.verifyValue(badge, '1', 'Cart badge increments to 1');

    await navBar.openCart();
    await cartScreen.waitForReady();
    await cartScreen.waitForItemVisible(targetBook.id);
    const total = await cartScreen.getTotalText();
    await cartScreen.verifyCondition(/^\$\d+\.\d{2}$/.test(total), `Cart total formatted cleanly (${total})`);
  });
});
