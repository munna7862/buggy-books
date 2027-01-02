# BuggyBooks

[![CI](https://github.com/munna7862/buggy-books/actions/workflows/ci.yml/badge.svg)](https://github.com/munna7862/buggy-books/actions/workflows/ci.yml)
[![Publish Container Images to GHCR](https://github.com/munna7862/buggy-books/actions/workflows/publish-images.yml/badge.svg)](https://github.com/munna7862/buggy-books/actions/workflows/publish-images.yml)
[![Codacy Security Scan](https://github.com/munna7862/buggy-books/actions/workflows/codacy.yml/badge.svg)](https://github.com/munna7862/buggy-books/actions/workflows/codacy.yml)

BuggyBooks is a small online bookshop built on purpose for practising test automation. It has a web frontend and a REST + WebSocket API, and it ships with intentional defects and chaos switches (random checkout failures, slow endpoints, dropped sockets, expiring tokens, obfuscated locators, Shadow DOM) that a test suite has to handle.

The main test suites that target it live in [automation-frameworks](https://github.com/munna7862/automation-frameworks).

## Live links

| What | URL |
| --- | --- |
| Frontend | https://buggy-books-fe.onrender.com |
| API | https://buggy-books.onrender.com/api (for example `/api/books`, `/api/health`) |
| Playwright report (GitHub Pages) | https://munna7862.github.io/buggy-books/AutomationReports/CI/ |
| Container images | `ghcr.io/munna7862/buggy-books-backend`, `ghcr.io/munna7862/buggy-books-frontend` |

Both Render services are on the free tier and sleep after about 15 minutes idle. The first request after that can take 30-60 seconds, and the data resets when the service restarts.

## Status

Version `1.0.0`. Phases 1-10 of the roadmap are delivered, plus the backend dual-auth (Bearer token) part of Phase 11. The first mobile app attempt (Phases 11-12) was reviewed and removed. Its replacement, an Android app, is done through Sprint M3.1: sign-in, catalog, wishlist, cart, checkout, orders and profile, opt-in mobile chaos, and Maestro and Appium suites. iOS is deferred. The plan is in [planning/Master/mobile_app_master_plan.md](planning/Master/mobile_app_master_plan.md).

The roadmap is in [planning/Master/master_plan.md](planning/Master/master_plan.md) and [planning/Master/mobile_app_master_plan.md](planning/Master/mobile_app_master_plan.md).

## Tech stack

| Part | Stack |
| --- | --- |
| Backend (`backend/`) | Node.js, TypeScript, Express 4, Socket.IO, JWT access and refresh tokens in httpOnly cookies (plus `Authorization: Bearer` tokens for non-browser clients), bcrypt, Zod, Helmet, CORS, `express-rate-limit`, `csrf-csrf`, Jest + Supertest |
| Frontend (`frontend/`) | React 19, TypeScript, Vite 8, React Router 7, `socket.io-client`, Vitest + Testing Library |
| Shared (`shared/`) | `@buggybooks/types`, shared TypeScript types such as the chaos config |
| Tests in this repo | Playwright (`playwright-e2e/`), k6 (`performance/`) and Lighthouse CI |
| Delivery | GitHub Actions, Docker Compose, GHCR, Render |

## Run it locally

Requirements: Node.js 20 or later and npm. Docker is optional.

```bash
git clone https://github.com/munna7862/buggy-books.git
cd buggy-books
npm install                 # all workspaces
cp .env.example .env        # set JWT_SECRET
npm run dev                 # backend on http://localhost:4000, frontend on http://localhost:5173
```

Or build and run both in Docker with `docker compose up --build` (backend on 4000, frontend on 5173). Prebuilt images are on GHCR (see Live links).

The Android app is a development build (Expo Go is not supported) and needs Node 22. With the Android SDK installed, `npm run android --workspace=mobile` builds it and installs it on an emulator, then `npm run dev:mobile` starts Metro.

#### Testing the Android app locally

One-time setup:

1. Install [Android Studio](https://developer.android.com/studio) and create an API 34 x86_64 emulator in Device Manager.
2. Add the SDK's `platform-tools` folder to `PATH`, and set `ANDROID_HOME` to the SDK folder.
3. Install the [Maestro CLI](https://docs.maestro.dev/getting-started/installing-maestro). It needs Java 17 or newer.

Start the emulator, then install a release build. Run this again whenever the app code changes:

```bash
npm run android:release --workspace=mobile
```

Run the flows:

```bash
npm run e2e:local -- smoke_login
```

The flows need a release build because they clear the app's data, and a debug dev build would then stop at its Metro picker. Use `npm run android` with `npm run dev:mobile` for hot reload while working on a screen by hand.

Seeded accounts:

| Username | Password |
| --- | --- |
| `admin` | `password123` |
| `testuser` | `buggybooks` |

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Backend and frontend with hot reload |
| `npm run build` | Production builds of backend and frontend |
| `npm run typecheck` | Type checks for backend, frontend, Playwright, mobile and mobile automation |
| `npm run lint` | ESLint across all workspaces |
| `npm run test:unit` | Backend Jest and frontend Vitest |
| `npm run test:e2e` | Playwright suite (`npm run test:api` for API only) |
| `npm run test:mobile` | Mobile app Jest tests |
| `npm run e2e:local` | Maestro flows on a local emulator, starting the backend if needed. Add `-- <flow name>` for one flow |
| `npm run test:maestro` | Maestro flows against a running emulator and backend (`adb reverse tcp:4000 tcp:4000` first) |
| `npm run test:perf:smoke` | k6 smoke; also `test:perf`, `:stress`, `:journey`, `:auth`, `:checkout`, `:soak`, `:breakpoint` |
| `npm run test:lhci` | Lighthouse CI audit |

## API

All routes are under `/api`. Session auth uses an httpOnly `token` cookie; non-browser clients can send `Authorization: Bearer <token>`. State-changing browser requests need the `x-csrf-token` header from `GET /api/csrf-token` (auth and `/api/test/*` routes are exempt).

| Area | Routes |
| --- | --- |
| Auth | `POST /login`, `POST /register`, `POST /logout`, `POST /auth/refresh` |
| Books | `GET /books` (search and paging), `GET /books/:id`, `GET /inventory/report` (slow on purpose when chaos is on) |
| Cart | `GET /cart`, `POST /cart`, `DELETE /cart/:bookId`, `DELETE /cart` |
| Wishlist | `GET /wishlist`, `POST /wishlist`, `PUT /wishlist/reorder`, `POST /wishlist/:bookId/move-to-cart`, `DELETE /wishlist/:bookId`, `DELETE /wishlist` |
| Checkout and orders | `POST /checkout/process`, `GET /orders` |
| Profile | `GET /profile`, `POST /profile/upload` (avatar) |
| Ops | `GET /health`, `GET /metrics`, `GET /csrf-token` |
| Test control | `GET /test/config`, `POST /test/config`, `POST /test/reset`, `POST /test/books/:id/stock`, `DELETE /test/session/:id` |

A WebSocket server (Socket.IO) runs on the same port as the API.

## Chaos switches

`POST /api/test/config` changes these at runtime. `POST /api/test/reset` restores the defaults and clears carts, orders, and wishlists. The settings are global to the server, so reset them after each test.

| Setting | Default | Effect |
| --- | --- | --- |
| `checkoutFailureRate` | `0` | Probability (0-1) that checkout returns 500 |
| `inventoryDelayMs` | `0` | Delay added to `/api/inventory/report` |
| `jwtExpirySeconds` | `900` | Access-token lifetime |
| `websocketDropRate` | `0` | Probability of dropping a WebSocket connection |
| `uploadFailureRate` | `0` | Probability that an avatar upload fails |
| `injectA11yViolations` | `false` | Adds accessibility violations to the UI |
| `visualChaos` | `false` | Shifts styles to break visual baselines |
| `inventoryLockingRate` | `0` | Probability of an optimistic-locking conflict on stock |
| `usePaymentIframe` | `false` | Renders Checkout Step 2 card entry in `#payment-card-iframe` and adds a `#payment-3ds-iframe` 3DS OTP challenge (`123456`) |
| `useVirtualizedCatalog` | `false` | Replaces Catalog pagination with a DOM-windowed virtualized infinite-scroll viewport (`#virtual-catalog-viewport`; also activatable per-view via `?mode=virtual`) |

Always-on hurdles: obfuscated form field names (for example `txt_usr_77`), a delayed add-to-cart, Shadow DOM components, downloadable CSV/PDF order receipts (`GET /api/orders/:id/receipt?format=csv|pdf`), multi-tab and popup printable receipt views (`/orders/:id/receipt`, `?view=popup`), Profile Order History (`#profile-orders-section`), copy-to-clipboard order ID buttons, and a rate limiter (600 requests per IP per minute; tests can send `x-bypass-rate-limit: true`). Full details: [intentional_bugs.md](intentional_bugs.md).

## Tests and CI

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `ci.yml` | push, pull request | Backend Jest and frontend Vitest with coverage, Playwright typing and POM lint, builds, Lighthouse CI, k6 benchmarks (smoke on PRs, full on `main`), Playwright smoke against the built app |
| `playwright-ci.yml` | after CI, schedule, manual | Full Playwright run; publishes the report to GitHub Pages |
| `playwright-docker.yml`, `playwright-on-demand.yml` | manual | Playwright in Docker, or against a chosen environment and tag |
| `perf-endurance.yml` | schedule, manual | k6 soak and breakpoint tests |
| `perf-baseline-recalibrate.yml` | manual | Recalculates k6 baselines |
| `quarantine-audit.yml` | schedule, manual | Repeats quarantined tests to check stability |
| `publish-images.yml` | push to `main`, manual | Builds and pushes the backend and frontend images to GHCR |
| `codacy.yml` | push, pull request, schedule | Codacy security scan |
| `mobile-ci.yml` | pull request, push to `main`, nightly, manual | Mobile lint, typecheck, Jest and APK build; Maestro and Appium on an Android emulator on `main`, nightly, or a PR labelled `run-mobile-e2e` |

The Playwright test cases are listed in [specs/test_cases_catalog.md](specs/test_cases_catalog.md).

## Project structure

```
backend/            Express API: controllers, services, repositories, middleware, chaos store, Jest tests
frontend/           React app: catalog, book detail, cart, checkout, profile, login, register, chaos dashboard
mobile/             Android app (Expo SDK 58): sign-in, catalog, wishlist, cart, checkout, orders, profile, chaos settings
mobile-automation/  Maestro flows and Appium + WebdriverIO specs; ids and credentials come from shared/contracts
playwright-e2e/     Playwright UI and API tests
performance/        k6 scenarios, baselines and reporting scripts
shared/             shared TypeScript types; contracts/ holds API routes, mobile test IDs and seeded fixtures
specs/              test case catalogue
planning/           master plans, phases, sprints
docker-compose.yml  backend and frontend containers
```

### Optional request metrics

Start the backend with `BB_METRICS=1` to scrape
`http://127.0.0.1:9464/api/metrics/prometheus`. The listener is off by default.
For isolated container networks only, set `BB_METRICS_HOST=0.0.0.0` and keep
9464 unpublished. The scrape listener has no authentication. It runs separately
from API sessions, chaos, rate limits and logging. Existing JSON metrics are unchanged.

Use `rate(http_request_duration_seconds_count[1m])` for completed requests/s,
filter `status=~"5.."` for server errors, and calculate p95 with
`histogram_quantile(0.95, sum by (le, route, method) (rate(http_request_duration_seconds_bucket[1m])))`.
Labels use registered templates, including query variants under the same route.
Pre-routing failures and unknown URLs share `unmatched`. Aborted responses are excluded.

### Disposable catalog traces

Tracing is off unless `BB_TRACING=loopback` (local Jaeger at 127.0.0.1:4318)
or `BB_TRACING=compose` (isolated test network with Jaeger at jaeger:4318).
Use only on an isolated synthetic backend. Keep the collector unpublished.
For native tests start Jaeger with loopback-only listeners, then run the built
backend with `BB_TRACING=loopback npm start --prefix backend`.

Only GET requests handled by the catalog list route with a sampled W3C version
00 traceparent produce spans. The caller supplies the trace and parent IDs.
Use fresh random IDs, never application identifiers. The OpenTelemetry SDK
records handler time, method, route template and completed response status.
No automatic instrumentation, baggage, tracestate or request payload is exported.
The fixed OTLP transport uses a bounded queue and timeout. A missing collector
can drop spans without blocking the API. In-flight spans can be lost on exit.
