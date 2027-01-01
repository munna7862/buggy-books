# Task Backlog: Feature #6 PR 1 — Sandboxed Payment iFrame & 3DS Challenge

## Current Focus: Opt-in `usePaymentIframe` chaos toggle, isolated embed routes, 3DS OTP challenge modal, and Playwright E2E coverage

**Branch**: `feature/payment-iframe-hurdle`  
**Plan Sequence**: PR 1 of 3 (Payment iFrame & 3DS -> Drag-and-Drop Wishlist -> Virtualized/Infinite-Scroll Catalog)

---

## 1. Task Checklist & Personas

- [x] **Dev Architect / Senior SDE**:
  - [x] Add `usePaymentIframe?: boolean` to `shared/types/chaos.types.d.ts`, `backend/src/data/chaosStore.ts`, and `backend/src/controllers/testController.ts` (strict Zod schema).
  - [x] Add same-origin `postMessage` protocol helper (`paymentIframeProtocol.ts`) with runtime type guards and per-mount `channelId`.
  - [x] Add isolated `/embed/payment-frame` (`PaymentFramePage.tsx`) and `/embed/three-ds-frame` (`ThreeDSFramePage.tsx`) routes outside `AppShell`.
  - [x] Add `PaymentIframeForm.tsx`, `ThreeDSChallengeModal.tsx`, wire `PaymentStep.tsx`, `Checkout.tsx`, `ChaosContext.tsx` (`refreshConfig`), `ChaosDashboard.tsx` (`#toggle-payment-iframe`), and HSL styles (`_pages.css`).
- [x] **SDET / QA Specialist**:
  - [x] Add backend Jest tests in `testController.test.ts` (default, validation, isolation, reset).
  - [x] Add frontend Vitest tests in `PaymentIframe.test.tsx`, `Checkout.test.tsx`, and `ChaosDashboard.test.tsx`.
  - [x] Extend `CheckoutPage` and `ChaosDashboardPage` POMs with `frameLocator` getters and wrappers.
  - [x] Create `Test_008_PaymentIframeAnd3DS.spec.ts`, mirrored JSON test data, and sync `specs/test_cases_catalog.md`, `intentional_bugs.md`, and `README.md`.
- [x] **Verification & Review**:
  - [x] Initial local verification passed (`lint`, `typecheck`, `build`, Jest `141/141`, Vitest `86/86`, Mobile `53/53`, `contracts.test.ts` `29/29`, `finalize-spec` `33/33` & `11/11`).
  - [x] Initial Playwright Chromium E2E caught real button-reuse auto-submit bug (`UI_IFRAME_01`, `UI_IFRAME_03`) and hidden switch label click (`UI_IFRAME_04`).
  - [x] Complete independent review via fresh `research` subagent and resolve all valid findings (`CHANGES_REQUESTED` -> fixed).
  - [x] Re-verify full suite and Playwright Chromium E2E post-fixes (`12/12` passed, `0` retries).
- [ ] **DevOps / Release**:
  - [ ] Sync with `origin/main`, push branch, open PR, wait for all CI checks green, squash-merge, and sync local `main`.

---

## 2. Review Sign-offs

| Gate / Reviewer | Target Role | Review Feedback & Comments | Gate Status |
| :--- | :--- | :--- | :--- |
| **Independent Reviewer** | Dev / Security / QA | Initial verdict `CHANGES_REQUESTED` (0 CRITICAL, 0 HIGH, 4 MEDIUM, 8 LOW, 6 NIT). All valid findings + E2E button-reuse, switch-label, and legacy `CheckoutPage` caller fixes verified 100% green (`lint`, `typecheck`, Jest `141/141`, Vitest `89/89`, Mobile `53/53`, `finalize-spec` `33/33` & `11/11`, Playwright Checkout E2E `12/12`). | `[APPROVED]` |

## Sprint Review Comments & Refinement Loop

- `[E2E_RUN] -> [SDE]`: Clicking `#wizard-next-btn` on Step 2 swapped in `<button type="submit">Complete Payment</button>` without distinct React `key` props, causing immediate form submit and opening `#three-ds-modal` automatically on Step 3 arrival. **Fix**: Added `key="wizard-next"` and `key="wizard-submit"` in `Checkout.tsx`.
- `[E2E_RUN] -> [QA]`: `.chaos-switch` hides `#toggle-payment-iframe` checkbox visually (`opacity: 0; width: 0; height: 0`). **Fix**: Click `label[for="toggle-payment-iframe"]` in `ChaosDashboardPage.togglePaymentIframe`.
- `[E2E_RUN] -> [QA]`: Legacy `completePaymentSuccessfully` and `completePaymentAfterInvalidCardRetry` in `CheckoutPage` had relied on the old Step 2 -> Step 3 auto-submit bug. **Fix**: Explicitly advance to Step 3 (`waitForStepActive(3)`) before calling `submitPaymentUntilConfirmation`. Verified across `Test_001`, `Test_002`, `Test_004`, `Test_005`, and `Test_008_PaymentIframeAnd3DS` (`12/12` passed, `0` retries).
- `[INDEPENDENT_REVIEW] -> [SDE]` (MEDIUM #1): Stale `formData` closure in `PaymentFramePage.updateField` could overwrite batched/autofill updates. **Fix**: Added synchronous `formDataRef` (plus `dirtyFieldsRef` for LOW #9 early-typing protection).
- `[INDEPENDENT_REVIEW] -> [SDE]` (MEDIUM #2): 3DS approval lacked double-submit guard. **Fix**: Added `submittedRef`/disabled buttons in `ThreeDSFramePage`, `settledRef` in `ThreeDSChallengeModal`, and `status === 'loading'` guard in `useCheckout.submit()`.
- `[INDEPENDENT_REVIEW] -> [SDE]` (MEDIUM #3): `ChaosContext` polling could overwrite newer `refreshConfig()` response or fire after unmount. **Fix**: Added shared monotonic `requestIdRef` and `mountedRef`.
- `[INDEPENDENT_REVIEW] -> [QA]` (MEDIUM #4 & LOW #11–#12): `UI_IFRAME_01`/`03` used non-polling `isStepIndicatorActive(3)`; `UI_IFRAME_02`/`03` omitted `POST /api/test/config` status check; iframe clicks called `BasePage.doClick` mobile-menu logic. **Fix**: Added `waitForStepActive`, `clickInFrame`, `isThreeDsErrorBannerVisible`, HTTP 200 checks, and expanded `PaymentIframe.test.tsx`.
- `[INDEPENDENT_REVIEW] -> [SDE/DOCS]` (LOW #5–#8, #10 & NIT #13–#17): Upgraded `createFrameChannelId` to `crypto.getRandomValues`, gated `BB_PAYMENT_META` behind `isFrameReadyRef`, added `extractPaymentData`, Escape cancel + focus restore + `max-height: 90vh` on 3DS modal, `inputMode="numeric"`/`maxLength={6}` on OTP, redacted CVV log, aligned type imports and `PaymentStep` indentation, and clarified isolated same-origin iframe / demo OTP behavior in `intentional_bugs.md`.
