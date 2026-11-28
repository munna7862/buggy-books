import { fireEvent, render, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { MOBILE_TEST_IDS, bookRowTestId, cartItemRemoveTestId, cartItemRowTestId } from '@buggybooks/contracts';
import App from '../../App';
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
  it('adds a book to cart, updates badge, and shows in cart screen', async () => {
    storeSession();
    installFakeBackend();
    await render(<App />);

    // Open first book
    await fireEvent.press(await screen.findByTestId(bookRowTestId('1')));
    expect(await screen.findByTestId(bookDetail.title)).toHaveTextContent('Clean Code');

    // Tap Add to Cart
    const addBtn = screen.getByTestId(bookDetail.addToCart);
    await fireEvent.press(addBtn);

    // Feedback appears
    expect(await screen.findByTestId(bookDetail.addedFeedback)).toHaveTextContent('✓ Added to Cart!');

    // Back to catalog
    await fireEvent.press(screen.getByTestId(bookDetail.back));
    expect(await screen.findByTestId(catalog.screen)).toBeTruthy();

    // Verify badge
    expect(await screen.findByTestId(nav.cartBadge)).toHaveTextContent('1');

    // Switch to Cart tab
    await fireEvent.press(screen.getByTestId(nav.cartTab));
    expect(await screen.findByTestId(cart.screen)).toBeTruthy();
    expect(await screen.findByTestId(cartItemRowTestId('1'))).toBeTruthy();
    expect(screen.getByTestId(cart.total)).toHaveTextContent('$30.00');

    // Remove item from cart
    await fireEvent.press(screen.getByTestId(cartItemRemoveTestId('1')));
    expect(await screen.findByTestId(cart.empty)).toHaveTextContent('Your cart is empty');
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

    // Go to Cart tab
    await fireEvent.press(await screen.findByTestId(nav.cartTab));
    expect(await screen.findByTestId(cart.total)).toHaveTextContent('$70.50');

    // Tap clear
    await fireEvent.press(screen.getByTestId(cart.clear));
    expect(await screen.findByTestId(cart.empty)).toHaveTextContent('Your cart is empty');
  });

  it('disables Add to Cart button when book is out of stock', async () => {
    storeSession();
    installFakeBackend();
    await render(<App />);

    // Book 2 is out of stock (stock: 0)
    await fireEvent.press(await screen.findByTestId(bookRowTestId('2')));
    expect(await screen.findByTestId(bookDetail.title)).toHaveTextContent('Refactoring');
    expect(screen.getByTestId(bookDetail.stock)).toHaveTextContent('Out of stock');

    const addBtn = screen.getByTestId(bookDetail.addToCart);
    expect(addBtn.props.accessibilityState?.disabled).toBe(true);
  });
});
