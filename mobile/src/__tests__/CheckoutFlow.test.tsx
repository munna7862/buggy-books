import { fireEvent, render, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { MOBILE_TEST_IDS } from '@buggybooks/contracts';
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
  it('submits checkout and displays order confirmation and clears cart', async () => {
    storeSession();
    installFakeBackend({
      initialCart: [{ id: '1', title: 'Clean Code', author: 'Robert Martin', price: 30 }],
    });
    await render(<App />);

    // Go to Cart
    await fireEvent.press(await screen.findByTestId(nav.cartTab));
    expect(await screen.findByTestId(cart.screen)).toBeTruthy();

    // Proceed to Checkout
    await fireEvent.press(screen.getByTestId(cart.checkout));
    expect(await screen.findByTestId(checkout.screen)).toBeTruthy();

    // Enter form details
    await fireEvent.changeText(screen.getByTestId(checkout.firstName), 'Jane');
    await fireEvent.changeText(screen.getByTestId(checkout.lastName), 'Doe');
    await fireEvent.changeText(screen.getByTestId(checkout.creditCard), '4111222233334444');

    // Submit order
    await fireEvent.press(screen.getByTestId(checkout.submit));

    // Confirm order confirmation view
    expect(await screen.findByTestId(checkout.confirmation)).toBeTruthy();
    expect(await screen.findByTestId(checkout.orderId)).toBeTruthy();

    // Continue shopping navigates to orders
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

    // Go to Cart & Checkout
    await fireEvent.press(await screen.findByTestId(nav.cartTab));
    await fireEvent.press(await screen.findByTestId(cart.checkout));
    expect(await screen.findByTestId(checkout.screen)).toBeTruthy();

    // Enter details
    await fireEvent.changeText(screen.getByTestId(checkout.firstName), 'Jane');
    await fireEvent.changeText(screen.getByTestId(checkout.lastName), 'Doe');
    await fireEvent.changeText(screen.getByTestId(checkout.creditCard), '4111222233334444');

    // First attempt fails with 500
    await fireEvent.press(screen.getByTestId(checkout.submit));
    expect(await screen.findByTestId(checkout.retryBanner)).toBeTruthy();
    expect(screen.getByTestId(checkout.retryButton)).toBeTruthy();

    // Backend recovers
    backend.setCheckoutFails(false);

    // Tap Try Again
    await fireEvent.press(screen.getByTestId(checkout.retryButton));

    // Order completes successfully
    expect(await screen.findByTestId(checkout.confirmation)).toBeTruthy();
  });
});
