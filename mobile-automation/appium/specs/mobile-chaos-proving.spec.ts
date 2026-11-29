import { addFeature, addStory, addTestId } from '@wdio/allure-reporter';
import { MOBILE_TEST_IDS, SEEDED_BOOKS, SEEDED_USERS } from '@buggybooks/contracts';
import { LoginScreen } from '../screens/login.screen.js';
import { CatalogScreen } from '../screens/catalog.screen.js';
import { BookDetailScreen } from '../screens/book-detail.screen.js';
import { NavigationBar } from '../screens/navigation.bar.js';
import { MobileApiUtil } from '../utils/mobile-api.util.js';

describe('Appium Proving Ground - Mobile Chaos Anti-Patterns', () => {
  const api = new MobileApiUtil();
  const loginScreen = new LoginScreen();
  const catalogScreen = new CatalogScreen();
  const bookDetailScreen = new BookDetailScreen();
  const navBar = new NavigationBar();

  beforeEach(async () => {
    await api.resetBackend();
  });

  afterEach(async () => {
    await api.resetBackend();
  });

  it('MOB_M3_03: handles obfuscated testIDs via accessibilityLabel fallback', async () => {
    await addFeature('Mobile Chaos');
    await addStory('Obfuscated Test IDs');
    await addTestId('MOB_M3_03');

    await api.setChaosConfig({ mobileObfuscatedIds: true });
    await loginScreen.relaunchApp(MOBILE_TEST_IDS.login.screen, { clearData: true });

    const user = SEEDED_USERS.testuser;
    const targetBook = SEEDED_BOOKS[2];

    await loginScreen.login(user.username, user.password);
    await catalogScreen.waitForReady();

    // Prove the hurdle exists: baseline testID is absent when mobileObfuscatedIds is on
    const baselineSearchVisible = await catalogScreen.hasBaselineSearchId();
    await catalogScreen.verifyValue(baselineSearchVisible, false, 'Baseline catalog-search testID is obfuscated');

    // Screen object transparently falls back to accessibilityLabel
    await catalogScreen.searchBooks('1984');
    await catalogScreen.waitForBookVisible(targetBook.id);
    await catalogScreen.openBook(targetBook.id);

    await bookDetailScreen.waitForReady();
    const baselineAddVisible = await bookDetailScreen.hasBaselineAddToCartId();
    await bookDetailScreen.verifyValue(baselineAddVisible, false, 'Baseline add-to-cart testID is obfuscated');

    await bookDetailScreen.addToCart();
    await bookDetailScreen.waitForAddedFeedback();
  });

  it('MOB_M3_04: displays simulated offline banner and recovers on backend reset + Retry', async () => {
    await addFeature('Mobile Chaos');
    await addStory('Simulated Offline Mode');
    await addTestId('MOB_M3_04');

    await loginScreen.relaunchApp(MOBILE_TEST_IDS.login.screen, { clearData: true });
    const user = SEEDED_USERS.testuser;
    const targetBook = SEEDED_BOOKS[2];
    await loginScreen.login(user.username, user.password);
    await catalogScreen.waitForReady();
    await catalogScreen.waitForBookVisible(SEEDED_BOOKS[0].id);

    await api.setChaosConfig({ mobileSimulatedOffline: true });
    await catalogScreen.backgroundAndResume(1);

    await navBar.waitForOfflineBannerVisible();
    await catalogScreen.searchBooks('1984');
    await catalogScreen.waitForErrorVisible();

    await api.resetBackend();
    await navBar.tapOfflineRetry();
    await navBar.waitForOfflineBannerDismissed();

    await catalogScreen.tapRetry();
    await catalogScreen.waitForBookVisible(targetBook.id);
  });
});
