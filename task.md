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
- [ ] **Release & CI**: Sync `origin/main`, push, open PR, wait for all PR checks (incl. CodeQL) green, squash-merge, pull `main`, and verify post-merge `Playwright Automation CI` passes.

## Bugfix Review Sign-offs

| Gate / Reviewer | Target Role | Review Feedback & Comments | Gate Status |
| :--- | :--- | :--- | :--- |
| **Independent CI Bugfix PR Reviewer** | Dev / Security / QA | Initial `CHANGES_REQUESTED` (`HIGH #1`, `MEDIUM #2`, `LOW #3/#5`). All valid findings fixed and re-verified (`backend/db.json` restored and clean). | `[APPROVED]` |

### Bugfix Review Comments & Refinement Loop
- `[Independent Reviewer] -> [Senior SDE / QA]`: **HIGH #1** Tracked `backend/db.json` polluted by local runs of un-isolated `Test_001_RegisterAndLoginUser.spec.ts` -> Fixed: restored `backend/db.json` (`git checkout -- backend/db.json`).
- `[Independent Reviewer] -> [QA]`: **MEDIUM #2** `Test_001_RegisterAndLoginUser.spec.ts` remained un-isolated -> Fixed: added per-test `x-test-session-id` across helpers, both `describe` blocks, direct requests, and `unauthContext` (`dispose()` in `finally`).
- `[Independent Reviewer] -> [Senior SDE]`: **LOW #3** `api.test.ts` hardcoded `config.isTest = true` in `finally` -> Fixed: saved and restored original property descriptor.
- `[Independent Reviewer] -> [QA]`: **LOW #5** Unconditional `afterEach` `DELETE /api/test/session/${sessionId}` and `unauthContext.dispose()` outside `finally` -> Fixed: added `if (sessionId)` guard + reset across all 7 specs and wrapped `unauthContext.dispose()` in `finally`.
