/**
 * `testID`s for the mobile app. The app sets these on its elements and
 * the Maestro flows reference them through generated `-e` variables
 * (see `mobile-automation/scripts/maestro-env.ts`), so an ID can never
 * exist in a flow but not in the app.
 *
 * These are the clean baseline IDs. Obfuscated IDs are a Phase M2 chaos
 * option and will be switched on through the chaos config.
 */
/** Android application ID. Used by app.config.ts and as the Maestro `appId`. */
export const MOBILE_APP_ID = 'com.buggybooks.app';

export const MOBILE_TEST_IDS = {
  app: {
    loading: 'app-loading',
    offlineBanner: 'app-offline-banner',
    offlineRetry: 'app-offline-retry',
  },
  nav: {
    catalogTab: 'nav-tab-catalog',
    wishlistTab: 'nav-tab-wishlist',
    cartTab: 'nav-tab-cart',
    ordersTab: 'nav-tab-orders',
    profileTab: 'nav-tab-profile',
    chaosTab: 'nav-tab-chaos',
    wishlistBadge: 'nav-wishlist-badge',
    cartBadge: 'nav-cart-badge',
  },
  login: {
    screen: 'login-screen',
    username: 'login-username',
    password: 'login-password',
    submit: 'login-submit',
    error: 'login-error',
    registerLink: 'login-register-link',
  },
  register: {
    screen: 'register-screen',
    fullName: 'register-full-name',
    username: 'register-username',
    password: 'register-password',
    submit: 'register-submit',
    error: 'register-error',
    loginLink: 'register-login-link',
  },
  catalog: {
    screen: 'catalog-screen',
    welcome: 'catalog-welcome',
    bookCount: 'catalog-book-count',
    error: 'catalog-error',
    retry: 'catalog-retry',
    logout: 'catalog-logout',
    search: 'catalog-search',
    list: 'catalog-list',
    empty: 'catalog-empty',
    loadMore: 'catalog-load-more',
  },
  bookDetail: {
    screen: 'book-detail-screen',
    back: 'book-detail-back',
    title: 'book-detail-title',
    author: 'book-detail-author',
    price: 'book-detail-price',
    stock: 'book-detail-stock',
    description: 'book-detail-description',
    error: 'book-detail-error',
    retry: 'book-detail-retry',
    addToCart: 'book-detail-add-to-cart',
    addedFeedback: 'book-detail-added-feedback',
    addError: 'book-detail-add-error',
    saveWishlist: 'book-detail-save-wishlist',
    wishlistFeedback: 'book-detail-wishlist-feedback',
    wishlistError: 'book-detail-wishlist-error',
  },
  wishlist: {
    screen: 'wishlist-screen',
    list: 'wishlist-list',
    empty: 'wishlist-empty',
    clear: 'wishlist-clear',
    error: 'wishlist-error',
    retry: 'wishlist-retry',
    status: 'wishlist-status',
  },
  cart: {
    screen: 'cart-screen',
    list: 'cart-list',
    empty: 'cart-empty',
    total: 'cart-total',
    clear: 'cart-clear',
    checkout: 'cart-checkout',
    error: 'cart-error',
    retry: 'cart-retry',
  },
  checkout: {
    screen: 'checkout-screen',
    back: 'checkout-back',
    summaryTotal: 'checkout-summary-total',
    firstName: 'checkout-first-name',
    lastName: 'checkout-last-name',
    creditCard: 'checkout-credit-card',
    submit: 'checkout-submit',
    retryBanner: 'checkout-retry-banner',
    retryButton: 'checkout-retry-button',
    error: 'checkout-error',
    confirmation: 'checkout-confirmation',
    orderId: 'checkout-order-id',
    continueShopping: 'checkout-continue-shopping',
  },
  orders: {
    screen: 'orders-screen',
    list: 'orders-list',
    empty: 'orders-empty',
    error: 'orders-error',
    retry: 'orders-retry',
  },
  profile: {
    screen: 'profile-screen',
    error: 'profile-error',
    retry: 'profile-retry',
    username: 'profile-username',
    fullName: 'profile-full-name',
    avatar: 'profile-avatar',
    uploadButton: 'profile-upload-button',
    uploadError: 'profile-upload-error',
    uploadSuccess: 'profile-upload-success',
    logout: 'profile-logout',
  },
  chaos: {
    screen: 'chaos-screen',
    obfuscatedIdsToggle: 'chaos-obfuscated-ids-toggle',
    keyboardOcclusionToggle: 'chaos-keyboard-occlusion-toggle',
    addToCartDelayInput: 'chaos-add-to-cart-delay-input',
    simulatedOfflineToggle: 'chaos-simulated-offline-toggle',
    landscapeShiftToggle: 'chaos-landscape-shift-toggle',
    apply: 'chaos-apply',
    reset: 'chaos-reset',
    status: 'chaos-status',
    error: 'chaos-error',
  },
} as const;

export const OBFUSCATED_TEST_IDS: Record<string, string> = {
  [MOBILE_TEST_IDS.catalog.search]: 'x_q9_srch_box',
  [MOBILE_TEST_IDS.catalog.loadMore]: 'btn_pg_nxt_4k',
  [MOBILE_TEST_IDS.bookDetail.addToCart]: 'btn_a2c_7x9z',
  [MOBILE_TEST_IDS.bookDetail.saveWishlist]: 'btn_wsh_5m2k',
  [MOBILE_TEST_IDS.wishlist.clear]: 'btn_wclr_6n3q',
  [MOBILE_TEST_IDS.cart.checkout]: 'btn_chk_3z8m',
  [MOBILE_TEST_IDS.cart.clear]: 'btn_clr_2w5p',
  [MOBILE_TEST_IDS.checkout.firstName]: 'fld_fn_1a9q',
  [MOBILE_TEST_IDS.checkout.lastName]: 'fld_ln_4b7w',
  [MOBILE_TEST_IDS.checkout.creditCard]: 'fld_cc_8c2e',
  [MOBILE_TEST_IDS.checkout.submit]: 'btn_ord_9v1n',
};

/** Returns an obfuscated testID when mobileObfuscatedIds chaos is active. */
export function resolveMobileTestId(cleanId: string, obfuscated: boolean): string {
  if (!obfuscated) return cleanId;
  return OBFUSCATED_TEST_IDS[cleanId] ?? cleanId;
}

/** `testID` of a book's row in the catalog list. */
export function bookRowTestId(bookId: string): string {
  return `catalog-book-${bookId}`;
}

/** `testID` of an item row in the wishlist list. */
export function wishlistItemRowTestId(bookId: string): string {
  return `wishlist-item-${bookId}`;
}

/** `testID` of the priority label for an item in the wishlist. */
export function wishlistItemPriorityTestId(bookId: string): string {
  return `wishlist-item-priority-${bookId}`;
}

/** `testID` of the Move Up button for an item in the wishlist. */
export function wishlistItemMoveUpTestId(bookId: string): string {
  return `wishlist-item-up-${bookId}`;
}

/** `testID` of the Move Down button for an item in the wishlist. */
export function wishlistItemMoveDownTestId(bookId: string): string {
  return `wishlist-item-down-${bookId}`;
}

/** `testID` of the Move to Cart button for an item in the wishlist. */
export function wishlistItemMoveToCartTestId(bookId: string): string {
  return `wishlist-item-move-to-cart-${bookId}`;
}

/** `testID` of the remove button for an item in the wishlist. */
export function wishlistItemRemoveTestId(bookId: string): string {
  return `wishlist-item-remove-${bookId}`;
}

/** `testID` of an item row in the cart list. */
export function cartItemRowTestId(bookId: string): string {
  return `cart-item-${bookId}`;
}

/** `testID` of the remove button for an item in the cart. */
export function cartItemRemoveTestId(bookId: string): string {
  return `cart-item-remove-${bookId}`;
}

/** `testID` of an order row in the orders list. */
export function orderRowTestId(orderId: string): string {
  return `order-row-${orderId}`;
}
