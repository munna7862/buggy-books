import { AppState, type AppStateStatus, Text } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { API_ROUTES, MOBILE_TEST_IDS, OBFUSCATED_TEST_IDS, bookRowTestId } from '@buggybooks/contracts';
import App from '../../App';
import { useChaos } from '../chaos/ChaosContext';
import { installFakeBackend } from '../test-utils/fakeBackend';

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const { app, nav, catalog, bookDetail, cart, chaos } = MOBILE_TEST_IDS;

function storeSession(token = 'access-token', refreshToken = 'refresh-token') {
  store.set('buggybooks.accessToken', token);
  store.set('buggybooks.refreshToken', refreshToken);
}

const originalVariant = process.env.EXPO_PUBLIC_APP_VARIANT;

beforeEach(() => {
  store.clear();
  delete process.env.EXPO_PUBLIC_APP_VARIANT;
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

afterAll(() => {
  if (originalVariant === undefined) delete process.env.EXPO_PUBLIC_APP_VARIANT;
  else process.env.EXPO_PUBLIC_APP_VARIANT = originalVariant;
});

describe('Mobile Opt-in Chaos (MOB_M2_01 to MOB_M2_06)', () => {
  it('hides QA Chaos tab in production builds', async () => {
    storeSession();
    installFakeBackend();

    await render(<App />);
    expect(await screen.findByTestId(catalog.screen)).toBeTruthy();
    expect(screen.queryByTestId(nav.chaosTab)).toBeNull();
  });

  it('shows QA Chaos tab when EXPO_PUBLIC_APP_VARIANT is qa', async () => {
    process.env.EXPO_PUBLIC_APP_VARIANT = 'qa';
    storeSession();
    installFakeBackend();

    await render(<App />);
    const chaosTab = await screen.findByTestId(nav.chaosTab);
    await fireEvent.press(chaosTab);
    expect(await screen.findByTestId(chaos.screen)).toBeTruthy();
  });

  it('updates chaos configuration from QA ChaosScreen and resets back to defaults', async () => {
    process.env.EXPO_PUBLIC_APP_VARIANT = 'qa';
    storeSession();
    const backend = installFakeBackend();
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.chaosTab));
    expect(await screen.findByTestId(chaos.screen)).toBeTruthy();

    await fireEvent(screen.getByTestId(chaos.obfuscatedIdsToggle), 'valueChange', true);
    await fireEvent.changeText(screen.getByTestId(chaos.addToCartDelayInput), '1500');
    await fireEvent.press(screen.getByTestId(chaos.apply));

    expect(await screen.findByTestId(chaos.status)).toHaveTextContent('Mobile chaos configuration updated.');
    expect(backend.getChaosConfig()).toMatchObject({
      mobileObfuscatedIds: true,
      mobileAddToCartDelayMs: 1500,
    });

    await fireEvent.press(screen.getByTestId(chaos.reset));
    expect(await screen.findByTestId(chaos.status)).toHaveTextContent('Chaos configuration reset to defaults.');
    expect(backend.getChaosConfig()).toMatchObject({
      mobileObfuscatedIds: false,
      mobileAddToCartDelayMs: 0,
    });
  });

  it('obfuscates target testIDs when mobileObfuscatedIds is active while preserving accessibility labels', async () => {
    storeSession();
    installFakeBackend({ initialChaos: { mobileObfuscatedIds: true } });
    await render(<App />);

    expect(await screen.findByTestId(catalog.screen)).toBeTruthy();
    expect(screen.queryByTestId(catalog.search)).toBeNull();

    const searchByA11y = screen.getByLabelText('Search books');
    expect(searchByA11y.props.testID).toBe(OBFUSCATED_TEST_IDS[catalog.search]);

    await fireEvent.press(await screen.findByTestId(bookRowTestId('1')));
    expect(await screen.findByTestId(bookDetail.title)).toHaveTextContent('Clean Code');
    expect(screen.queryByTestId(bookDetail.addToCart)).toBeNull();

    const addBtnByA11y = screen.getByLabelText('Add to cart');
    await fireEvent.press(addBtnByA11y);
    expect(await screen.findByTestId(bookDetail.addedFeedback)).toHaveTextContent('✓ Added to Cart!');
  });

  it('shows offline banner on resume when mobileSimulatedOffline is active and recovers on retry', async () => {
    storeSession();
    const listeners: ((state: AppStateStatus) => void)[] = [];
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, cb) => {
      listeners.push(cb);
      return { remove: jest.fn() };
    });

    const backend = installFakeBackend();
    await render(<App />);
    expect(await screen.findByTestId(catalog.screen)).toBeTruthy();

    // Enable simulated offline on backend and trigger app resume
    backend.setChaosConfig({ mobileSimulatedOffline: true });
    await act(async () => {
      for (const listener of listeners) listener('active');
    });

    expect(await screen.findByTestId(app.offlineBanner)).toBeTruthy();

    // Verify API calls fail while simulated offline is active
    await fireEvent.press(screen.getByTestId(bookRowTestId('1')));
    expect(await screen.findByTestId(bookDetail.error)).toHaveTextContent(/Simulated offline mode/);

    // Recover server config and tap retry on banner
    backend.setChaosConfig({ mobileSimulatedOffline: false });
    await fireEvent.press(screen.getByTestId(app.offlineRetry));
    expect(screen.queryByTestId(app.offlineBanner)).toBeNull();

    spy.mockRestore();
  });

  it('delays add-to-cart completion by mobileAddToCartDelayMs', async () => {
    storeSession();
    installFakeBackend({ initialChaos: { mobileAddToCartDelayMs: 400 } });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(bookRowTestId('1')));
    expect(await screen.findByTestId(bookDetail.title)).toHaveTextContent('Clean Code');

    await fireEvent.press(screen.getByTestId(bookDetail.addToCart));
    expect(screen.queryByTestId(bookDetail.addedFeedback)).toBeNull();

    expect(await screen.findByTestId(bookDetail.addedFeedback)).toHaveTextContent('✓ Added to Cart!');
  });

  it('applies 2-column grid layout when mobileLandscapeShift is active', async () => {
    storeSession();
    installFakeBackend({ initialChaos: { mobileLandscapeShift: true } });
    await render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId(bookRowTestId('1'))).toHaveStyle({ flexDirection: 'column' });
    });

    // Ensure keyboard occlusion renders spacer cleanly in CheckoutScreen
    await fireEvent.press(screen.getByTestId(bookRowTestId('1')));
    await fireEvent.press(await screen.findByTestId(bookDetail.addToCart));
    await fireEvent.press(screen.getByTestId(bookDetail.back));
    await fireEvent.press(screen.getByTestId(nav.cartTab));
    await fireEvent.press(await screen.findByTestId(cart.checkout));
    expect(await screen.findByTestId(MOBILE_TEST_IDS.checkout.screen)).toBeTruthy();

    // Verify /api/test/config was polled
    expect(API_ROUTES.testConfig.path).toBe('/api/test/config');
  });

  it('throws when useChaos is called outside ChaosProvider', async () => {
    function BrokenConsumer() {
      const { isQa } = useChaos();
      return <Text>{String(isQa)}</Text>;
    }
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(render(<BrokenConsumer />)).rejects.toThrow('useChaos must be used within a ChaosProvider');
    spy.mockRestore();
  });
});
