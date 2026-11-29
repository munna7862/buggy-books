import { addFeature, addStory, addTestId } from '@wdio/allure-reporter';
import { MOBILE_TEST_IDS, SEEDED_BOOKS, SEEDED_USERS } from '@buggybooks/contracts';
import { LoginScreen } from '../screens/login.screen.js';
import { CatalogScreen } from '../screens/catalog.screen.js';
import { BookDetailScreen } from '../screens/book-detail.screen.js';
import { CartScreen } from '../screens/cart.screen.js';
import { CheckoutScreen } from '../screens/checkout.screen.js';
import { OrdersScreen } from '../screens/orders.screen.js';
import { NavigationBar } from '../screens/navigation.bar.js';
import { MobileApiUtil } from '../utils/mobile-api.util.js';

describe('Appium Proving Ground - Checkout Chaos Resilience', () => {
  const api = new MobileApiUtil();
  const loginScreen = new LoginScreen();
  const catalogScreen = new CatalogScreen();
  const bookDetailScreen = new BookDetailScreen();
  const cartScreen = new CartScreen();
  const checkoutScreen = new CheckoutScreen();
  const ordersScreen = new OrdersScreen();
  const navBar = new NavigationBar();

  beforeEach(async () => {
    await api.resetBackend();
    await loginScreen.relaunchApp(MOBILE_TEST_IDS.login.screen, { clearData: true });
  });

  afterEach(async () => {
    await api.resetBackend();
  });

  it('MOB_M3_02: recovers from checkout chaos 500 via Retry banner and verifies order in Orders history', async () => {
    await addFeature('Mobile Checkout Resilience');
    await addStory('Flaky Checkout Recovery');
    await addTestId('MOB_M3_02');

    const user = SEEDED_USERS.testuser;
    const book = SEEDED_BOOKS[0];

    await loginScreen.login(user.username, user.password);
    await catalogScreen.waitForReady();
    await catalogScreen.waitForBookVisible(book.id);
    await catalogScreen.openBook(book.id);

    await bookDetailScreen.waitForReady();
    await bookDetailScreen.addToCart();
    await bookDetailScreen.waitForAddedFeedback();
    await bookDetailScreen.goBackToCatalog();

    await navBar.openCart();
    await cartScreen.waitForReady();
    await cartScreen.proceedToCheckout();

    await checkoutScreen.waitForReady();
    await checkoutScreen.fillCheckoutForm('Jane', 'Doe', '4111222233334444');

    // Inject deterministic payment failure before submitting
    await api.setChaosConfig({ checkoutFailureRate: 1 });
    await checkoutScreen.submitOrder();
    await checkoutScreen.waitForRetryBanner();

    // Clear failure chaos via config update (without resetting backend cart state) and retry
    await api.setChaosConfig({ checkoutFailureRate: 0 });
    await checkoutScreen.tapRetryPayment();

    const orderId = await checkoutScreen.waitForConfirmation();
    await checkoutScreen.verifyCondition(orderId.trim().length > 0, `Order ID confirmed (${orderId})`);

    await checkoutScreen.continueAfterConfirmation();
    await ordersScreen.waitForReady();
    await ordersScreen.waitForOrdersList();
    await ordersScreen.waitForOrderWithBookTitle(book.title);
  });
});
