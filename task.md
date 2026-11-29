# Task Backlog: Sprint M3.1 - Appium + WebdriverIO Proving Ground

## Current Focus: `BaseMobileScreen`, Appium Screen Objects using `MOBILE_TEST_IDS`, Allure reporting, and Android CI Emulator Integration

**Goal**: Implement the `mobile-automation/appium/` proving ground extending `BaseMobileScreen` (mirroring `playwright-e2e`'s `BasePage`), encapsulate all Android UiAutomator2 locators cleanly via `MOBILE_TEST_IDS` / `accessibilityLabel` fallbacks, cover core commerce + checkout retry + mobile chaos scenarios (`MOB_M3_01`–`MOB_M3_04`), generate Allure reports, and verify on a real Android 14 CI emulator.

---

## 1. Sprint Backlog & Personas

- [x] **SDET Architect**:
  - [x] Design `BaseMobileScreen` (`mobile-automation/appium/core/base-mobile.screen.ts`) mirroring `BasePage` (`doClick`, `doEnterText`, `doGetText`, `doGetAttribute`, `doesElementExist`, `resolveWithFallback`, `scrollToA11yLabel`, `relaunchApp`, `verifyValue`, `verifyCondition`).
  - [x] Update `specs/test_cases_catalog.md` with Section 24 (`MOB_M3_01` – `MOB_M3_04`).
- [x] **Mobile QA & Automation Specialist**:
  - [x] Implement `MobileApiUtil` (`API_ROUTES` contract wrapper) & Page Objects: `LoginScreen`, `NavigationBar`, `CatalogScreen`, `BookDetailScreen`, `CartScreen`, `CheckoutScreen`, `OrdersScreen`, `ProfileScreen`.
  - [x] Implement Mocha/WDIO specs: `smoke-auth-catalog.spec.ts`, `checkout-resilience.spec.ts`, `mobile-chaos-proving.spec.ts`.
  - [x] Configure `mobile-automation/appium/wdio.conf.ts` with UiAutomator2, `@wdio/appium-service`, `@wdio/allure-reporter`, and failure screenshot attachments.
  - [x] Add static contract guard `mobile-automation/scripts/check-appium.ts` into `npm run lint --workspace=mobile-automation`.
- [x] **DevOps Engineer**:
  - [x] Add parallel `appium-e2e` (`Appium on Android Emulator`) job in `.github/workflows/mobile-ci.yml` installing UiAutomator2, running WDIO suite, generating Allure HTML reports, and uploading `appium-reports` artifact.
  - [ ] Verify local checks (`typecheck`, `lint`, unit tests), open Sprint M3.1 PR with `run-mobile-e2e` label, complete independent PR review, confirm 100% green CI, and merge to `main`.

---

## 2. Review Sign-offs

| Gate / Reviewer | Target Role | Review Feedback & Comments | Gate Status |
| :--- | :--- | :--- | :--- |
| **SDET Architect** | Mobile QA | `BaseMobileScreen` mirrors `BasePage`; `MOB_M3_01`–`MOB_M3_04` registered cleanly in catalog. | `[APPROVED]` |
| **Dev Architect** | Mobile QA | Strict TypeScript (0 `any`), ESM/CJS `tsx` verified locally, `check-appium.ts` enforces zero literal paths/selectors. | `[APPROVED]` |
| **Product Owner** | DevOps Engineer | Pending green Android CI emulator run (`Maestro` + `Appium`). | `[PENDING CI]` |
