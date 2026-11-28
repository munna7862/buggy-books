import { BackHandler } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { API_ROUTES, MOBILE_TEST_IDS } from '@buggybooks/contracts';
import App from '../../App';
import { installFakeBackend } from '../test-utils/fakeBackend';

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const { nav, cart, checkout, orders } = MOBILE_TEST_IDS;

function storeSession(token = 'access-token', refreshToken = 'refresh-token') {
  store.set('buggybooks.accessToken', token);
  store.set('buggybooks.refreshToken', refreshToken);
}

beforeEach(() => {
  store.clear();
});

describe('Checkout Flow & Resilience (MOB_M1_17)', () => {
  it('validates card digits, strips spaces, submits checkout, and navigates via confirmation or hardware back', async () => {
    storeSession();
    const { requests } = installFakeBackend({
      initialCart: [{ id: '1', title: 'Clean Code', author: 'Robert Martin', price: 30 }],
    });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.cartTab));
    expect(await screen.findByTestId(cart.screen)).toBeTruthy();

    await fireEvent.press(screen.getByTestId(cart.checkout));
    expect(await screen.findByTestId(checkout.screen)).toBeTruthy();
    expect(screen.getByTestId(checkout.summaryTotal)).toHaveTextContent('$30.00');

    // Submit stays disabled with < 16 digits even if spaces make length >= 17
    await fireEvent.changeText(screen.getByTestId(checkout.firstName), 'Jane');
    await fireEvent.changeText(screen.getByTestId(checkout.lastName), 'Doe');
    await fireEvent.changeText(screen.getByTestId(checkout.creditCard), '4111 2222 333 444');
    expect(screen.getByTestId(checkout.submit).props.accessibilityState?.disabled).toBe(true);

    // Valid 16 digits with spaces enables submit and strips spaces in request
    await fireEvent.changeText(screen.getByTestId(checkout.creditCard), '4111 2222 3333 4444');
    expect(screen.getByTestId(checkout.submit).props.accessibilityState?.disabled).toBe(false);

    await fireEvent.press(screen.getByTestId(checkout.submit));

    expect(await screen.findByTestId(checkout.confirmation)).toBeTruthy();
    expect(await screen.findByTestId(checkout.orderId)).toBeTruthy();

    const checkoutReq = requests.find((r) => r.path === API_ROUTES.checkout.path);
    expect(checkoutReq?.body).toEqual({
      firstName: 'Jane',
      lastName: 'Doe',
      creditCard: '4111222233334444',
    });

    await fireEvent.press(screen.getByTestId(checkout.continueShopping));
    expect(await screen.findByTestId(orders.screen)).toBeTruthy();
  });

  it('displays retry banner on 500 error and recovers on retry', async () => {
    storeSession();
    const backend = installFakeBackend({
      initialCart: [{ id: '1', title: 'Clean Code', author: 'Robert Martin', price: 30 }],
      checkoutFails: true,
    });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.cartTab));
    await fireEvent.press(await screen.findByTestId(cart.checkout));
    expect(await screen.findByTestId(checkout.screen)).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId(checkout.firstName), 'Jane');
    await fireEvent.changeText(screen.getByTestId(checkout.lastName), 'Doe');
    await fireEvent.changeText(screen.getByTestId(checkout.creditCard), '4111222233334444');

    // First attempt fails with 500
    await fireEvent.press(screen.getByTestId(checkout.submit));
    expect(await screen.findByTestId(checkout.retryBanner)).toBeTruthy();
    expect(screen.getByTestId(checkout.retryButton)).toBeTruthy();

    // Backend recovers
    backend.setCheckoutFails(false);

    await fireEvent.press(screen.getByTestId(checkout.retryButton));
    expect(await screen.findByTestId(checkout.confirmation)).toBeTruthy();
  });

  it('displays retry banner on network/timeout failure (status 0) and recovers on retry', async () => {
    storeSession();
    const backend = installFakeBackend({
      initialCart: [{ id: '1', title: 'Clean Code', author: 'Robert Martin', price: 30 }],
      checkoutError: { status: 0, message: 'Cannot reach the BuggyBooks server' },
    });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.cartTab));
    await fireEvent.press(await screen.findByTestId(cart.checkout));
    await fireEvent.changeText(screen.getByTestId(checkout.firstName), 'Jane');
    await fireEvent.changeText(screen.getByTestId(checkout.lastName), 'Doe');
    await fireEvent.changeText(screen.getByTestId(checkout.creditCard), '4111222233334444');
    await fireEvent.press(screen.getByTestId(checkout.submit));

    expect(await screen.findByTestId(checkout.retryBanner)).toBeTruthy();
    backend.setCheckoutError(null);
    await fireEvent.press(screen.getByTestId(checkout.retryButton));
    expect(await screen.findByTestId(checkout.confirmation)).toBeTruthy();
  });

  it('shows non-retryable error for 409 conflict and allows returning to cart via back button', async () => {
    storeSession();
    const backend = installFakeBackend({
      initialCart: [{ id: '2', title: 'Refactoring', author: 'Martin Fowler', price: 40.5, stock: 0 }],
    });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.cartTab));
    await fireEvent.press(await screen.findByTestId(cart.checkout));

    await fireEvent.changeText(screen.getByTestId(checkout.firstName), 'Jane');
    await fireEvent.changeText(screen.getByTestId(checkout.lastName), 'Doe');
    await fireEvent.changeText(screen.getByTestId(checkout.creditCard), '4111222233334444');
    await fireEvent.press(screen.getByTestId(checkout.submit));

    expect(await screen.findByTestId(checkout.error)).toHaveTextContent('Conflict: Item "Refactoring" is out of stock');
    expect(screen.queryByTestId(checkout.retryBanner)).toBeNull();

    // Back button returns to cart
    await fireEvent.press(screen.getByTestId(checkout.back));
    expect(await screen.findByTestId(cart.screen)).toBeTruthy();

    // Verify hardware back on confirmation routes to Orders rather than empty Cart
    backend.setCheckoutError(null);
  });

  it('routes hardware back from confirmation to OrdersScreen', async () => {
    storeSession();
    const spy = jest.spyOn(BackHandler, 'addEventListener');

    installFakeBackend({
      initialCart: [{ id: '1', title: 'Clean Code', author: 'Robert Martin', price: 30 }],
    });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.cartTab));
    await fireEvent.press(await screen.findByTestId(cart.checkout));
    await fireEvent.changeText(screen.getByTestId(checkout.firstName), 'Jane');
    await fireEvent.changeText(screen.getByTestId(checkout.lastName), 'Doe');
    await fireEvent.changeText(screen.getByTestId(checkout.creditCard), '4111222233334444');
    await fireEvent.press(screen.getByTestId(checkout.submit));
    expect(await screen.findByTestId(checkout.confirmation)).toBeTruthy();

    // Trigger latest hardwareBackPress listener
    const latest = spy.mock.calls.at(-1)?.[1] as (() => boolean) | undefined;
    let handled: boolean | undefined;
    await act(async () => {
      handled = latest?.();
    });
    expect(handled).toBe(true);
    expect(await screen.findByTestId(orders.screen)).toBeTruthy();

    spy.mockRestore();
  });
});
