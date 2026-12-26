# Task Backlog: Fix Playwright CI Allure Report Generation

## Current Focus: Replace Dockerized `simple-elf/allure-report-action` with local `allure-commandline` script

**Goal**: Eliminate `ERROR 429: Too Many Requests` from `repo.maven.apache.org` during `simple-elf/allure-report-action` Docker image builds by generating Allure reports, syncing `gh-pages` history, and pruning old runs with `scripts/generate-allure-report.js` using the repository's installed `allure-commandline`.

> **Previous Sprint (M3.1)**: Completed and merged in PR #114 (`54a307c6`) with green Android emulator CI (`Maestro` + `Appium`).

---

## 1. Task Checklist & Personas

- [x] **DevOps Engineer**:
  - [x] Sync local `main` with `origin/main` and branch `bugfix/fix-allure-report-ci`.
  - [x] Add `scripts/generate-allure-report.js` using installed `allure-commandline` to restore `last-history`, generate Allure HTML, stage `gh-pages`, write redirect `index.html`, and prune runs > 7.
  - [x] Replace `simple-elf/allure-report-action` and duplicated inline pruning bash blocks in `playwright-ci.yml`, `playwright-docker.yml`, and `playwright-on-demand.yml`.
- [x] **SDET / Verification**:
  - [x] Smoke-test `scripts/generate-allure-report.js` locally with real `allure generate`, history restoration, redirect `index.html`, and run pruning.
  - [x] Run monorepo `npm run typecheck` and `npm run lint`.
- [ ] **DevOps / Release**:
  - [ ] Push `bugfix/fix-allure-report-ci`, open PR, monitor CI checks until 100% green, merge to `main`, and verify `Playwright Automation CI` workflow dispatch if applicable.

---

## 2. Review Sign-offs

| Gate / Reviewer | Target Role | Review Feedback & Comments | Gate Status |
| :--- | :--- | :--- | :--- |
| **DevOps Engineer** | Self | Consolidated Allure generation & `gh-pages` history sync into `scripts/generate-allure-report.js` across all 3 Playwright workflows. | `[IN REVIEW]` |

## Sprint Review Comments & Refinement Loop

- PR #117 independent review caught an incomplete workspace lockfile during transfer. Restore the intact tested file, parse both lockfiles and compare uploaded Git blob hashes with local files before updating the branch.
- PR #118 independent review identified missing coverage records. Added API_TRACE_01 and API_TRACE_02 to the backend catalog for both passing Jest tests.
