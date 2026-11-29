import { API_ROUTES, SEEDED_USERS } from '@buggybooks/contracts';
import type { ChaosConfig } from '@buggybooks/types';

/**
 * A fake of the backend at the network boundary (global fetch). It only answers
 * the method + path pairs from @buggybooks/contracts, so the app is tested with
 * its real API client and a wrong path fails the test with a 404, just as the
 * real backend would.
 */
export interface FakeBook {
  id: string;
  title: string;
  author: string;
  price: number;
  description?: string;
  stock?: number;
}

export interface FakeBackendOptions {
  books?: FakeBook[];
  /** Overrides the GET /api/books body, e.g. to simulate a changed response shape. */
  booksResponse?: unknown;
  validToken?: string;
  /** Makes POST /api/auth/refresh reject every refresh token. */
  refreshRejected?: boolean;
  initialCart?: FakeBook[];
  checkoutFails?: boolean;
  checkoutError?: { status: number; message: string };
  initialOrders?: unknown[];
  avatarUrl?: string | null;
  cartError?: { status: number; message: string } | null;
  ordersError?: { status: number; message: string } | null;
  profileError?: { status: number; message: string } | null;
  uploadError?: { status: number; message: string } | null;
  initialChaos?: Partial<ChaosConfig>;
}

export interface RecordedRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: unknown;
}

const DEFAULT_CHAOS: ChaosConfig = {
  checkoutFailureRate: 0,
  inventoryDelayMs: 0,
  jwtExpirySeconds: 900,
  websocketDropRate: 0,
  uploadFailureRate: 0,
  injectA11yViolations: false,
  visualChaos: false,
  inventoryLockingRate: 0,
  mobileObfuscatedIds: false,
  mobileKeyboardOcclusion: false,
  mobileAddToCartDelayMs: 0,
  mobileSimulatedOffline: false,
  mobileLandscapeShift: false,
};

const DEFAULT_BOOKS: FakeBook[] = [
  { id: '1', title: 'Clean Code', author: 'Robert Martin', price: 30, description: 'On craftsmanship.', stock: 4 },
  { id: '2', title: 'Refactoring', author: 'Martin Fowler', price: 40.5, stock: 0 },
];

function isValidAvatarFormData(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const fd = body as {
    getParts?: () => { fieldName?: string; uri?: string; bytes?: unknown; type?: string }[];
    get?: (key: string) => unknown;
  };
  if (typeof fd.getParts === 'function') {
    const part = fd.getParts().find((p) => p.fieldName === 'avatar');
    return Boolean(
      part &&
        part.type?.startsWith('image/') &&
        (typeof part.bytes === 'function' || (typeof part.uri === 'string' && part.uri.length > 0)),
    );
  }
  if (typeof fd.get === 'function') {
    return Boolean(fd.get('avatar'));
  }
  return false;
}

export function installFakeBackend(options: FakeBackendOptions = {}) {
  const books = options.books ?? DEFAULT_BOOKS;
  let validToken = options.validToken ?? 'access-token';
  let refreshCount = 0;
  let userCart: FakeBook[] = options.initialCart ? [...options.initialCart] : [];
  let userOrders: unknown[] = options.initialOrders ? [...options.initialOrders] : [];
  let checkoutFails = options.checkoutFails ?? false;
  let checkoutError = options.checkoutError ?? null;
  let cartError = options.cartError ?? null;
  let ordersError = options.ordersError ?? null;
  let profileError = options.profileError ?? null;
  let uploadError = options.uploadError ?? null;
  let avatarUrl = options.avatarUrl ?? null;
  let chaosConfig: ChaosConfig = { ...DEFAULT_CHAOS, ...options.initialChaos };
  const registered = new Set<string>();
  const requests: RecordedRequest[] = [];

  const json = (status: number, body: unknown) =>
    Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

  const fetchMock = jest.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const { pathname } = url;
    const query = Object.fromEntries(url.searchParams.entries());
    const method = (init.method ?? 'GET').toUpperCase();
    const headers = (init.headers ?? {}) as Record<string, string>;
    let body: unknown;
    if (typeof init.body === 'string') {
      try {
        body = JSON.parse(init.body);
      } catch {
        body = init.body;
      }
    } else {
      body = init.body;
    }
    requests.push({ method, path: pathname, query, headers, body });

    const is = (route: { method: string; path: string }) => route.method === method && route.path === pathname;

    if (is(API_ROUTES.login)) {
      const user = Object.values(SEEDED_USERS).find(
        (u) => u.username === (body as Record<string, unknown>)?.username && u.password === (body as Record<string, unknown>)?.password,
      );
      return user
        ? json(200, { message: 'Login successful', username: user.username, token: validToken, refreshToken: 'refresh-token' })
        : json(401, { error: 'Unauthorized: Invalid credentials' });
    }
    if (is(API_ROUTES.register)) {
      const regBody = (body ?? {}) as Record<string, string>;
      const username = regBody.username ?? '';
      const taken = registered.has(username) || Object.values(SEEDED_USERS).some((u) => u.username === username);
      if (taken) return json(409, { error: 'Conflict: Username already exists' });
      registered.add(username);
      return json(201, { message: 'Registration successful', username, token: validToken, refreshToken: 'refresh-token' });
    }
    if (is(API_ROUTES.refresh)) {
      if (options.refreshRejected) return json(403, { error: 'Forbidden: Invalid refresh token' });
      refreshCount += 1;
      validToken = `access-token-${refreshCount}`;
      return json(200, { success: true, username: SEEDED_USERS.testuser.username, token: validToken, refreshToken: `refresh-token-${refreshCount}` });
    }
    if (is(API_ROUTES.logout)) return json(200, { message: 'Logged out' });
    if (is(API_ROUTES.books)) {
      if (options.booksResponse !== undefined) return json(200, options.booksResponse);
      const q = (query.q ?? '').toLowerCase();
      const matches = books.filter((b) => b.title.toLowerCase().includes(q));
      const page = Number(query.page ?? 1);
      const limit = Number(query.limit ?? 8);
      return json(200, {
        books: matches.slice((page - 1) * limit, page * limit),
        total: matches.length,
        page,
        totalPages: Math.ceil(matches.length / limit),
        limit,
      });
    }
    if (method === 'GET' && pathname.startsWith(`${API_ROUTES.books.path}/`)) {
      const book = books.find((b) => b.id === pathname.split('/').pop());
      return book ? json(200, book) : json(404, { error: 'Not Found: Book does not exist' });
    }
    if (is(API_ROUTES.cart)) {
      if (headers.Authorization !== `Bearer ${validToken}`) return json(403, { error: 'Forbidden: Invalid token' });
      if (cartError) return json(cartError.status, { error: cartError.message });
      return json(200, userCart);
    }
    if (is(API_ROUTES.addToCart)) {
      if (headers.Authorization !== `Bearer ${validToken}`) return json(403, { error: 'Forbidden: Invalid token' });
      if (cartError) return json(cartError.status, { error: cartError.message });
      const addBody = body as { bookId?: string };
      const book = books.find((b) => b.id === addBody?.bookId);
      if (!book) return json(404, { error: 'Not Found: Book does not exist' });
      userCart.push(book);
      return json(200, userCart);
    }
    if (method === 'DELETE' && pathname.startsWith(`${API_ROUTES.cart.path}/`)) {
      if (headers.Authorization !== `Bearer ${validToken}`) return json(403, { error: 'Forbidden: Invalid token' });
      const bookId = pathname.split('/').pop();
      const idx = userCart.findIndex((b) => b.id === bookId);
      if (idx === -1) return json(404, { error: 'Not Found: Book not in cart' });
      userCart.splice(idx, 1);
      return json(200, userCart);
    }
    if (is(API_ROUTES.clearCart)) {
      if (headers.Authorization !== `Bearer ${validToken}`) return json(403, { error: 'Forbidden: Invalid token' });
      userCart = [];
      return json(200, { success: true });
    }
    if (is(API_ROUTES.checkout)) {
      if (headers.Authorization !== `Bearer ${validToken}`) return json(403, { error: 'Forbidden: Invalid token' });
      if (checkoutError) return json(checkoutError.status, { error: checkoutError.message });
      if (checkoutFails) {
        return json(500, { error: 'Internal Server Error: Payment Gateway Timeout' });
      }
      const checkBody = (body ?? {}) as { firstName?: string; lastName?: string; creditCard?: string };
      if (!checkBody.firstName?.trim() || !checkBody.lastName?.trim() || (checkBody.creditCard?.length ?? 0) < 16) {
        return json(400, { error: 'Bad Request: Invalid checkout details' });
      }
      if (userCart.length === 0) {
        return json(400, { error: 'Bad Request: Cart is empty' });
      }
      for (const item of userCart) {
        const book = books.find((b) => b.id === item.id);
        if (book && book.stock !== undefined && book.stock <= 0) {
          return json(409, { error: `Conflict: Item "${book.title}" is out of stock` });
        }
      }
      const orderId = `order-${Date.now()}`;
      const total = userCart.reduce((acc, b) => acc + b.price, 0);
      // Match real dataStore.addOrder (`push`) order so OrdersScreen sorting is truly exercised.
      userOrders.push({
        id: orderId,
        items: [...userCart],
        total,
        customerName: `${checkBody.firstName} ${checkBody.lastName}`,
        date: new Date().toISOString(),
      });
      userCart = [];
      return json(200, { success: true, message: 'Order processed successfully', orderId });
    }
    if (is(API_ROUTES.orders)) {
      if (headers.Authorization !== `Bearer ${validToken}`) return json(403, { error: 'Forbidden: Invalid token' });
      if (ordersError) return json(ordersError.status, { error: ordersError.message });
      return json(200, userOrders);
    }
    if (is(API_ROUTES.profileUpload)) {
      if (headers.Authorization !== `Bearer ${validToken}`) return json(403, { error: 'Forbidden: Invalid token' });
      if (uploadError) return json(uploadError.status, { error: uploadError.message });
      if (!isValidAvatarFormData(body)) {
        return json(400, { error: 'Bad Request: No file uploaded' });
      }
      avatarUrl = '/uploads/testuser-avatar.png';
      return json(200, { success: true, message: 'Avatar uploaded successfully', avatarUrl });
    }
    if (is(API_ROUTES.profile)) {
      if (headers.Authorization !== `Bearer ${validToken}`) return json(403, { error: 'Forbidden: Invalid token' });
      if (profileError) return json(profileError.status, { error: profileError.message });
      return json(200, { username: SEEDED_USERS.testuser.username, fullName: 'Test User', avatarUrl });
    }
    if (is(API_ROUTES.testConfig)) {
      return json(200, chaosConfig);
    }
    if (is(API_ROUTES.updateTestConfig)) {
      chaosConfig = { ...chaosConfig, ...(body as Partial<ChaosConfig>) };
      return json(200, { success: true, config: chaosConfig });
    }
    if (is(API_ROUTES.testReset)) {
      chaosConfig = { ...DEFAULT_CHAOS };
      userCart = [];
      userOrders = [];
      return json(200, { success: true, message: 'Test state reset successfully' });
    }
    return json(404, { error: `Not Found: ${method} ${pathname}` });
  });

  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return {
    fetchMock,
    requests,
    setCheckoutFails: (fails: boolean) => {
      checkoutFails = fails;
    },
    setCheckoutError: (err: { status: number; message: string } | null) => {
      checkoutError = err;
    },
    setCartError: (err: { status: number; message: string } | null) => {
      cartError = err;
    },
    setOrdersError: (err: { status: number; message: string } | null) => {
      ordersError = err;
    },
    setProfileError: (err: { status: number; message: string } | null) => {
      profileError = err;
    },
    setUploadError: (err: { status: number; message: string } | null) => {
      uploadError = err;
    },
    setChaosConfig: (patch: Partial<ChaosConfig>) => {
      chaosConfig = { ...chaosConfig, ...patch };
    },
    getChaosConfig: () => chaosConfig,
    getUserCart: () => userCart,
    getUserOrders: () => userOrders,
    /** Makes the access token the app holds invalid, as if it had expired. */
    expireAccessToken: () => {
      validToken = 'token-the-app-does-not-have';
    },
  };
}
