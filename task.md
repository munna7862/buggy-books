# Task Backlog: Feature #6 PR 2 — Drag-and-Drop Reading Wishlist

## Current Focus: Full-stack `/api/wishlist` (session-sandboxed), native HTML5 Drag-and-Drop `/wishlist` UI, authenticated save buttons, and E2E coverage

**Branch**: `feature/drag-drop-wishlist`  
**Plan Sequence**: PR 2 of 3 (PR #124 merged -> **Drag-and-Drop Wishlist** -> Virtualized/Infinite-Scroll Catalog)

---

## 1. Task Checklist & Personas

- [x] **DevOps / Setup**:
  - [x] Squash-merge PR #124 (`de61485`), sync local `main`, and branch `feature/drag-drop-wishlist`.
- [x] **Dev Architect / Senior SDE**:
  - [x] Add `WishlistItem` to `shared/types/book.types.d.ts` and export from `shared/types/index.d.ts`.
  - [x] Add prototype-safe `wishlists` store and CRUD/reorder methods to `backend/src/data/dataStore.ts` (reset cleanly by `resetData()`).
  - [x] Add `backend/src/services/wishlist.service.ts`, `backend/src/controllers/wishlistController.ts`, and authenticated `/api/wishlist*` routes in `backend/src/routes/api.ts`.
  - [x] Add frontend API methods (`frontend/src/api.ts`), MSW handlers (`frontend/src/mocks/handlers.ts`), `useWishlist.ts`, `Wishlist.tsx`, `/wishlist` protected route and authenticated navbar link (`App.tsx`), authenticated-only toggle buttons (`Catalog.tsx`, `BookDetail.tsx`), and HSL styles (`_pages.css`).
- [x] **SDET / QA Specialist**:
  - [x] Add backend Jest tests (`backend/src/__tests__/wishlist.test.ts`).
  - [x] Add frontend Vitest tests (`Wishlist.test.tsx` + `Catalog.test.tsx`).
  - [x] Create `WishlistPage` POM, register fixture in `base.fixture.ts`, extend `CatalogPage`, add `Test_001_DragDropWishlist.spec.ts` + `Test_001_WishlistApi.spec.ts` with mirrored JSON data.
  - [x] Synchronize `specs/test_cases_catalog.md`, `README.md`, and `intentional_bugs.md`.
- [x] **Verification & Review**:
  - [x] Run local `lint`, `typecheck`, `test:unit`, `test:mobile`, `contracts.test.ts`, `finalize-spec`, and Playwright Chromium/API specs (including `VIS_REG_01`).
  - [x] Complete independent review via fresh `research` subagent and resolve all valid findings.
- [ ] **DevOps / Release**:
  - [ ] Sync with `origin/main`, push branch, open PR, wait for all CI checks green, squash-merge, and sync local `main`.

---

## 2. Review Sign-offs

| Gate / Reviewer | Target Role | Review Feedback & Comments | Gate Status |
| :--- | :--- | :--- | :--- |
| **Independent Reviewer** | Dev / Security / QA | Initial verdict `CHANGES_REQUESTED` (1 HIGH, 5 MEDIUM, 8 LOW, 6 NIT). All findings resolved and verified green. | `[APPROVED]` |

## Sprint Review Comments & Refinement Loop

- `[Independent Reviewer] -> [Senior SDE / QA]`: **HIGH #1** `BookDetail.test.tsx` lacked `<AuthProvider>` and wishlist API mocks -> Fixed: wrapped renders in `<AuthProvider>`, added wishlist mocks + `localStorage.clear()`, added unauth/auth toggle tests.
- `[Independent Reviewer] -> [Senior SDE]`: **MEDIUM #2** `useWishlist.ts`/`Wishlist.tsx` concurrent drag/action race could stall busy flags -> Fixed: added `activeMutationRef`, `isAnyBusy`, `clearing` flag, disabled drags/controls while busy, released flags cleanly in `finally`.
- `[Independent Reviewer] -> [Senior SDE]`: **MEDIUM #3 & #4** `Catalog.tsx`/`BookDetail.tsx` stale wishlist state across logout/user/`:id` switch, scalar toggle lock, and `401` `undefined` crash -> Fixed: keyed wishlist state by `username` (and `username:id`), `Set<string>` for `Catalog` toggles, seq/mounted guards, and `if (!res || !Array.isArray(res.items)) return;`.
- `[Independent Reviewer] -> [Senior SDE]`: **MEDIUM #5** `wishlist.service.ts` non-atomic `moveToCart` -> Fixed: added atomic `dataStore.moveWishlistItemToCart(username, book)` saving once with prototype-safe key assignment.
- `[Independent Reviewer] -> [QA]`: **MEDIUM #6** Reset tests registered a new username instead of re-registering the same user -> Fixed in both `wishlist.test.ts` and `Test_001_WishlistApi.spec.ts`.
- `[Independent Reviewer] -> [Dev / Security / QA]`: **LOW #7–#14 & NIT #15–#20** -> Fixed: `401`/undefined guards & duplicate-ID check in `useWishlist.ts`; `encodeURIComponent` + empty guard in `api.ts`; `BadRequestError` on unsafe username in `dataStore.ts`; `.max(1000)` on `reorderWishlistSchema`; CSRF cookie/Bearer test in `wishlist.test.ts`; exact `URL.pathname` matcher + `evaluateAll` in `wishlist.page.ts`; per-test `x-test-session-id` + cleanup + random suffix + `201` asserts in `Test_001_WishlistApi.spec.ts`; `#2`/`#3` badge asserts in `Test_001_DragDropWishlist.spec.ts`; `handleDragLeave` `contains(relatedTarget)` check; aligned `'In Wishlist'` label, `aria-label`, and `aria-hidden` icons; WCAG AA hover contrast & `.sr-only` `clip-path`; MSW handler validation; `README.md` reset doc update.
