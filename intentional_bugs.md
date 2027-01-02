# 🐛 BuggyBooks: Intentional Bugs & Testing Challenges

This document catalogs the intentional bugs, flaky behaviors, performance bottlenecks, and security/accessibility challenges designed into the BuggyBooks project. These challenges are explicitly implemented to serve as testing targets for UI automation (e.g., Playwright, Selenium), API testing, accessibility audits, and performance/load testing (e.g., JMeter, k6).

---

## 1. Dynamic & Configurable Chaos Injectors (Backend)
The backend manages a dynamic config state in the [ChaosStore](backend/src/data/chaosStore.ts). These behaviors can be fetched via `GET /api/test/config` and updated at runtime via `POST /api/test/config`.

### ⚡ Flaky Checkout Endpoint (`checkoutFailureRate`)
* **File Location**: [checkout.service.ts](backend/src/services/checkout.service.ts)
* **Bug/Behavior**: The payment processing endpoint `POST /api/checkout/process` is coded to randomly fail with a `500 Internal Server Error: Payment Gateway Timeout`.
* **Default Rate**: `0.0` (disabled by default; configurable `0.0`–`1.0`).
* **QA Goal**: Exercises E2E test suites on retry policies, exponential backoff, and graceful client-side handling of transient network errors.

### 🕒 Heavy Report Query / API Latency (`inventoryDelayMs`)
* **File Location**: [bookController.ts](backend/src/controllers/bookController.ts)
* **Bug/Behavior**: The inventory report endpoint `GET /api/inventory/report` is intentionally throttled via a backend `setTimeout` delay.
* **Default Delay**: `0` ms (disabled by default; configurable `0`–`30000` ms).
* **QA Goal**: Simulated heavy load; perfect for testing API timeouts and JMeter/k6 performance benchmarks.

### 📉 Flaky WebSockets (`websocketDropRate`)
* **File Location**: [server.ts](backend/src/server.ts)
* **Bug/Behavior**: Once a WebSocket client connects, the server randomly terminates the socket session after a brief delay (1 to 4 seconds, or immediately when `>= 1.0`).
* **Default Rate**: `0.0` (disabled by default).
* **QA Goal**: Challenges testers to write robust, self-healing WebSocket listeners that automatically handle connection drops and state synchronization.

### 📁 Avatar Upload Failures (`uploadFailureRate`)
* **File Location**: [profileController.ts](backend/src/controllers/profileController.ts)
* **Bug/Behavior**: The profile picture upload endpoint `POST /api/profile/upload` randomly rejects requests with `500 Internal Server Error: Upload service failed` based on this config rate.
* **Default Rate**: `0.0` (disabled by default).
* **QA Goal**: Tests retry handlers on multipart/form-data upload streams.

### 🔑 Expiring Access Tokens (`jwtExpirySeconds`)
* **File Location**: [authController.ts](backend/src/controllers/authController.ts)
* **Bug/Behavior**: Access tokens (JWT) can be configured to expire after a short lifetime (specified in seconds).
* **Default Lifespan**: `900` seconds (15 minutes).
* **QA Goal**: Triggers client-side authorization expiration, forcing the test automation tool to verify HTTP interceptors that exchange refresh tokens at `/api/auth/refresh`.

### 🔒 Optimistic Inventory Locking (`inventoryLockingRate`)
* **File Location**: [checkout.service.ts](backend/src/services/checkout.service.ts)
* **Bug/Behavior**: Simulates or triggers optimistic stock locking conflicts (`409 Conflict`) during concurrent checkouts.
* **Default Rate**: `0.0` (disabled by default).
* **QA Goal**: Exercises concurrency and conflict recovery in checkout tests.

---

## 2. Frontend Automation & Element Locator Hurdles (Always Active)

### 🕵️ Obfuscated & Non-Semantic Locators
* **File Locations**: [Catalog.tsx](frontend/src/pages/Catalog.tsx) & [Checkout.tsx](frontend/src/pages/Checkout.tsx)
* **Bug/Behavior**: Standard, easy-to-use semantic test selectors (like `data-testid` or unique semantic IDs) are absent on critical elements:
  * Catalog layout containers use class names like `layout-wrapper-xyz987` and `complex-item-box-alpha`.
  * Login and checkout inputs use dynamic or obfuscated forms like `txt_usr_77`, `txt_pwd_99`, `txt_f1`, or `txt_c99`.
* **QA Goal**: Challenges QA engineers to write resilient locator strategies utilizing CSS nesting, relative layout pathing, or text matching rather than relying on brittle semantic IDs.

### ⏳ Add to Cart Delay
* **File Location**: [useCart.ts](frontend/src/hooks/useCart.ts)
* **Bug/Behavior**: Clicking the "Add to Cart" button introduces a client-side simulated dynamic delay between `500ms` and `2000ms` (using `setTimeout`) before firing the actual API request.
* **QA Goal**: Tests the use of asynchronous wait expectations (e.g., awaiting the cart badge counter change or the success notification toast) rather than using hardcoded thread sleeps.

### 🌑 Shadow DOM Encapsulation
* **File Location**: [OrderSummary.tsx](frontend/src/components/OrderSummary.tsx)
* **Bug/Behavior**: The "Secure Order Summary" component is rendered within a native Web Component (`<order-summary-box>`) utilizing an open **Shadow Root**.
* **QA Goal**: Selenium or raw document query drivers (`document.querySelector`) fail to search inside this section unless scripts are written to explicitly retrieve and query the shadow root.

### 🧲 Drag-and-Drop Reading Wishlist (`/wishlist`)
* **File Locations**: [Wishlist.tsx](frontend/src/pages/Wishlist.tsx), [useWishlist.ts](frontend/src/hooks/useWishlist.ts), [wishlistController.ts](backend/src/controllers/wishlistController.ts)
* **Behavior**: Authenticated users can save books from Catalog or Book Detail and reorder priority ranks via native HTML5 Drag-and-Drop (`draggable`, `dragstart`, `dragover`, `drop`) with optimistic updates persisted to `PUT /api/wishlist/reorder`. Accessible **Move Up / Move Down** buttons and an `aria-live` status region (`#wishlist-status`) provide keyboard parity. Unauthenticated `/` hides Wishlist controls to preserve the visual baseline.
* **QA Goal**: Challenges automation engineers to perform HTML5 drag-and-drop (`source.dragTo(target)`), assert backend reorder persistence across reload, verify optimistic rollback on failure, and validate protected route redirects.

---

## 3. Dynamic Chaos Toggle-able Violations
When enabled via `/api/test/config`, these flags introduce deliberate layout, accessibility, and visual failures into the DOM.

### ♿ Accessibility (a11y) Violations (`injectA11yViolations = true`)
* **File Locations**: [Catalog.tsx](frontend/src/pages/Catalog.tsx), [Checkout.tsx](frontend/src/pages/Checkout.tsx), [Login.tsx](frontend/src/pages/Login.tsx)
* **Violations Injected**:
  1. **Missing Label Links**: Removes `htmlFor` attributes from form labels and `id` tags from fields in the Login and Checkout pages, leaving labels orphaned.
  2. **Missing Image Alt Text**: Removes `alt` labels from catalog book cover images.
  3. **Missing Form Element Aria Label**: Removes `aria-label` from the search bar input.
  4. **Poor Color Contrast**: Applies a light grey color on a solid white background (`#eaeaea` on `#ffffff`) to the book result count banner.
* **QA Goal**: Serves as a target for automated accessibility scanning tools (like Axe Core or Lighthouse) to ensure that automated scans can catch structural violations.

### 🎨 Visual Regression Chaos (`visualChaos = true`)
* **File Location**: [_components.css](frontend/src/styles/_components.css)
* **Anomalies Injected**:
  1. **Button Shifting**: Shifts the checkout submit button right by `15px`.
  2. **Text Line-Height Skewing**: Increases catalog title/description line-height to `3.2`, causing text to push elements off-center.
  3. **Blur Filter**: Blurs cover images using a `filter: blur(1.5px)` overlay.
  4. **Overlap margins**: Shifts the search bar container to overlap content borders.
  5. **Price Alignment**: Rotates and translates the catalog price tag display (`rotate(-3deg) translateX(8px)`).
  6. **Highlight Border**: Injects a bright red border around every catalog book card.
* **QA Goal**: Evaluates visual testing tools (Applitools, Playwright visual snapshots) to ensure screenshot comparison engines flag layout changes.

### 💳 Isolated Payment iFrame & 3DS Challenge (`usePaymentIframe = true`)
* **File Locations**: [PaymentStep.tsx](frontend/src/components/checkout/PaymentStep.tsx), [PaymentIframeForm.tsx](frontend/src/components/checkout/PaymentIframeForm.tsx), [ThreeDSChallengeModal.tsx](frontend/src/components/checkout/ThreeDSChallengeModal.tsx), [PaymentFramePage.tsx](frontend/src/pages/embed/PaymentFramePage.tsx), [ThreeDSFramePage.tsx](frontend/src/pages/embed/ThreeDSFramePage.tsx)
* **Behavior**:
  1. **Isolated Payment Frame (`#payment-card-iframe`)**: Replaces the direct Checkout Step 2 card inputs (`txt_c99`, `txt_exp_56`, `txt_cvv_78`) with an embedded same-origin `/embed/payment-frame` iframe containing `#iframe-card-number`, `#iframe-card-expiry`, and `#iframe-card-cvv`. Syncs via strict same-origin `postMessage` verified with `event.origin`, `event.source`, and a per-mount channel ID. (This is a frame-switching SQE hurdle without a `sandbox` attribute; if `X-Frame-Options` or CSP `frame-ancestors` headers are added to `frontend/nginx.conf`, they must permit `SAMEORIGIN` / `'self'`.)
  2. **3-D Secure OTP Modal (`#three-ds-modal` / `#payment-3ds-iframe`)**: Clicking **Complete Payment** on Step 3 opens an isolated same-origin `/embed/three-ds-frame` iframe requesting a client-side demo OTP (`123456`). Invalid OTPs show `#iframe-3ds-error`; cancelling (or pressing `Escape`) closes the modal and displays `#three-ds-error-banner` without submitting the order. Note: OTP validation is client-side only for automation practice, not server-side payment authorization.
* **QA Goal**: Exercises Playwright/Selenium frame switching (`page.frameLocator('#payment-card-iframe')`, `page.frameLocator('#payment-3ds-iframe')`), cross-frame validation assertions, and retry recovery after modal cancellation.

### ♾️ Virtualized / Infinite-Scroll Catalog (`useVirtualizedCatalog = true` or `?mode=virtual`)
* **File Locations**: [VirtualizedCatalogList.tsx](frontend/src/components/catalog/VirtualizedCatalogList.tsx), [useInfiniteBooks.ts](frontend/src/hooks/useInfiniteBooks.ts), [Catalog.tsx](frontend/src/pages/Catalog.tsx), [ChaosDashboard.tsx](frontend/src/pages/ChaosDashboard.tsx)
* **Behavior**:
  1. **DOM Windowing (`#virtual-catalog-viewport`)**: Renders only visible rows (`VIRTUAL_ROW_HEIGHT = 172`, `VIRTUAL_VIEWPORT_HEIGHT = 480`, `VIRTUAL_OVERSCAN = 1`) positioned inside `#virtual-catalog-spacer`. Offscreen rows are unmounted as the user scrolls, so `#virtual-book-row-15` is absent at the top and `#virtual-book-row-1` is unmounted at the bottom.
  2. **Progressive Infinite Loading**: Fetches books in batches of `5` via `GET /api/books?page=N&limit=5` as the user scrolls near `#virtual-catalog-sentinel` (via both scroll-threshold check and `IntersectionObserver`, plus an accessible `#virtual-load-more-btn` fallback). Displays `#virtual-catalog-end` when all records load and `#virtual-catalog-error` / `#virtual-catalog-retry-btn` on transient failures.
* **QA Goal**: Challenges automation scripts to scroll progressively while waiting for network fetches, handle recycled DOM nodes that unmount when scrolled out of view, verify live row/load telemetry (`data-total-books`, `data-loaded-count`, `data-rendered-count`), and assert viewport reset after searching/clearing.

### 🧾 Downloadable Receipts, Multi-Tab/Popup Views & Clipboard Actions (Always-On)
* **File Locations**: [receiptFormatter.ts](backend/src/utils/receiptFormatter.ts), [checkoutController.ts](backend/src/controllers/checkoutController.ts), [receiptActions.ts](frontend/src/utils/receiptActions.ts), [Checkout.tsx](frontend/src/pages/Checkout.tsx), [OrderReceipt.tsx](frontend/src/pages/OrderReceipt.tsx), [Profile.tsx](frontend/src/pages/Profile.tsx)
* **Behavior**:
  1. **Authenticated Receipt Downloads (`GET /api/orders/:id/receipt?format=csv|pdf`)**: Streams RFC-4180 CSV (with formula-injection neutralization) or zero-dependency PDF 1.4 receipts with `Content-Disposition: attachment` (exposed via CORS `Access-Control-Expose-Headers`), `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, and strict per-user ownership checks (`404` on cross-user IDOR).
  2. **Multi-Tab & Popup Receipt Route (`/orders/:id/receipt`, `?view=popup`)**: Checkout confirmation and Profile Order History (`#profile-orders-section`) provide both a `target="_blank"` link (`#open-receipt-tab-link`) and a `window.open(...)` popup trigger (`#open-receipt-popup-btn`) with popup-blocker fallback handling and a popup **Close Window** button (`#receipt-close-btn`).
  3. **Clipboard Copy Actions**: Copy Order ID buttons (`#copy-order-id-btn`, `#receipt-copy-id-btn`, and per-order `copy-order-id-<id>`) write to `navigator.clipboard.writeText` with accessible `role="status"` feedback (`"Copied!"` / `"Copy failed"`).
* **QA Goal**: Exercises Playwright/Selenium download verification (`page.waitForEvent('download')` + binary/text inspection), multi-tab context handling (`context.waitForEvent('page')`), popup lifecycle management (`page.waitForEvent('popup')` + `window.close()`), and clipboard permission testing (`context.grantPermissions(['clipboard-read', 'clipboard-write'])`).

---

## 4. Operational Boundaries

### 🚫 Rate Limiter Middleware
* **File Location**: [app.ts](backend/src/app.ts), [config.ts](backend/src/config.ts)
* **Bug/Behavior**: Configured to block any IP that sends more than `600` requests in a 1-minute window, returning a `429 Too Many Requests` response (skippable in tests via `x-bypass-rate-limit: true`).
* **QA Goal**: Prepares QA teams for production rate-limits and checks whether automation suites can recover or handle throttled API gateways.
