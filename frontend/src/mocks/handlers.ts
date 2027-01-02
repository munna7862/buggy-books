/**
 * MSW (Mock Service Worker) Request Handlers
 * ============================================
 * These handlers intercept API requests during frontend component tests
 * (Vitest + @testing-library/react), allowing the frontend to be tested
 * in complete isolation from the backend.
 *
 * Usage:
 *   - Imported automatically by `src/mocks/browser.ts` for browser-mode mocking.
 *   - Imported by `src/mocks/server.ts` for Node.js test-mode mocking (Vitest).
 *
 * To add a new mock:
 *   http.get('/api/my-endpoint', () => HttpResponse.json({ ... }))
 */

import { http, HttpResponse } from "msw";

const BASE = "http://localhost:4000/api";

// ---------------------------------------------------------------------------
// Sample mock books (mirrors db.json format)
// ---------------------------------------------------------------------------
const MOCK_BOOKS = [
  {
    id: "1",
    title: "The Great Buggy Gatsby",
    author: "F. Scott Flakyzgerald",
    price: 12.99,
    genre: "Fiction",
    image: "https://picsum.photos/seed/book1/200/300",
    description: "A classic tale of flaky network calls and broken promises.",
  },
  {
    id: "2",
    title: "To Kill a Mockingbird Exception",
    author: "Harper Testlee",
    price: 9.99,
    genre: "Drama",
    image: "https://picsum.photos/seed/book2/200/300",
    description: "An unforgettable story about courage and null pointer exceptions.",
  },
  {
    id: "3",
    title: "1984 Bugs",
    author: "George Orwello",
    price: 8.99,
    genre: "Dystopia",
    image: "https://picsum.photos/seed/book3/200/300",
    description: "Big Browser is watching your unhandled promise rejections.",
  },
];

export const handlers = [
  // -------------------------------------------------------------------------
  // Books
  // -------------------------------------------------------------------------
  http.get(`${BASE}/books`, () => {
    return HttpResponse.json({
      books: MOCK_BOOKS,
      total: MOCK_BOOKS.length,
      page: 1,
      totalPages: 1,
    });
  }),

  http.get(`${BASE}/books/:id`, ({ params }) => {
    const book = MOCK_BOOKS.find((b) => b.id === params.id);
    if (!book) {
      return HttpResponse.json({ error: "Book not found" }, { status: 404 });
    }
    return HttpResponse.json(book);
  }),

  // -------------------------------------------------------------------------
  // Auth
  // -------------------------------------------------------------------------
  http.post(`${BASE}/login`, async ({ request }) => {
    const body = (await request.json()) as { username: string; password: string };
    if (body.username === "testuser" && body.password === "password123") {
      return HttpResponse.json(
        { username: "testuser", message: "Login successful" },
        {
          headers: {
            "Set-Cookie": "token=mock-access-token; HttpOnly; Path=/",
          },
        }
      );
    }
    return HttpResponse.json(
      { error: "Invalid credentials" },
      { status: 401 }
    );
  }),

  http.post(`${BASE}/logout`, () => {
    return HttpResponse.json({ message: "Logged out successfully" });
  }),

  http.post(`${BASE}/register`, async ({ request }) => {
    const body = (await request.json()) as { username: string };
    return HttpResponse.json({ username: body.username, message: "Registration successful" });
  }),

  http.post(`${BASE}/auth/refresh`, () => {
    return HttpResponse.json({ message: "Token refreshed" });
  }),

  // -------------------------------------------------------------------------
  // Cart
  // -------------------------------------------------------------------------
  http.get(`${BASE}/cart`, () => {
    return HttpResponse.json([]);
  }),

  http.post(`${BASE}/cart`, async ({ request }) => {
    const body = (await request.json()) as { bookId: string };
    const book = MOCK_BOOKS.find((b) => b.id === body.bookId);
    if (!book) {
      return HttpResponse.json({ error: "Book not found" }, { status: 404 });
    }
    return HttpResponse.json({ message: "Added to cart", book });
  }),

  http.delete(`${BASE}/cart`, () => {
    return HttpResponse.json({ message: "Cart cleared" });
  }),

  http.delete(`${BASE}/cart/:bookId`, () => {
    return HttpResponse.json({ message: "Item removed from cart" });
  }),

  // -------------------------------------------------------------------------
  // Wishlist
  // -------------------------------------------------------------------------
  http.get(`${BASE}/wishlist`, () => {
    return HttpResponse.json([]);
  }),

  http.post(`${BASE}/wishlist`, async ({ request }) => {
    const body = (await request.json()) as { bookId: string };
    const book = MOCK_BOOKS.find((b) => b.id === body.bookId);
    if (!book) {
      return HttpResponse.json({ error: "Book not found" }, { status: 404 });
    }
    return HttpResponse.json(
      {
        added: true,
        items: [{ ...book, priority: 1, addedAt: new Date().toISOString() }],
      },
      { status: 201 }
    );
  }),

  http.put(`${BASE}/wishlist/reorder`, async ({ request }) => {
    const body = (await request.json()) as { bookIds?: unknown };
    if (!Array.isArray(body.bookIds)) {
      return HttpResponse.json({ error: "bookIds must be an array" }, { status: 400 });
    }
    const seen = new Set<string>();
    const items = [];
    for (let idx = 0; idx < body.bookIds.length; idx++) {
      const id = body.bookIds[idx];
      if (typeof id !== "string" || seen.has(id)) {
        return HttpResponse.json({ error: "bookIds must contain unique book IDs" }, { status: 400 });
      }
      const book = MOCK_BOOKS.find((b) => b.id === id);
      if (!book) {
        return HttpResponse.json({ error: "Unknown bookId in reorder payload" }, { status: 400 });
      }
      seen.add(id);
      items.push({ ...book, priority: idx + 1, addedAt: new Date().toISOString() });
    }
    return HttpResponse.json({ items });
  }),

  http.post(`${BASE}/wishlist/:bookId/move-to-cart`, ({ params }) => {
    const book = MOCK_BOOKS.find((b) => b.id === params.bookId);
    if (!book) {
      return HttpResponse.json({ error: "Book not in wishlist" }, { status: 404 });
    }
    return HttpResponse.json({ wishlist: [], cart: [book] });
  }),

  http.delete(`${BASE}/wishlist`, () => {
    return HttpResponse.json({ success: true, items: [] });
  }),

  http.delete(`${BASE}/wishlist/:bookId`, ({ params }) => {
    const book = MOCK_BOOKS.find((b) => b.id === params.bookId);
    if (!book) {
      return HttpResponse.json({ error: "Book not in wishlist" }, { status: 404 });
    }
    return HttpResponse.json({ items: [] });
  }),

  // -------------------------------------------------------------------------
  // Checkout (intentionally flaky — 15% of the time returns 500)
  // -------------------------------------------------------------------------
  http.post(`${BASE}/checkout/process`, () => {
    if (Math.random() < 0.15) {
      return HttpResponse.json(
        { error: "Internal Server Error: Payment processor unavailable" },
        { status: 500 }
      );
    }
    return HttpResponse.json({
      message: "Order placed successfully",
      orderId: `ORD-${Math.random().toString(36).slice(2, 9).toUpperCase()}`,
    });
  }),

  http.get(`${BASE}/orders`, () => {
    return HttpResponse.json([]);
  }),

  http.get(`${BASE}/orders/:id`, ({ params }) => {
    return HttpResponse.json({
      id: String(params.id),
      items: [MOCK_BOOKS[0]],
      total: MOCK_BOOKS[0].price,
      customerName: "Test User",
      date: "2027-01-02T00:00:00.000Z",
    });
  }),

  http.get(`${BASE}/orders/:id/receipt`, ({ params, request }) => {
    const url = new URL(request.url);
    const format = (url.searchParams.get("format") || "pdf").toLowerCase();
    const id = String(params.id);
    if (format === "csv") {
      return new HttpResponse(
        `Order ID,Date,Customer Name,Book ID,Book Title,Author,Unit Price,Order Total\r\n${id},2027-01-02T00:00:00.000Z,Test User,${MOCK_BOOKS[0].id},${MOCK_BOOKS[0].title},${MOCK_BOOKS[0].author},${MOCK_BOOKS[0].price.toFixed(2)},${MOCK_BOOKS[0].price.toFixed(2)}\r\n`,
        {
          status: 200,
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="buggybooks-receipt-${id}.csv"`,
          },
        }
      );
    }
    return new HttpResponse(`%PDF-1.4\nOrder ID: ${id}\nxref\n%%EOF\n`, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="buggybooks-receipt-${id}.pdf"`,
      },
    });
  }),

  // -------------------------------------------------------------------------
  // CSRF Protection
  // -------------------------------------------------------------------------
  http.get(`${BASE}/csrf-token`, () => {
    return HttpResponse.json({ csrfToken: "mock-csrf-token" });
  }),

  // -------------------------------------------------------------------------
  // Profile & User Info
  // -------------------------------------------------------------------------
  http.get(`${BASE}/profile`, () => {
    return HttpResponse.json({
      username: "testuser",
      fullName: "Test User",
      avatarUrl: null,
    });
  }),

  http.post(`${BASE}/profile/upload`, () => {
    return HttpResponse.json({
      success: true,
      message: "Avatar uploaded successfully",
      avatarUrl: "/uploads/mock-avatar.png",
    });
  }),

  // -------------------------------------------------------------------------
  // Chaos / Test configuration
  // -------------------------------------------------------------------------
  http.get(`${BASE}/test/config`, () => {
    return HttpResponse.json({
      checkoutFailureRate: 0.15,
      inventoryDelayMs: 0,
      jwtExpirySeconds: 900,
      websocketDropRate: 0,
      uploadFailureRate: 0,
      injectA11yViolations: false,
      visualChaos: false,
      inventoryLockingRate: 0,
      usePaymentIframe: false,
      useVirtualizedCatalog: false,
    });
  }),

  http.post(`${BASE}/test/config`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ success: true, config: body });
  }),

  http.post(`${BASE}/test/reset`, () => {
    return HttpResponse.json({ success: true, message: "Test state reset successfully" });
  }),
];

