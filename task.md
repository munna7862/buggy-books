# Task Backlog: Sprint M1.2 - Mobile Cart, Checkout & Profile

## Current Focus: Cart management, resilient checkout with retry banner, orders history, and profile avatar upload

**Goal**: Complete the core shopping experience on Android with server-synchronized cart, chaos-resilient checkout with retry handling for `/api/checkout/process`, orders history, and profile with multipart avatar upload, verified with fakeBackend unit tests and Maestro real-backend flows.

---

## 1. Sprint Backlog & Personas

- [x] **SDET Architect**:
  - [x] Add `MOBILE_TEST_IDS` to `shared/contracts/testIds.ts` for cart, checkout, orders, profile, and navigation.
  - [x] Update `specs/test_cases_catalog.md` with test scenarios `MOB_M1_16` to `MOB_M1_25`.
- [x] **Dev Architect & Senior SDE**:
  - [x] `CartContext` (`mobile/src/cart/CartContext.tsx`): Manage server-side cart state (`GET /api/cart`, `POST /api/cart`, `DELETE /api/cart/:bookId`, `DELETE /api/cart`).
  - [x] `BookDetailScreen` (`mobile/src/screens/BookDetailScreen.tsx`): Add "Add to Cart" button with stock check, feedback badge, and disabled states.
  - [x] `CartScreen` (`mobile/src/screens/CartScreen.tsx`): Render cart items, aggregated quantities, unit/total prices, item removal, clear cart, and "Proceed to Checkout" action.
  - [x] `CheckoutScreen` (`mobile/src/screens/CheckoutScreen.tsx`): Checkout form (firstName, lastName, creditCard), order summary, place order submission, retry banner with "Try Again" for flaky 500 responses, and order confirmation.
  - [x] `OrdersScreen` (`mobile/src/screens/OrdersScreen.tsx`): Render user orders list fetched from `GET /api/orders` with order date, total, and item summaries.
  - [x] `ProfileScreen` (`mobile/src/screens/ProfileScreen.tsx`): Render user details from `GET /api/profile` and multipart avatar upload (`POST /api/profile/upload`) without hardcoded json content-type.
  - [x] App Navigation (`mobile/App.tsx`): Bottom navigation tab bar (Catalog, Cart with item badge, Orders, Profile) and screen flow transitions.
  - [x] Test Harness & Unit Tests:
    - [x] Update `mobile/src/test-utils/fakeBackend.ts` with cart, checkout, orders, and profile endpoints.
    - [x] Add `mobile/src/__tests__/CartFlow.test.tsx`.
    - [x] Add `mobile/src/__tests__/CheckoutFlow.test.tsx`.
    - [x] Add `mobile/src/__tests__/ProfileOrdersFlow.test.tsx`.
- [x] **Playwright / Mobile QA Specialist**:
  - [x] Author Maestro flows in `mobile-automation/maestro/flows/`:
    - [x] `cart_add_remove.yaml`
    - [x] `checkout_success.yaml`
    - [x] `checkout_retry_chaos.yaml`
    - [x] `orders_history.yaml`
    - [x] `profile_view.yaml`
  - [x] Validate flow variables with `npm run check:flows` and `npm run maestro:env`.
- [x] **Security Officer**:
  - [x] Verify Bearer token authorization in all authenticated endpoints.
  - [x] Ensure safe multipart FormData boundaries in avatar upload without credentials leakage.
  - [x] Confirm no hardcoded API paths or `testID` literals violating project lint rules.
- [x] **DevOps Engineer**:
  - [x] Monorepo verification: `npm run typecheck`, `npm run lint`, `npm test` across workspaces.
  - [x] Push branch `feature/mobile-m1-2-cart-checkout-profile` and open Pull Request with `gh pr create`.

---

## 2. Sprint M1.2 Review Comments & Refinement Loop

| Gate / Reviewer | Target Role | Review Feedback & Comments | Gate Status |
| :--- | :--- | :--- | :--- |
| **SDET Architect Review** | Senior SDE | Contract IDs mapped in `shared/contracts/testIds.ts` and test catalog updated with `MOB_M1_16` through `MOB_M1_25`. All 5 Maestro flows check cleanly with 97 contract variables. | `[APPROVED]` |
| **Dev Architect Review** | Senior SDE | Zero `any` types. Synchronous setState inside effect in `CartContext` fixed to prevent cascading renders. Overlay navigation keeps `<CatalogScreen>` mounted so search/scroll states survive transitions. | `[APPROVED]` |
| **Security Officer Review** | Senior SDE | All cart, checkout, orders, and profile endpoints enforce Bearer authentication with token refresh. Multipart FormData in avatar upload omits JSON headers, preventing Multer boundary rejection and payload tampering. | `[APPROVED]` |
| **Product Owner Review** | DevOps Engineer | Definition of Done satisfied across all criteria: 100% green unit tests (37/37 mobile, 136/136 backend), typecheck and linting clean. Authorized for release and PR creation. | `[APPROVED]` |
| **Independent PR Review** | Senior SDE / QA | Fresh session review of PR #112 identified: (1) RN `Blob` multipart failure on Android in `ProfileScreen.tsx` (switched to `data:image/png;base64,...` URI object via RN `FormData`), (2) missing `hideKeyboard`/`scrollUntilVisible` in Maestro checkout flows, (3) session-scoped `CartProvider` & `mutationSeq` guard against cross-user stale state/out-of-order responses, (4) `BackHandler` routing on checkout confirmation, (5) digit validation & space stripping + `status === 0` retry in `CheckoutScreen.tsx`, (6) newest-first sorting & defensive formatting in `OrdersScreen.tsx`, (7) `fakeBackend` contract parity and expanded unit/Maestro test assertions. All items resolved. | `[FIXED]` |

---

## 3. Definition of Done (DoD) Checklist

- [x] All user stories satisfied for Cart, Checkout, Orders, and Profile.
- [x] Zero `any` types and clean TypeScript compilation across monorepo (`npm run typecheck`).
- [x] ESLint rules pass with 0 warnings (`npm run lint`).
- [x] 100% test pass rate across backend and mobile test suites (`mobile: npm test`, `backend: npm test`).
- [x] `specs/test_cases_catalog.md` synchronized with new test cases.
- [x] Maestro flow checker passes with all variables sourced from `@buggybooks/contracts`.
- [x] Pull Request opened via `gh pr create` with structured summary and test evidence.
