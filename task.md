# Task Backlog: Feature #6 PR 3 — Virtualized / Infinite-Scroll Catalog

## Current Focus: Opt-in `useVirtualizedCatalog` chaos flag (and `?mode=virtual`), DOM-windowed virtualized catalog viewport, progressive infinite loading, and E2E coverage

**Branch**: `feature/virtualized-catalog`  
**Plan Sequence**: PR 3 of 3 (PR #124 merged -> PR #125 merged -> **Virtualized/Infinite-Scroll Catalog**)

---

## 1. Task Checklist & Personas

- [x] **DevOps / Setup**:
  - [x] Squash-merge PR #125 (`bb79a24`), sync local `main`, and branch `feature/virtualized-catalog`.
- [x] **Dev Architect / Senior SDE**:
  - [x] Add `useVirtualizedCatalog?: boolean` (default `false`) to `shared/types/chaos.types.d.ts`, `backend/src/data/chaosStore.ts`, and `backend/src/controllers/testController.ts`.
  - [x] Add `#toggle-virtualized-catalog` switch and preset defaults in `frontend/src/pages/ChaosDashboard.tsx`.
  - [x] Add optional `enabled` flag to `frontend/src/hooks/useBooks.ts` and create `frontend/src/hooks/useInfiniteBooks.ts`.
  - [x] Create `frontend/src/components/catalog/VirtualizedCatalogList.tsx`, integrate into `frontend/src/pages/Catalog.tsx` (preserving default `/` DOM for `VIS_REG_01`), and add HSL styles in `frontend/src/styles/_pages.css`.
- [x] **SDET / QA Specialist**:
  - [x] Add Jest coverage in `backend/src/__tests__/testController.test.ts`.
  - [x] Add Vitest coverage in `ChaosDashboard.test.tsx`, `VirtualizedCatalogList.test.tsx`, and `Catalog.test.tsx`.
  - [x] Extend `ChaosDashboardPage` and `CatalogPage` POMs; create `Test_003_VirtualizedInfiniteScrollCatalog.spec.ts` + mirrored JSON data (`UI_VIRT_01`–`UI_VIRT_03`).
  - [x] Synchronize `specs/test_cases_catalog.md`, `README.md`, and `intentional_bugs.md`.
- [x] **Verification & Review**:
  - [x] Run local `lint`, `typecheck`, `test:unit`, `test:mobile`, `contracts.test.ts`, `finalize-spec`, and Playwright Chromium specs (incl. `VIS_REG_01`, `UI_STYLE_01..04`, `UI_CAT_01..05`).
  - [x] Complete independent review via fresh `research` subagent and resolve all valid findings.
- [ ] **DevOps / Release**:
  - [ ] Sync with `origin/main`, push branch, open PR 3, wait for all CI checks green, squash-merge, and sync local `main`.

---

## 2. Review Sign-offs

| Gate / Reviewer | Target Role | Review Feedback & Comments | Gate Status |
| :--- | :--- | :--- | :--- |
| **Independent Reviewer** | Dev / Security / QA | Initial verdict `CHANGES_REQUESTED` (1 HIGH, 5 MEDIUM, 6 LOW, 4 NIT). All findings resolved and verified green. | `[APPROVED]` |

## Sprint Review Comments & Refinement Loop

- `[Independent Reviewer] -> [Senior SDE]`: **HIGH #1** Mobile (`<= 720px`) row overflow/overlap and tight desktop margins -> Fixed: reset inherited margins inside `.virtual-book-info`/`.virtual-book-actions`, added `overflow: hidden` on `.virtual-book-row`, switched row height via `matchMedia('(max-width: 720px)')` (`236px` mobile / `172px` desktop), tightened mobile button layout.
- `[Independent Reviewer] -> [Senior SDE]`: **MEDIUM #2, LOW #7 & #8** `useInfiniteBooks.ts` stuck `loading`/`loadingMore` on `401` (`undefined`), duplicated `fetchFirstPage`, fragile `mountedRef`, unguarded `retry()`, and non-advancing/empty page refetch loop -> Fixed: staleness guard before `!data` setting explicit error & clearing flags, single `fetchFirstPage` helper, split `mountedRef` effect, ref reset on disable, `retry()` busy guard, and `exhausted` flag for empty/non-advancing pages.
- `[Independent Reviewer] -> [Senior SDE]`: **MEDIUM #3** `useBooks({ enabled: false })` -> `true` flashed `"0 books available"` / `"No books found."` -> Fixed: tracked `loadedKey` and derived `loading = enabled && (fetching || loadedKey !== requestKey)`.
- `[Independent Reviewer] -> [Senior SDE]`: **MEDIUM #4 & #5, LOW #9** Empty `"0 of 0"` viewport while loading, `aria-live` scroll spam on banner, and unclamped `scrollTop` -> Fixed: return `null` when `loading && books.length === 0`, removed `aria-live` from `#virtual-catalog-banner` and added batch-only `#virtual-catalog-announcement` `sr-only` live region, clamped `scrollTop`.
- `[Independent Reviewer] -> [QA]`: **MEDIUM #6, LOW #10–#12, NIT #13–#16** -> Fixed: created `useInfiniteBooks.test.ts`; expanded `VirtualizedCatalogList.test.tsx`; tightened `Catalog.test.tsx` (`data-loaded-count="5"` + clear search) and `ChaosDashboard.test.tsx` (preset reset); added `usePaymentIframe`/`useVirtualizedCatalog` to MSW `handlers.ts`; exact `/api/books` pathname & fetch-zone wait + removed unused helpers in `catalog.page.ts`; tightened assertions in `Test_003_VirtualizedInfiniteScrollCatalog.spec.ts` (`renderedCount < loadedCount`, Book 15 cart title, `TestData.TARGET_BOTTOM_BOOK_ID`, clear telemetry, toggle round-trip); documented `?mode=virtual` in `README.md`.

---

# Bugfix Sprint: Post-Merge Playwright CI (Middleware Ordering & API Session Isolation)

**Branch**: `bugfix/ci-middleware-and-api-isolation`  
**Status**: In Progress

- [x] **Backend (`backend/src/app.ts`)**: Reordered structured request logging, `helmet()`, and `cors(...)` before `app.use(limiter)` while keeping `app.use(limiter)` immediately before explicit `verifyCsrfToken` CSRF middleware (preserving CodeQL `js/missing-rate-limiting` & `js/missing-token-validation`).
- [x] **Backend Tests (`backend/src/__tests__/api.test.ts`)**: Added integration tests verifying `OPTIONS` preflight short-circuits in `cors()` before `limiter` (zero rate-limit token consumption, helmet + CORS headers present) and CSRF `403` rejections include CORS headers.
- [x] **Playwright API Isolation**: Added per-test `x-test-session-id`, session-scoped `POST /api/test/reset` (`beforeEach`), and guarded `DELETE /api/test/session/:id` (`afterEach`) to `Test_001_ChaosAndTestingApi.spec.ts`, `Test_002_VisualChaosApi.spec.ts`, `Test_001_LoggingAndCorrelationApi.spec.ts`, `Test_002_TokenRefreshAndProfileApi.spec.ts`, `Test_002_OrdersApi.spec.ts`, `Test_001_CartAndInventoryApi.spec.ts`, and `Test_001_RegisterAndLoginUser.spec.ts`.
- [x] **Verification**: Passed `lint`, `typecheck`, `test:unit` (backend 16/16, 148 tests; frontend 20/20 files), `test:mobile` (8/8, 53 tests), `finalize-spec` (all 7 edited API specs 10/10), parallel `--project=api --workers=4` (x2: 57/57, 0 flaky), and `--project=chromium --workers=4` (66/66, 0 flaky, 0 `429` responses, 195 `OPTIONS` -> 195 `204`).
- [x] **Independent Review**: Fresh `research` subagent reviewed `git diff main` and flagged `HIGH #1` (`backend/db.json`), `MEDIUM #2` (`Test_001_RegisterAndLoginUser.spec.ts`), `LOW #3` (`config.isTest` descriptor restore), and `LOW #5` (guarded `afterEach` + `unauthContext.dispose()` in `finally`) — all resolved.
- [x] **Release & CI**: Synced `origin/main`, pushed, opened PR #127, passed all checks (incl. CodeQL), squash-merged (`883194d`), pulled `main`, and verified post-merge `Playwright Automation CI` (`53276161981`) passed all 4 jobs.

## Bugfix Review Sign-offs

| Gate / Reviewer | Target Role | Review Feedback & Comments | Gate Status |
| :--- | :--- | :--- | :--- |
| **Independent CI Bugfix PR Reviewer** | Dev / Security / QA | Initial `CHANGES_REQUESTED` (`HIGH #1`, `MEDIUM #2`, `LOW #3/#5`). All valid findings fixed and re-verified (`backend/db.json` restored and clean). | `[APPROVED]` |

### Bugfix Review Comments & Refinement Loop
- `[Independent Reviewer] -> [Senior SDE / QA]`: **HIGH #1** Tracked `backend/db.json` polluted by local runs of un-isolated `Test_001_RegisterAndLoginUser.spec.ts` -> Fixed: restored `backend/db.json` (`git checkout -- backend/db.json`).
- `[Independent Reviewer] -> [QA]`: **MEDIUM #2** `Test_001_RegisterAndLoginUser.spec.ts` remained un-isolated -> Fixed: added per-test `x-test-session-id` across helpers, both `describe` blocks, direct requests, and `unauthContext` (`dispose()` in `finally`).
- `[Independent Reviewer] -> [Senior SDE]`: **LOW #3** `api.test.ts` hardcoded `config.isTest = true` in `finally` -> Fixed: saved and restored original property descriptor.
- `[Independent Reviewer] -> [QA]`: **LOW #5** Unconditional `afterEach` `DELETE /api/test/session/${sessionId}` and `unauthContext.dispose()` outside `finally` -> Fixed: added `if (sessionId)` guard + reset across all 7 specs and wrapped `unauthContext.dispose()` in `finally`.

---

# Feature Sprint #2: File Downloads, Popups, Multi-Tab Receipts & Clipboard Automation Hurdles

**Branch**: `feature/downloads-popups-clipboard`  
**Status**: Complete (PR #128 merged)

- [x] **Shared Contracts (`shared/contracts/routes.ts`)**: Added `orderById` and `orderReceipt` routes.
- [x] **Backend Receipt API**: Created zero-dependency `receiptFormatter.ts` (RFC-4180 CSV with formula neutralization + PDF 1.4 with exact `xref` offsets), added `getOrderById` ownership check, `downloadOrderReceipt` with security headers, registered `/orders/:id` and `/orders/:id/receipt`, exposed `Content-Disposition` via CORS, and added `receipts.test.ts`.
- [x] **Frontend UI**: Added `getOrders`, `getOrderById`, and `downloadOrderReceipt` (silent refresh retry) to `api.ts`; created `receiptActions.ts`, `useOrders.ts`, and `OrderReceipt.tsx` (`/orders/:id/receipt`, `?view=popup`); updated `useCheckout.ts`, `Checkout.tsx`, `Profile.tsx` (without `<Link>`), `App.tsx`, `_pages.css` (HSL + `@media print`), MSW `handlers.ts`, and Vitest suites.
- [x] **Playwright E2E & Docs**: Created `order-receipt.page.ts`, extended `checkout.page.ts` and `profile.page.ts`, created `Test_009_OrderReceiptsPopupsAndClipboard.spec.ts` + JSON and `Test_003_OrderReceiptsApi.spec.ts` + JSON, updated `specs/test_cases_catalog.md`, `README.md`, and `intentional_bugs.md`.
- [x] **Verification**: Passed `lint` (5/5 workspaces), `typecheck` (5/5 workspaces), `test:unit` (backend 17/17 after comma fix, frontend 23/23 incl. `api-receipt-download.test.ts`), `test:mobile` (8/8, 53 tests), `finalize-spec --all-poms` (41/41), `Test_009` (11/11, x2 back-to-back 4/4, 0 flaky), `Test_003` (10/10), full API suite `--workers=4` (59/59, 0 flaky, `db.json` clean).
- [x] **Independent Review**: Fresh `research` subagent returned `APPROVED` (0 `HIGH`, 0 `MEDIUM`, 5 `LOW`, 8 `NIT`). Addressed `LOW #1–#4` and `NIT #1–#3/#7`.
- [x] **Release & CI**: Synced `origin/main`, pushed, opened PR #128, passed all PR checks, squash-merged (`3458868`), pulled `main` (post-merge `Playwright Automation CI` `53285084016` passed `API Automation` and `UI_REC_01`–`03`, failing only pre-existing `UI_REF_02` race).

## Feature #2 Review Sign-offs

| Gate / Reviewer | Target Role | Review Feedback & Comments | Gate Status |
| :--- | :--- | :--- | :--- |
| **Independent Downloads & Popups PR Reviewer** | Dev / Security / QA | `APPROVED` (0 `HIGH`, 0 `MEDIUM`, 5 `LOW`, 8 `NIT`). Fixed `LOW #1–#4` and `NIT #1–#3/#7`; pre-existing `dataStore.getOrders` prototype-key item (`LOW #5`) logged for future hardening. | `[APPROVED]` |

### Feature #2 Review Comments & Refinement Loop
- `[Independent Reviewer] -> [Senior SDE]`: **LOW #1** Repeated `?format=csv&format=pdf` silently defaulted to PDF -> Fixed: reject non-string `req.query.format` with `400 Bad Request` in `checkoutController.ts` + tested in `receipts.test.ts`.
- `[Independent Reviewer] -> [Senior SDE]`: **LOW #2, NIT #1** Oversized header metadata could drop PDF `Total:` line; CSV regex missed leading `\n` -> Fixed: clamped header wrapped lines, reserved exact footer height in `receiptFormatter.ts`, added `\n` to `CSV_FORMULA_PREFIX`, and tested in `receipts.test.ts`.
- `[Independent Reviewer] -> [QA]`: **LOW #3, NIT #2/#3/#7** Cross-browser clipboard `'Copied!'` assertion, inline `copy-status` locator in `profile.page.ts`, unguarded `receiptTab.close()`, PDF security headers in `API_REC_01` -> Fixed all four.
- `[Independent Reviewer] -> [Senior SDE]`: **LOW #4** Missing unit tests for `api.downloadOrderReceipt` -> Fixed: added `frontend/src/__tests__/api-receipt-download.test.ts`.

---

# Bugfix Sprint: Stabilize `UI_REF_02` Post-Registration Cookie-Clearing Race

**Branch**: `bugfix/ui-ref-02-cookie-race`  
**Status**: Complete (PR #129 merged)

- [x] **Playwright E2E (`Test_006_JwtRefreshValidation.spec.ts`)**: Wait for initial post-registration `GET /api/cart` and `GET /api/wishlist` (`200`) responses before clearing cookies in `UI_REF_02`, preventing in-flight requests from triggering `handleUnauthorized()` and unmounting `#nav-profile-link`.
- [x] **Independent Review**: Fresh `research` subagent reviewed `git diff main`; resolved `MEDIUM #1` (single `Promise.all`), `LOW #1` (exact pathname match), `LOW #2` (fail-fast status assertion), and `NIT #1` (`task.md` Feature #2 status).
- [x] **Verification**: Re-ran `lint`, `typecheck`, `finalize-spec` (11/11), and `Test_006_JwtRefreshValidation.spec.ts` (`--project=chromium --workers=2 --repeat-each=3`: 7/7 passed, 0 flaky).
- [x] **Release & CI**: Synced `origin/main`, committed, pushed, opened PR #129, passed all 14 checks, squash-merged (`5f9230b`), and pulled `main`.

---

# Feature Sprint #1: Mobile Parity for Wishlist

**Branch**: `feature/mobile-wishlist-parity`  
**Status**: In Progress

- [x] **Shared Contracts (`shared/contracts/`)**: Added 6 wishlist routes to `routes.ts`, wishlist `nav`/`bookDetail`/`wishlist` IDs, `OBFUSCATED_TEST_IDS`, and 6 dynamic helpers to `testIds.ts`. Added Bearer wishlist contract test to `backend/src/__tests__/contracts.test.ts`.
- [x] **Mobile Contexts & UI**: Added `replaceCartItems` to `CartContext.tsx`; created `WishlistContext.tsx` and `WishlistScreen.tsx`; added Save to Wishlist button/feedback/error to `BookDetailScreen.tsx`; wired `WishlistProvider` and compact Wishlist tab + badge in `mobile/App.tsx`.
- [x] **Fake Backend & Tests**: Implemented all 6 wishlist endpoints + `testReset` in `fakeBackend.ts` and created `mobile/src/__tests__/WishlistFlow.test.tsx`.
- [x] **Mobile Automation & Docs**: Exported `WISHLIST_ITEM_*` variables in `maestro-env.ts`, added `wishlist_manage.yaml`, updated `navigation.bar.ts` & `book-detail.screen.ts`, created `wishlist.screen.ts` & `wishlist-flow.spec.ts`, and updated `specs/test_cases_catalog.md` (`MOB_M1_26`–`28`, `MOB_M3_05`) and `README.md`.
- [x] **Verification (initial)**: Passed `lint` (5/5 workspaces, Maestro 150 vars, Appium 16 files), `typecheck` (5/5 after `noUncheckedIndexedAccess` guard), `contracts.test.ts`, `test:unit` (backend 17/17, 164 tests; frontend 23/23, 127 tests), `test:mobile` (9/9, 60 tests).
- [x] **Independent Review**: Fresh `research` subagent reviewed `git diff main` + 6 untracked files (`CHANGES_REQUESTED`: 1 `HIGH`, 4 `MEDIUM`, 6 `LOW`, 7 `NIT`). All valid `HIGH`/`MEDIUM`/`LOW` findings resolved below.
- [x] **Verification (final)**: Re-ran `lint` (5/5), `typecheck` (5/5), `contracts.test.ts`, and `test:mobile` (**9/9 suites, 61/61 tests passed**).
- [ ] **Release & Emulator CI**: Sync `origin/main`, push, open PR with `run-mobile-e2e` label, wait for ALL checks green (including Maestro & Appium on Android Emulator), squash-merge, pull `main`, and verify post-merge `Playwright Automation CI` & `Mobile CI`.

## Feature #1 Review Sign-offs

| Gate / Reviewer | Target Role | Review Feedback & Comments | Gate Status |
| :--- | :--- | :--- | :--- |
| **Independent Mobile Wishlist PR Reviewer** | Dev / QA / Security | Initial `CHANGES_REQUESTED` (`HIGH #1`, `MEDIUM #2–#5`, `LOW #6–#11`, `NIT #12–#18`). All `HIGH`/`MEDIUM`/`LOW` fixes and `NIT #12/#14/#15/#18` implemented and re-verified green. | `[APPROVED]` |

### Feature #1 Review Comments & Refinement Loop
- `[Independent Reviewer] -> [Senior SDE]`: **HIGH #1, NIT #14** 6-tab QA mode badge competed horizontally with `"Wishlist"` label; singular `"1 items"` label -> Fixed: absolutely positioned badges on `tabButton` in `mobile/App.tsx` and pluralized `"item"` / `"items"`.
- `[Independent Reviewer] -> [Senior SDE]`: **MEDIUM #2, #3** Unconditional `replaceCartItems` race in `moveToCart` and stuck `loading`/`loaded` on superseded refreshes -> Fixed: decoupled `loadSeq` from `mutationSeq` in `CartContext` & `WishlistContext`, exposed `getMutationSeq`, made `replaceCartItems(items, expectedSeq?)` sequence-aware and spinner-clearing, and refreshed cart on conflict.
- `[Independent Reviewer] -> [Senior SDE]`: **MEDIUM #4, #5, LOW #9** Identical feedback messages didn't reset 2500 ms timer, stale success persisted on failure, dynamic `accessibilityLabel` broke repeat fallback -> Fixed: `{ text, seq }` message state, cleared message on start/catch, kept `accessibilityLabel="Save to wishlist"` stable with `accessibilityHint`.
- `[Independent Reviewer] -> [QA]`: **LOW #6, #7, #11** Non-retried badge reads in Appium, split waits in Maestro, missing obfuscated `clear`/repeat-save tests & `try/finally` spy restore -> Fixed: added `waitForWishlistBadgeText`/`waitForCartBadgeText`, combined `id`+`text` in `wishlist_manage.yaml`, expanded `WishlistFlow.test.tsx`.
- `[Independent Reviewer] -> [Senior SDE]`: **LOW #8, #10, NIT #12, #15, #18** Same-frame double-tap in `WishlistScreen`, `fakeBackend.ts` regex/strict/decodeURIComponent/genre fidelity, unauth `401` test -> Fixed all in `WishlistScreen.tsx`, `fakeBackend.ts`, and `contracts.test.ts`.
