# Task Backlog: Sprint M2.1 - Opt-In Mobile Chaos & Maestro Launch Stability

## Current Focus: Backend ChaosConfig mobile flags, ChaosContext/QA ChaosScreen, 5 mobile chaos anti-patterns, and Android 14 launch stability

**Goal**: Implement all 5 opt-in mobile chaos parameters (`mobileObfuscatedIds`, `mobileKeyboardOcclusion`, `mobileAddToCartDelayMs`, `mobileSimulatedOffline`, `mobileLandscapeShift`) backed by `/api/test/config` (polled on launch and resume), add a QA-variant-only Chaos screen (`APP_VARIANT=qa`), ship 5 Maestro chaos flows, and stabilize cold-start Maestro launches on Android 14 CI emulators.

---

## 1. Sprint Backlog & Personas

- [x] **Mobile QA Specialist (Hotfix)**:
  - [x] Diagnose `Maestro on Android Emulator` `login-screen` timeout on `main` (`ActivityManager` `force-stop` / `clearApplicationUserData` race on Android 34).
  - [x] Extract `mobile-automation/maestro/subflows/launch_clean.yaml` (`stopApp` -> `clearState` -> `launchApp: { stopApp: false }` inside `retry: maxRetries: 2`) across all clean-start flows.
- [x] **SDET Architect**:
  - [x] Extend `shared/types/chaos.types.d.ts` and `shared/contracts/testIds.ts` (`app.offlineBanner`, `app.offlineRetry`, `nav.chaosTab`, `chaos.*`, `OBFUSCATED_TEST_IDS`, `resolveMobileTestId`).
  - [x] Update `specs/test_cases_catalog.md` with Section 23 (`MOB_M2_01` – `MOB_M2_06`).
- [x] **Dev Architect & Senior SDE**:
  - [x] Backend: Add mobile chaos defaults to `chaosStore.ts`, strict Zod validation in `testController.ts`, and tests in `testController.test.ts`.
  - [x] App Config: Set `orientation: 'default'` and `extra.appVariant` in `mobile/app.config.ts`.
  - [x] Mobile `ChaosContext` (`mobile/src/chaos/ChaosContext.tsx`): Read `/api/test/config` on launch and `AppState` resume; provide `tid()`, `isQaVariant()`, `updateChaosConfig()`, `resetChaos()`.
  - [x] `ChaosScreen` (`mobile/src/screens/ChaosScreen.tsx`): QA-variant-only control screen (`APP_VARIANT=qa` / `EXPO_PUBLIC_APP_VARIANT=qa`).
  - [x] Anti-pattern integrations in `CatalogScreen.tsx`, `BookDetailScreen.tsx`, `CartScreen.tsx`, `CheckoutScreen.tsx`, `client.ts`, and `App.tsx` (`OfflineBanner`).
  - [x] Unit tests in `mobile/src/__tests__/ChaosFlow.test.tsx` against updated `fakeBackend.ts`.
- [x] **Playwright / Mobile QA Specialist**:
  - [x] Add helper JS scripts & 5 Maestro flows: `chaos_obfuscated_ids.yaml`, `chaos_keyboard_occlusion.yaml`, `chaos_add_to_cart_delay.yaml`, `chaos_simulated_offline.yaml`, `chaos_landscape_shift.yaml`.
  - [x] Verify `npm run check:flows` (114 contract variables).
- [x] **DevOps Engineer**:
  - [x] Verify `typecheck`, `lint`, `mobile:test:ci` (53/53), `backend:test` (137/137), `frontend:test` (81/81).
  - [ ] Push branch `feature/mobile-m2-1-opt-in-chaos`, open PR with `run-mobile-e2e` label, verify emulator CI 100% green, and merge to `main`.

---

## 2. Review Sign-offs

| Gate / Reviewer | Target Role | Review Feedback & Comments | Gate Status |
| :--- | :--- | :--- | :--- |
| **SDET Architect** | Senior SDE | Contracts & `MOB_M2_01`–`MOB_M2_06` synchronized; 114 Maestro variables validated cleanly. | `[APPROVED]` |
| **Dev Architect** | Senior SDE | Derived draft state avoids synchronous `setState` in effects; optional `subscription?.remove()` and timer ref cleanups avoid teardown leaks. | `[APPROVED]` |
| **Security Officer** | Senior SDE | QA Chaos tab strictly gated behind `APP_VARIANT=qa`; Zod `.strict()` schema rejects unvalidated config keys. | `[APPROVED]` |
| **Product Owner** | DevOps Engineer | Pending green Android emulator CI run (`run-mobile-e2e`). | `[PENDING CI]` |
