import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import {
  API_ROUTES,
  MOBILE_TEST_IDS,
  OBFUSCATED_TEST_IDS,
  bookRowTestId,
  cartItemRowTestId,
  wishlistItemMoveDownTestId,
  wishlistItemMoveToCartTestId,
  wishlistItemMoveUpTestId,
  wishlistItemPriorityTestId,
  wishlistItemRemoveTestId,
  wishlistItemRowTestId,
} from '@buggybooks/contracts';
import type { WishlistItem } from '@buggybooks/types';
import App from '../../App';
import { installFakeBackend } from '../test-utils/fakeBackend';
import { useWishlist } from '../wishlist/WishlistContext';

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const { nav, bookDetail, wishlist, cart } = MOBILE_TEST_IDS;

function storeSession(token = 'access-token', refreshToken = 'refresh-token') {
  store.set('buggybooks.accessToken', token);
  store.set('buggybooks.refreshToken', refreshToken);
}

const seedWishlist: WishlistItem[] = [
  { id: '1', title: 'Clean Code', author: 'Robert Martin', price: 30, image: '', priority: 1, addedAt: '2027-01-01T00:00:00.000Z' },
  {
    id: '2',
    title: 'Refactoring',
    author: 'Martin Fowler',
    price: 40.5,
    image: '',
    priority: 2,
    addedAt: '2027-01-01T00:01:00.000Z',
  },
];

beforeEach(() => {
  store.clear();
});

describe('Wishlist Flow (MOB_M1_26 & MOB_M1_27)', () => {
  it('saves books from BookDetail (including out of stock), deduplicates, and updates badge', async () => {
    storeSession();
    installFakeBackend();
    await render(<App />);

    // Save book 1
    await fireEvent.press(await screen.findByTestId(bookRowTestId('1')));
    expect(await screen.findByTestId(bookDetail.title)).toHaveTextContent('Clean Code');
    await fireEvent.press(screen.getByTestId(bookDetail.saveWishlist));
    expect(await screen.findByTestId(bookDetail.wishlistFeedback)).toHaveTextContent('Saved to Wishlist!');

    // Deduplicate saving book 1 again
    await fireEvent.press(screen.getByTestId(bookDetail.saveWishlist));
    expect(await screen.findByTestId(bookDetail.wishlistFeedback)).toHaveTextContent('Already in Wishlist');

    // Back to catalog -> badge shows 1
    await fireEvent.press(screen.getByTestId(bookDetail.back));
    expect(await screen.findByTestId(nav.wishlistBadge)).toHaveTextContent('1');

    // Save out-of-stock book 2 (must remain enabled)
    await fireEvent.press(screen.getByTestId(bookRowTestId('2')));
    expect(await screen.findByTestId(bookDetail.stock)).toHaveTextContent('Out of stock');
    const saveBtn = screen.getByTestId(bookDetail.saveWishlist);
    expect(saveBtn.props.accessibilityState?.disabled).not.toBe(true);
    await fireEvent.press(saveBtn);
    expect(await screen.findByTestId(bookDetail.wishlistFeedback)).toHaveTextContent('Saved to Wishlist!');

    await fireEvent.press(screen.getByTestId(bookDetail.back));
    expect(await screen.findByTestId(nav.wishlistBadge)).toHaveTextContent('2');
  });

  it('reorders items via Move Up / Move Down buttons with boundary guards', async () => {
    storeSession();
    const { requests } = installFakeBackend({ initialWishlist: seedWishlist });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.wishlistTab));
    expect(await screen.findByTestId(wishlist.screen)).toBeTruthy();
    expect(await screen.findByTestId(wishlistItemPriorityTestId('1'))).toHaveTextContent('#1');
    expect(screen.getByTestId(wishlistItemPriorityTestId('2'))).toHaveTextContent('#2');

    // Boundary states: first Up and last Down are disabled
    expect(screen.getByTestId(wishlistItemMoveUpTestId('1')).props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByTestId(wishlistItemMoveDownTestId('2')).props.accessibilityState?.disabled).toBe(true);

    // Move book 2 up to #1
    await fireEvent.press(screen.getByTestId(wishlistItemMoveUpTestId('2')));
    expect(await screen.findByTestId(wishlist.status)).toHaveTextContent('Moved "Refactoring" up.');
    expect(screen.getByTestId(wishlistItemPriorityTestId('2'))).toHaveTextContent('#1');
    expect(screen.getByTestId(wishlistItemPriorityTestId('1'))).toHaveTextContent('#2');

    const reorderReq = requests.find((r) => r.path === API_ROUTES.reorderWishlist.path);
    expect(reorderReq?.method).toBe('PUT');
    expect(reorderReq?.body).toEqual({ bookIds: ['2', '1'] });

    // Move book 2 back down to #2
    await fireEvent.press(screen.getByTestId(wishlistItemMoveDownTestId('2')));
    expect(await screen.findByTestId(wishlist.status)).toHaveTextContent('Moved "Refactoring" down.');
    expect(screen.getByTestId(wishlistItemPriorityTestId('1'))).toHaveTextContent('#1');
    expect(screen.getByTestId(wishlistItemPriorityTestId('2'))).toHaveTextContent('#2');
  });

  it('moves an item to cart and keeps wishlist and cart badges synchronized', async () => {
    storeSession();
    installFakeBackend({ initialWishlist: seedWishlist });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.wishlistTab));
    expect(await screen.findByTestId(wishlistItemRowTestId('1'))).toBeTruthy();

    await fireEvent.press(screen.getByTestId(wishlistItemMoveToCartTestId('1')));
    expect(await screen.findByTestId(wishlist.status)).toHaveTextContent('Moved "Clean Code" to cart.');
    expect(screen.queryByTestId(wishlistItemRowTestId('1'))).toBeNull();
    expect(screen.getByTestId(wishlistItemPriorityTestId('2'))).toHaveTextContent('#1');
    expect(screen.getByTestId(nav.wishlistBadge)).toHaveTextContent('1');
    expect(await screen.findByTestId(nav.cartBadge)).toHaveTextContent('1');

    // Open Cart tab and verify moved item and total
    await fireEvent.press(screen.getByTestId(nav.cartTab));
    expect(await screen.findByTestId(cartItemRowTestId('1'))).toBeTruthy();
    expect(screen.getByTestId(cart.total)).toHaveTextContent('$30.00');
  });

  it('removes a single item with re-indexing and clears the wishlist', async () => {
    storeSession();
    installFakeBackend({ initialWishlist: seedWishlist });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.wishlistTab));
    expect(await screen.findByTestId(wishlistItemRowTestId('1'))).toBeTruthy();

    await fireEvent.press(screen.getByTestId(wishlistItemRemoveTestId('1')));
    expect(await screen.findByTestId(wishlist.status)).toHaveTextContent('Removed "Clean Code" from wishlist.');
    expect(screen.queryByTestId(wishlistItemRowTestId('1'))).toBeNull();
    expect(screen.getByTestId(wishlistItemPriorityTestId('2'))).toHaveTextContent('#1');

    await fireEvent.press(screen.getByTestId(wishlist.clear));
    expect(await screen.findByTestId(wishlist.empty)).toHaveTextContent('Your wishlist is empty');
    expect(screen.queryByTestId(wishlist.clear)).toBeNull();
    expect(screen.queryByTestId(nav.wishlistBadge)).toBeNull();
  });

  it('isolates BookDetail save errors and recovers WishlistScreen load errors on retry', async () => {
    storeSession();
    const backend = installFakeBackend({
      wishlistError: { status: 500, message: 'Wishlist service unavailable' },
    });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(bookRowTestId('1')));
    await fireEvent.press(screen.getByTestId(bookDetail.saveWishlist));
    expect(await screen.findByTestId(bookDetail.wishlistError)).toHaveTextContent('Wishlist service unavailable');

    await fireEvent.press(screen.getByTestId(bookDetail.back));
    await fireEvent.press(screen.getByTestId(nav.wishlistTab));
    expect(await screen.findByTestId(wishlist.error)).toHaveTextContent('Wishlist service unavailable');

    backend.setWishlistError(null);
    await fireEvent.press(screen.getByTestId(wishlist.retry));
    expect(await screen.findByTestId(wishlist.empty)).toHaveTextContent('Your wishlist is empty');
    expect(screen.queryByTestId(wishlist.error)).toBeNull();
  });

  it('clears stale wishlist success feedback when a subsequent save fails', async () => {
    storeSession();
    const backend = installFakeBackend();
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(bookRowTestId('1')));
    await fireEvent.press(screen.getByTestId(bookDetail.saveWishlist));
    expect(await screen.findByTestId(bookDetail.wishlistFeedback)).toHaveTextContent('Saved to Wishlist!');

    backend.setWishlistError({ status: 500, message: 'Temporary failure' });
    await fireEvent.press(screen.getByTestId(bookDetail.saveWishlist));
    expect(await screen.findByTestId(bookDetail.wishlistError)).toHaveTextContent('Temporary failure');
    expect(screen.queryByTestId(bookDetail.wishlistFeedback)).toBeNull();
  });

  it('obfuscates saveWishlist and wishlist.clear testIDs under mobileObfuscatedIds while preserving accessibilityLabels', async () => {
    storeSession();
    installFakeBackend({ initialChaos: { mobileObfuscatedIds: true } });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(bookRowTestId('1')));
    expect(await screen.findByTestId(bookDetail.title)).toHaveTextContent('Clean Code');
    expect(screen.queryByTestId(bookDetail.saveWishlist)).toBeNull();

    const saveByA11y = screen.getByLabelText('Save to wishlist');
    expect(saveByA11y.props.testID).toBe(OBFUSCATED_TEST_IDS[bookDetail.saveWishlist]);

    await fireEvent.press(saveByA11y);
    expect(await screen.findByTestId(bookDetail.wishlistFeedback)).toHaveTextContent('Saved to Wishlist!');

    // Repeat press on already-saved book must still resolve via stable accessibilityLabel
    await fireEvent.press(screen.getByLabelText('Save to wishlist'));
    expect(await screen.findByTestId(bookDetail.wishlistFeedback)).toHaveTextContent('Already in Wishlist');

    await fireEvent.press(screen.getByTestId(bookDetail.back));
    await fireEvent.press(screen.getByTestId(nav.wishlistTab));
    expect(await screen.findByTestId(wishlistItemRowTestId('1'))).toBeTruthy();
    expect(screen.queryByTestId(wishlist.clear)).toBeNull();

    const clearByA11y = screen.getByLabelText('Clear wishlist');
    expect(clearByA11y.props.testID).toBe(OBFUSCATED_TEST_IDS[wishlist.clear]);
    await fireEvent.press(clearByA11y);
    expect(await screen.findByTestId(wishlist.empty)).toHaveTextContent('Your wishlist is empty');
  });

  it('throws when useWishlist is called outside WishlistProvider', async () => {
    function BrokenConsumer() {
      const { itemCount } = useWishlist();
      return <Text>{itemCount}</Text>;
    }
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      await expect(render(<BrokenConsumer />)).rejects.toThrow('useWishlist must be used within a WishlistProvider');
    } finally {
      spy.mockRestore();
    }
  });
});
