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
  },
  nav: {
    catalogTab: 'nav-tab-catalog',
    cartTab: 'nav-tab-cart',
    ordersTab: 'nav-tab-orders',
    profileTab: 'nav-tab-profile',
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
} as const;

/** `testID` of a book's row in the catalog list. */
export function bookRowTestId(bookId: string): string {
  return `catalog-book-${bookId}`;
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
