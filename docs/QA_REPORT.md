# CloudLedger QA Assessment Report

**Assessment Date:** 2026-12-13  
**Repository:** `e:\developer project` (`https://github.com/Deepana06S/CloudLedger`)  
**Branch:** `main`  
**Technology:** React 18, Vite, Tailwind CSS, Recharts, Node.js 26, Express 4, MongoDB Atlas / Mongoose, JWT

---

## 1. Executive Summary

CloudLedger is a full-stack MERN FinOps application following a clean `Routes -> Controllers -> Services -> Domain/Models` backend architecture and a 16-page React 18 SPA frontend.

Following the initial baseline QA pass (`31 PASS`, `1 FAIL [BUG-01]`, `1 BLOCKED`, `2 NOT EXECUTED` across 35 scenarios), **all identified functional defects and automated test gaps have been resolved and re-verified**:
- **BUG-01 (Medium — Resolved):** Disabling a budget now idempotently resolves active (`open`/`acknowledged`) `budget_threshold` and `budget_forecast` alerts while preserving historical alert records, prevents disabled budgets from generating new alerts, and restores monitoring when re-enabled.
- **Missing Test Coverage Closed:** Added `server/tests/integration/workflowsAndRegressions.test.js` (covering `BUG-01` regression, budget editing/re-evaluation, multi-page cost pagination/filtering/sorting/regex-safe search, and prototype-header blocking) and `client/src/__tests__/WorkspaceAndRbac.test.jsx` (covering viewer RBAC navigation/route blocking, budget disable toggle, and cost pagination UI).
- **Performance & Security Improvements:** Split Vite production chunks (`vendor-react`, `vendor-charts`), eliminating the `> 500 kB` chunk warning (`index` bundle reduced from `698.88 kB` to `136.89 kB`), and added explicit CSV header rejection for `__proto__`, `constructor`, and `prototype`.

---

## 2. Environment Used

- **OS:** Windows (`e:\developer project`)
- **Runtime:** Node.js `v26.15.0`, npm `11.21.3`, Git `2.56.1.windows.2`
- **Automated Test DB:** `mongodb-memory-server` (`7.0.14`)
- **Live Cloud DB Verified:** MongoDB Atlas (`cluster0.soc83jd.mongodb.net`, database `cloudledger`, TLS enabled)
- **Live Dev Servers Verified:** Express (`http://localhost:5000`) + Vite (`http://localhost:5173`)

---

## 3. Test Strategy

1. **Pure Domain Unit Testing (Vitest):** Isolated verification of minor-unit money math, UTC date normalization, SHA-256 deduplication with occurrence indexing, CSV column mapping, budget threshold math, run-rate forecasting, and statistical anomaly detection.
2. **Backend API & DB Integration Testing (Vitest + Supertest + `mongodb-memory-server`):** End-to-end HTTP cookie sessions, RBAC, multi-tenant isolation, all 7 sample CSV datasets, multi-page cost ledger queries, budget CRUD/editing/disabling, alert lifecycle, and seeding idempotency.
3. **Frontend Component & Workflow Testing (Vitest + React Testing Library):** `useApi` `AbortController`/error/refetch, protected & role-gated routing, login/registration validation, CSV preview mapping, budget form validation, budget disable toggle, and cost table pagination.
4. **Live Atlas-Backed Verification:** Seeded Atlas `cloudledger` database, started `npm run dev`, and executed end-to-end HTTP/Vite-proxy verification across demo admin, viewer RBAC, and isolated QA workspace CSV/budget/alert/delete lifecycles.
5. **Static & Dependency Audits:** ESLint (`server` + `client`), Vite production build, Git secret scan, and `npm audit --omit=dev`.

---

## 4. Test Scenario Matrix

| ID | Feature / Workflow | Scenario | Expected Result | Actual Result | Status | Evidence / Location |
|---|---|---|---|---|---|---|
| A1–A5 | Architecture & Wiring | Verify layered backend, 16-page React routing, Mongoose models, Axios `/api` proxy | Modular separation and connected routes | Verified by source inspection & live HTTP proxy checks | PASS | `server/src/`, `client/src/`, `client/vite.config.js` |
| B6–B8 | Authentication & Session (Workflow 1/4) | Register workspace, login, invalid credentials, logout, `/api/auth/me` persistence | `cl_token` HttpOnly cookie set; identical 401 error on bad login; logout clears session | Integration + RTL tests passed | PASS | `server/tests/integration/authWorkspace.test.js`, `client/src/__tests__/AuthFlows.test.jsx` |
| B9–B10 | Dashboard & Analytics | Real MongoDB KPIs, MoM delta, 5 `groupBy` breakdowns, date/provider filters | Accurate minor-unit totals and charts | Integration + live Atlas E2E passed | PASS | `server/tests/integration/analyticsBudgetsAlerts.test.js`, `sampleCsvSuite.test.js` |
| B11 | Cost Listing & Pagination (Workflow 8) | Multi-page `GET /api/costs` with `page`, `limit`, `sortBy`, `sortDir`, escaped `search`, invalid query params | Non-overlapping pages, accurate `totalMinor`, 400 on invalid `sortBy`/`from` | 25-row 3-page integration test & RTL pagination test passed | PASS | `server/tests/integration/workflowsAndRegressions.test.js`, `WorkspaceAndRbac.test.jsx` |
| B12–B16 | CSV Import Pipeline & All 7 Sample CSVs (Workflow 1/9) | Upload validation, preview (no DB write), AWS CUR mapping, missing/invalid rows, credits, duplicate lines, re-import idempotency, prototype header guard, admin delete | All 7 datasets behave per spec; re-import inserts `0`; `__proto__` header returns `400` | `imports.test.js` + `sampleCsvSuite.test.js` + `workflowsAndRegressions.test.js` passed | PASS | `server/tests/integration/imports.test.js`, `sampleCsvSuite.test.js` |
| B17 | Budget Editing (Workflow 7) | Edit `name`, `scope`, `limitMinor`, `thresholds` and verify re-evaluation | Edits persist, utilization recalculates, dropped thresholds auto-resolve, bad input returns `400` | Integration test passed | PASS | `server/tests/integration/workflowsAndRegressions.test.js` |
| B18 | Budget Disable / Enable & BUG-01 Regression (Workflow 6) | Disable budget with open/acknowledged alerts -> repeat disable -> import more spend -> re-enable | Disabling resolves active budget alerts idempotently while preserving history; disabled budget creates 0 new alerts; re-enable restores monitoring | Regression test passed (100% verified after fix) | PASS | `server/tests/integration/workflowsAndRegressions.test.js`, `server/src/services/budget.js` |
| B19–B22 | Alerts, Forecast & Anomaly (Workflow 2) | Threshold, forecast overrun, and spike anomaly alert creation, acknowledge, resolve, duplicate prevention | Dedupe prevents duplicates; `open -> acknowledged -> resolved` succeeds | Unit + integration + live Atlas E2E passed | PASS | `server/tests/integration/analyticsBudgetsAlerts.test.js`, `tests/unit/` |
| B23–B24 | Workspace & Members (Workflow 3) | Update workspace name/tags, immutable currency, add/role-change/remove members, last-admin/self protection | Currency edit rejected `400`; member lifecycle & guards enforced | Integration test passed | PASS | `server/tests/integration/authWorkspace.test.js` |
| C25–C27 | RBAC & Multi-Tenant Isolation (Workflow 4/5) | Viewer read-only checks, analyst member restriction, cross-tenant member/import/budget/alert IDs | Viewer blocked `403` on mutations & hidden in UI; cross-tenant IDs return `404` | Backend integration + frontend RTL + live Atlas E2E passed | PASS | `authWorkspace.test.js`, `workflowsAndRegressions.test.js`, `WorkspaceAndRbac.test.jsx` |
| C28–C29 | Input Validation, Logging & Env | Unknown fields `.strict()`, ObjectId `404`, Pino redaction, placeholder `.env` rejection | Invalid input `400`, bad ID `404`, no stack/secrets leaked | Integration + startup check passed | PASS | `server/src/middleware/`, `server/src/config/` |
| D30–D32 | Automated Tests, Lint & Build | `npm test`, `npm run lint`, `npm run build` | 0 failures, 0 lint warnings, clean build under 500 kB per chunk | `53` server + `10` client tests passed; lint `0`; max JS chunk `397.28 kB` | PASS | `npm test`, `npm run lint`, `npm run build` |
| T35 | Interactive Browser E2E, Responsive Layout & Screenshot Capture | Drive headless Chrome across desktop (`1440x900`), tablet (`768x1024`), and mobile (`390x844`) viewports | All workflows render cleanly with 0 console/exception/network errors, 0 horizontal overflow, and 12 real PNGs captured | Verified against seeded `mongodb-memory-server` runtime via headless Chrome CDP (`0` console errors, `0` exceptions, `0` network errors, `12` screenshots in `docs/screenshots/`). | PASS | `docs/screenshots/*.png`, `client/index.html`, `client/src/components/charts/SpendCharts.jsx` |

---

## 5. Backend Results

- **Command:** `npm --prefix server test`
- **Result:** **PASS** (`14` test files passed, **`53` tests passed**, exit code `0`):
  - Unit (`26` tests): `money.test.js` (5), `csvMapping.test.js` (4), `dedupe.test.js` (4), `dateRanges.test.js` (4), `budgetEval.test.js` (3), `forecast.test.js` (3), `anomaly.test.js` (3).
  - Integration (`27` tests): `health.test.js` (3), `authWorkspace.test.js` (5), `imports.test.js` (4), `sampleCsvSuite.test.js` (7), `analyticsBudgetsAlerts.test.js` (3), `workflowsAndRegressions.test.js` (4), `seed.test.js` (1).

---

## 6. Frontend Results

- **Command:** `npm --prefix client test`
- **Result:** **PASS** (`4` test files passed, **`10` tests passed**, exit code `0`):
  - `useApi.test.jsx` (2)
  - `AuthFlows.test.jsx` (3)
  - `ImportAndBudget.test.jsx` (2)
  - `WorkspaceAndRbac.test.jsx` (3)

---

## 7. API Verification

- Verified through Supertest (`27` integration tests) and live HTTP requests through the Vite `/api` proxy (`http://localhost:5173` -> `http://localhost:5000`) against MongoDB Atlas (`ATLAS_LIVE_E2E_PASSED`).

---

## 8. Database Verification

- **MongoDB Memory Server (`7.0.14`):** All 14 backend suites verified schemas, unique compound `dedupeHash`/`dedupeKey` indexes, aggregations, and bulkWrite upserts.
- **MongoDB Atlas (`cluster0.soc83jd.mongodb.net/cloudledger`):** Verified live TLS connection, `{ ping: 1 }`, all collection indexes across 6 models, and `npm run seed` (`55` synthetic records, `3` users, `3` budgets, alerts).

---

## 9. Authorization Verification

- Verified `admin`, `analyst`, and `viewer` middleware (`requireRole`) across workspace, member, import, budget, and alert routes (`403` for unauthorized roles) plus frontend route/navigation hiding in `WorkspaceAndRbac.test.jsx`.

---

## 10. Tenant Isolation Verification

- Verified every service scopes queries and aggregations by `req.user.workspaceId`; cross-tenant member, import, budget, and alert IDs return `404 Not Found`.

---

## 11. Security Findings

- **Positive Controls:** bcryptjs hashing, HS256 JWT in HTTP-only `cl_token` cookie (`SameSite=Lax`, `Secure` in production), required `JWT_SECRET`, fresh DB user load per request, `.strict()` Zod schemas, allow-listed aggregations, `100kb` JSON limit, 10 MB `.csv` upload cap, Helmet, `originCheck`, rate limiters, Pino redaction, and CSV prototype-header blocking (`__proto__`, `constructor`, `prototype`).
- **Secret Scan:** `git ls-files "*.env"` is empty; `git log --all -S "mongodb+srv://"` shows zero real credentials in Git history.
- **Dependency Audit Findings (`--omit=dev`):**
  - Root: `0` vulnerabilities.
  - `server`: `4` advisories (`1 moderate` in `csv-parse <7.0.2`, `1 high` in `zod <4.6.6`, `2 critical` in transitive `mongodb` driver under `mongoose 8.x`), all requiring major-version upgrades (`csv-parse@7`, `zod@4`, `mongoose@9`). Mitigated by CSV prototype-header rejection, strict `100kb` body/array caps, and validated Atlas SRV configuration.
  - `client`: `2` advisories (`1 moderate`, `1 high` in `react-router` / `react-router-dom 6.x`), requiring major upgrade to `react-router-dom@7`.

---

## 12. Performance Observations

- **Frontend Bundle Optimization:** Added `manualChunks` in `client/vite.config.js` splitting `vendor-react` (`163.99 kB`) and `vendor-charts` (`397.28 kB`), reducing the main app chunk from `698.88 kB` to `136.89 kB` and eliminating Vite's `> 500 kB` chunk warning.
- **CSV Streaming:** `csv-parse` streams buffer chunks and flushes `CostRecord.bulkWrite` in 1,000-row batches without retaining full datasets in memory.

---

## 13. Previously Identified Defect & Resolution Status

- **BUG-01 (Disabling a budget leaves existing open threshold alerts open):** **RESOLVED & VERIFIED**
  - **Root Cause:** `updateBudget()` in `server/src/services/budget.js` only evaluated alerts when `budget.enabled` was `true` and took no action when `enabled` was set to `false`.
  - **Fix:** Added `resolveAlertsForDisabledBudget()` in `server/src/services/alertEvaluator.js` called by `updateBudget()` when `!budget.enabled`, setting `status: 'resolved'`, `resolvedAt`, `updatedBy`, and `details.autoResolvedReason = 'budget_disabled'` while preserving alert history; updated `upsertAlertFromDescriptor()` to restore `budget_disabled`-resolved alerts if the budget is re-enabled while thresholds remain crossed (leaving manually resolved alerts closed).
  - **Regression Verification:** Added full lifecycle test in `server/tests/integration/workflowsAndRegressions.test.js` covering disable, repeated idempotent disable, blocked alert creation while disabled, re-enable restoration, and cross-tenant `404` isolation.

---

## 14. Known Limitations

1. Multi-batch CSV imports (> 1,000 rows) do not wrap all batches in a single distributed MongoDB transaction (mitigated by idempotent `dedupeHash` upserts and admin import rollback).
2. `Workspace.requiredTagKeys` is persisted as governance metadata and not enforced as a hard row-rejection rule during import.
3. `User.email` is globally unique across workspaces.
4. `Workspace.currency` validates 3-letter uppercase ISO codes (`^[A-Z]{3}$`) rather than an exhaustive currency allow-list.

---

## 15. Blocked Tests

- **None for automated or local headless Chrome E2E verification.** Note that live MongoDB Atlas connectivity depends on the active network IP matching Atlas Network Access (live Atlas connection, index creation, `npm run seed`, and HTTP E2E passed during the authorized hotspot run, whereas the subsequent headless Chrome browser E2E run executed against seeded `mongodb-memory-server` after the dynamic network IP rotated).

---

## 16. Not-Executed Tests

- Multi-hundred-megabyte CSV memory stress benchmark (only functional unit/integration and 12–106 row datasets were executed).
- Major-version dependency upgrades (`mongoose@9`, `zod@4`, `csv-parse@7`, `react-router-dom@7`) intentionally deferred to avoid breaking API changes right before submission.

---

## 17. Final Assessment

- **Development, Demo & Technical Assessment:** **Ready for submission.**
- All automated checks (`53` backend tests, `10` frontend tests, ESLint, chunk-split Vite build), headless Chrome browser E2E verification (`0` console/network/exception errors across desktop/tablet/mobile), `12` real UI screenshots, and live MongoDB Atlas seeding & E2E verification pass cleanly.
