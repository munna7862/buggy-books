import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { MOBILE_TEST_IDS, bookRowTestId, cartItemRemoveTestId, cartItemRowTestId } from '@buggybooks/contracts';
import App from '../../App';
import { useCart } from '../cart/CartContext';
import { installFakeBackend } from '../test-utils/fakeBackend';

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const { nav, catalog, bookDetail, cart } = MOBILE_TEST_IDS;

function storeSession(token = 'access-token', refreshToken = 'refresh-token') {
  store.set('buggybooks.accessToken', token);
  store.set('buggybooks.refreshToken', refreshToken);
}

beforeEach(() => {
  store.clear();
});

describe('Cart Flow (MOB_M1_16 & MOB_M1_20)', () => {
  it('adds books to cart, aggregates quantities, updates badge, and removes items', async () => {
    storeSession();
    installFakeBackend();
    await render(<App />);

    // Open first book and add twice
    await fireEvent.press(await screen.findByTestId(bookRowTestId('1')));
    expect(await screen.findByTestId(bookDetail.title)).toHaveTextContent('Clean Code');

    await fireEvent.press(screen.getByTestId(bookDetail.addToCart));
    expect(await screen.findByTestId(bookDetail.addedFeedback)).toHaveTextContent('✓ Added to Cart!');

    await fireEvent.press(screen.getByTestId(bookDetail.addToCart));
    expect(await screen.findByTestId(bookDetail.addedFeedback)).toBeTruthy();

    // Back to catalog
    await fireEvent.press(screen.getByTestId(bookDetail.back));
    expect(await screen.findByTestId(catalog.screen)).toBeTruthy();

    // Verify badge shows 2
    expect(await screen.findByTestId(nav.cartBadge)).toHaveTextContent('2');

    // Switch to Cart tab
    await fireEvent.press(screen.getByTestId(nav.cartTab));
    expect(await screen.findByTestId(cart.screen)).toBeTruthy();
    expect(await screen.findByTestId(cartItemRowTestId('1'))).toBeTruthy();
    expect(screen.getByText('$30.00 × 2 = $60.00')).toBeTruthy();
    expect(screen.getByTestId(cart.total)).toHaveTextContent('$60.00');

    // Remove one unit then the second
    await fireEvent.press(screen.getByTestId(cartItemRemoveTestId('1')));
    expect(await screen.findByTestId(cart.total)).toHaveTextContent('$30.00');

    await fireEvent.press(screen.getByTestId(cartItemRemoveTestId('1')));
    expect(await screen.findByTestId(cart.empty)).toHaveTextContent('Your cart is empty');
    expect(screen.queryByTestId(cart.checkout)).toBeNull();
  });

  it('clears all items when tapping Clear Cart', async () => {
    storeSession();
    installFakeBackend({
      initialCart: [
        { id: '1', title: 'Clean Code', author: 'Robert Martin', price: 30 },
        { id: '2', title: 'Refactoring', author: 'Martin Fowler', price: 40.5 },
      ],
    });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.cartTab));
    expect(await screen.findByTestId(cart.total)).toHaveTextContent('$70.50');

    await fireEvent.press(screen.getByTestId(cart.clear));
    expect(await screen.findByTestId(cart.empty)).toHaveTextContent('Your cart is empty');
    expect(screen.queryByTestId(cart.checkout)).toBeNull();
  });

  it('disables Add to Cart button when book is out of stock', async () => {
    storeSession();
    installFakeBackend();
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(bookRowTestId('2')));
    expect(await screen.findByTestId(bookDetail.title)).toHaveTextContent('Refactoring');
    expect(screen.getByTestId(bookDetail.stock)).toHaveTextContent('Out of stock');

    const addBtn = screen.getByTestId(bookDetail.addToCart);
    expect(addBtn.props.accessibilityState?.disabled).toBe(true);
  });

  it('shows add-to-cart error locally without polluting CartScreen and recovers CartScreen load errors on retry', async () => {
    storeSession();
    const backend = installFakeBackend({
      cartError: { status: 500, message: 'Cart service unavailable' },
    });
    await render(<App />);

    // Trigger add-to-cart error on BookDetailScreen
    await fireEvent.press(await screen.findByTestId(bookRowTestId('1')));
    await fireEvent.press(await screen.findByTestId(bookDetail.addToCart));
    expect(await screen.findByTestId(bookDetail.addError)).toHaveTextContent('Cart service unavailable');

    // Navigate back and open Cart tab -> shows initial cart load error with retry
    await fireEvent.press(screen.getByTestId(bookDetail.back));
    await fireEvent.press(screen.getByTestId(nav.cartTab));
    expect(await screen.findByTestId(cart.error)).toHaveTextContent('Cart service unavailable');

    // Recover backend and retry
    backend.setCartError(null);
    await fireEvent.press(screen.getByTestId(cart.retry));
    expect(await screen.findByTestId(cart.empty)).toHaveTextContent('Your cart is empty');
    expect(screen.queryByTestId(cart.error)).toBeNull();
  });

  it('throws when useCart is called outside CartProvider', async () => {
    function BrokenConsumer() {
      const { itemCount } = useCart();
      return <Text>{itemCount}</Text>;
    }
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(render(<BrokenConsumer />)).rejects.toThrow('useCart must be used within a CartProvider');
    spy.mockRestore();
  });
});
