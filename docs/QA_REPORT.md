# CloudLedger Senior QA Assessment

**Assessment Date:** 2026-12-13
**Repository:** `e:\developer project`
**Assessment Scope:** Read-only source inspection and isolated test execution
**Technology:** React 18, Vite, Node.js, Express, MongoDB, Mongoose, JWT

## 1. Executive QA Summary

CloudLedger is a structurally consistent MERN application with clear separation among routes, controllers, services, domain logic, and Mongoose models. It has strong workspace scoping, strict Zod validation, HTTP-only JWT cookies, role middleware, integer minor-unit finance handling, tenant-aware dedupe indexes, and substantial automated coverage.

The repository passed all current Vitest suites, linting, production build, and root dependency audit. One confirmed functional defect remains:

- **BUG-01 — Medium:** Disabling a budget leaves its existing open threshold alert open.

The application is suitable as an MVP or demo. It is not fully production-hardened until stale-alert behavior, transaction/partial-import handling, required-tag enforcement, and live browser/end-to-end coverage are addressed.

## 2. Test Execution Summary

| Status | Count |
|---|---:|
| PASS | 31 |
| FAIL | 1 |
| BLOCKED | 1 |
| NOT EXECUTED | 2 |
| **Total** | **35** |

### Actual Executions

- Backend: `npm --prefix server test`
  - 13 test files passed
  - 49 tests passed
- Frontend: `npm --prefix client test`
  - 3 test files passed
  - 7 tests passed
- Lint: `npm run lint`
  - Server and client lint passed
- Production build: `npm run build`
  - Vite build passed
  - Warning: main JavaScript chunk was 698.88 kB, exceeding Vite's 500 kB advisory threshold
- Dependency audit: `npm audit --omit=dev --json`
  - 0 vulnerabilities
- Confirmed defect reproduction:
  - Used isolated `mongodb-memory-server`
  - Budget disable left 1 open alert open
- Repository state:
  - Git status and diff remained unchanged

## 3. Detailed Test Case Report

| ID | Scenario | Preconditions | Execution Steps | Expected Result | Actual Result / Source Evidence | Status | Severity | Relevant Paths |
|---|---|---|---|---|---|---|---|---|
| A1 | Overall architecture | Repository available | Inspect package structure and data flow | MERN split frontend/backend with layered services | Verified `client/`, `server/`, routes/controllers/services/domain/models | PASS | — | `README.md`, `server/src/app.js`, `server/src/` |
| A2 | Frontend structure/routing | Frontend source available | Inspect entry, routing, pages, layouts | React/Vite SPA with protected and role routes | Verified React 18, BrowserRouter, 16 pages, ProtectedRoute | PASS | — | `client/src/main.jsx`, `client/src/App.jsx`, `client/src/pages/` |
| A3 | Backend structure/API organization | Backend source available | Inspect app, routes, controllers, services | REST routes map to layered services | Verified route/controller/service separation | PASS | — | `server/src/app.js`, `server/src/routes/`, `server/src/controllers/`, `server/src/services/` |
| A4 | Database models/relationships | Mongoose models available | Inspect schemas and references | Workspace-owned tenant entities with ObjectId relationships | Verified Workspace, User, ImportJob, CostRecord, Budget, and Alert | PASS | — | `server/src/models/*.js` |
| A5 | Frontend-to-backend communication | Development environment conceptual | Trace Axios and route calls | `/api` requests with cookies reach Express | Verified Axios, Vite proxy, `/api` route mounting | PASS | — | `client/src/api/http.js`, `client/vite.config.js`, `server/src/app.js` |
| B6 | Registration | Clean test database | Register a new workspace/user | 201, first user becomes admin, workspace created | Registration integration test passed | PASS | — | `server/src/services/auth.js`, `server/tests/integration/authWorkspace.test.js` |
| B7 | Login/logout | Registered test user | Login, inspect cookie, logout, call `/me` | Session cookie set; logout clears session | Integration test confirmed HttpOnly cookie and unauthorized `/me` after logout | PASS | — | `server/src/controllers/auth.js`, `server/src/middleware/auth.js` |
| B8 | Authentication session persistence | Login completed | Call `/me` through the same agent | User and workspace returned | Integration test passed | PASS | — | `server/src/middleware/auth.js`, `server/src/routes/auth.js` |
| B9 | Dashboard data loading | Cost/import test data | Call dashboard and inspect KPIs | KPIs, trends, breakdowns, imports, and alerts returned | Integration test confirmed real totals and month-over-month values | PASS | — | `server/src/services/dashboard.js`, `client/src/pages/DashboardPage.jsx` |
| B10 | Analytics filters/grouping | Seeded cost records | Exercise provider and groupBy filters | Allow-listed filters/grouping aggregate correctly | Provider and team breakdown integration tests passed | PASS | — | `server/src/services/costAnalytics.js`, `client/src/pages/AnalyticsPage.jsx` |
| B11 | Cost record listing/pagination | A dataset with enough records | Call the cost endpoint with page/limit/sorting | Paginated items and correct totals are returned | Static implementation exists. No test with multiple result pages was found. | NOT EXECUTED | Low | `server/src/services/costAnalytics.js`, `client/src/pages/CostRecordsPage.jsx` |
| B12 | CSV upload validation | CSV upload endpoint | Test empty, invalid, and size-restricted uploads | Invalid files reject with structured errors | Multer, MIME/extension checks, and 10 MB limit verified | PASS | — | `server/src/middleware/upload.js`, `server/tests/integration/imports.test.js` |
| B13 | CSV preview and column mapping | Valid CSV with AWS headers | Preview and inspect headers/sample/suggestions | No DB write; delimiter and mappings suggested | Integration and frontend tests passed | PASS | — | `server/src/services/import.js`, `server/src/domain/csvMapping.js` |
| B14 | CSV commit/import history | Previewed valid CSV | Commit, then list import history/detail | ImportJob created; history/detail expose counts | Integration tests passed | PASS | — | `server/src/services/import.js`, `server/src/routes/imports.js` |
| B15 | Duplicate CSV handling | Exact CSV imported twice | Re-import the first CSV | Second import inserts zero and counts duplicates | Tests passed for generic and legitimately repeated-row datasets | PASS | — | `server/src/domain/dedupe.js`, `server/src/services/import.js` |
| B16 | Invalid CSV row handling | CSV containing missing/invalid values | Commit the CSV | Invalid rows are rejected; up to 100 samples retained | Missing-value and invalid-date suites passed | PASS | — | `server/src/services/import.js`, `server/tests/integration/sampleCsvSuite.test.js` |
| B17 | Budget creation/editing | Existing test budget | Patch name, scope, limit, thresholds, or enabled state | Valid edits persist and re-evaluate | Backend update implementation exists, but no direct edit integration test was found | NOT EXECUTED | Low | `server/src/services/budget.js`, `client/src/components/budgets/BudgetForm.jsx` |
| B18 | Budget threshold evaluation | Active budget and spend above threshold | Import spend, then disable the budget | Threshold alerts are generated; disabling should resolve stale alerts | 50/80 threshold test passed. Isolated reproduction confirmed that disabling a budget leaves open alerts open | **FAIL** | Medium | `server/src/services/alertEvaluator.js`, `server/src/services/budget.js` |
| B19 | Alert generation | Budget/anomaly trigger conditions | Import matching cost data and evaluate | Threshold, forecast, or anomaly alert is created once | Integration tests passed and dedupe remained stable | PASS | — | `server/src/services/alertEvaluator.js`, `server/src/models/Alert.js` |
| B20 | Alert acknowledgement/resolution | Existing open alert | Acknowledge, resolve, repeat evaluation | State transitions succeed; resolved alert remains resolved | Integration test passed | PASS | — | `server/src/services/alert.js`, `client/src/pages/AlertsPage.jsx` |
| B21 | Forecast calculation | Daily month data | Run unit tests and dashboard/forecast evaluation | Linear run-rate estimate, confidence, and disclaimer returned | 3 forecast unit tests passed | PASS | — | `server/src/domain/forecast.js`, `server/tests/unit/forecast.test.js` |
| B22 | Anomaly detection | Seven-day baseline plus spike | Import/evaluate anomalous day | Explainable spike alert is generated once | Unit and integration anomaly tests passed | PASS | — | `server/src/domain/anomaly.js`, `server/src/services/alertEvaluator.js` |
| B23 | Workspace settings | Registered workspace | Read/update name and requiredTagKeys | Name/tags update; currency remains immutable | Integration test passed for name/tags and rejected currency update | PASS | — | `server/src/services/workspace.js`, `client/src/pages/WorkspaceSettingsPage.jsx` |
| B24 | Team member management | Admin workspace | Add member, change role, remove member | Role management respects last-admin/self rules | Integration test passed for role and cross-workspace isolation | PASS | — | `server/src/services/workspace.js`, `client/src/pages/MembersPage.jsx` |
| C25 | JWT/cookie security | Login/register completed | Inspect token, cookie, and protected calls | HS256 token; HttpOnly, SameSite=Lax, secure production cookie | Source and integration tests confirmed | PASS | — | `server/src/controllers/auth.js`, `server/src/middleware/auth.js`, `server/src/config/env.js` |
| C26 | RBAC | Admin, analyst, and viewer sessions | Attempt mutations and member management | Admin/analyst operations allowed as designed; viewer denied | Integration test passed for analyst/viewer restrictions | PASS | — | `server/src/middleware/requireRole.js`, `server/src/routes/*.js` |
| C27 | Cross-workspace data isolation | Two workspaces/users | Request foreign member/import/alert | 404 and no cross-tenant data | Integration tests passed for member/import/alert isolation | PASS | — | Workspace-scoped service queries |
| C28 | Input validation/error handling | Malformed bodies, unknown fields, bad IDs | Send invalid payloads and routes | Zod/structured errors and no stack leakage | Strict schemas and central error handler passed health/validation tests | PASS | — | `server/src/validators/`, `server/src/middleware/errorHandler.js` |
| C29 | Sensitive environment handling | Repository and source | Inspect `.env`, `.gitignore`, logging, and examples | Secrets excluded/redacted; placeholders rejected | `.gitignore` excludes `.env`; Pino redacts secrets; env schema requires JWT secret | PASS | — | `.gitignore`, `server/.env.example`, `server/src/config/env.js`, `server/src/config/logger.js` |
| D30 | Backend unit/integration tests | Test dependencies installed | Run `npm --prefix server test` | All backend tests pass | 13 files and 49 tests passed | PASS | — | `server/tests/` |
| D31 | Frontend component tests | Client dependencies installed | Run `npm --prefix client test` | Frontend tests pass | 3 files and 7 tests passed | PASS | — | `client/src/__tests__/` |
| D32 | Lint and production build | Source/dependencies available | Run lint and build | No lint errors; build succeeds | Both lint commands passed; Vite build passed | PASS | — | `.github/workflows/ci.yml`, `client/vite.config.js` |
| D33 | Dependency/configuration review | Package locks and npm registry access | Run root audit and inspect configs | No known vulnerabilities | Root production audit reported 0 vulnerabilities; CI uses Node 20 | PASS | — | package manifests, locks, `.github/workflows/ci.yml` |
| D34 | Missing tests/architectural weakness review | Repository test suite reviewed | Compare test coverage to feature surface | Gaps and risks are documented | Missing live UI, pagination/edit, transaction, and tag-policy tests identified | PASS | — | test directories, routes/pages |
| T35 | Live browser/UI behavior | Running server and browser tooling | Open desktop/mobile UI and perform workflows | UI renders and workflows operate | BLOCKED: no browser automation/UI tool was available in this session | BLOCKED | — | `client/src/pages/`, `client/vite.config.js` |

## 4. Confirmed Bug Reports

### BUG-01: Disabling a Budget Leaves Open Alerts Active

- **Severity:** Medium
- **Status:** Confirmed by isolated execution

**Reproduction Steps**

1. Start a clean test database.
2. Register an admin.
3. Create a team budget with a $100 limit.
4. Import $60 for the matching team.
5. Verify a threshold alert exists with status `open`.
6. PATCH `/api/budgets/:id` with `{ "enabled": false }`.

**Expected Result**

Open threshold/forecast alerts associated with the disabled budget should be resolved or otherwise retained only as acknowledged audit history.

**Actual Result**

After disable, the budget threshold alert remained `open`.

**Execution Evidence**

```text
beforeDisableOpenAlerts: 1
afterDisableOpenAlerts: 1
alertStates: [{ status: "open", type: "budget_threshold" }]
```

**Relevant Files**

- `server/src/services/budget.js`
- `server/src/services/alertEvaluator.js`
- `client/src/pages/BudgetsPage.jsx`

## 5. Requirements-to-Test Coverage Matrix

| Requirement | Covered By | Coverage |
|---|---|---|
| Frontend routing/pages | A2, B6-B24, T35 | Strong static/component coverage |
| Backend API organization | A3, A5, C28 | Strong |
| MongoDB/Mongoose design | A4, C27 | Strong |
| Authentication | B6-B8, C25 | Strong |
| RBAC | C26 | Strong |
| Workspace isolation | C27 | Strong |
| Dashboard/analytics | B9-B10 | Strong |
| Cost ledger | B11 | Partial |
| CSV workflow | B12-B16 | Strong |
| Budgets | B17-B18 | Partial |
| Alerts | B19-B20 | Strong |
| Forecast/anomaly | B21-B22 | Strong |
| Workspace/member administration | B23-B24 | Strong |
| Unit/integration testing | D30-D31 | Strong |
| Lint/build/dependencies | D32-D33 | Strong |
| Live browser E2E | T35 | Blocked |

## 6. Security Observations

### Positive Controls

- HS256 JWT stored in an HttpOnly cookie.
- 1-day JWT expiry.
- bcrypt password hashing.
- Fresh user/workspace lookup on every authenticated request.
- Server-side workspace scoping for queries and aggregations.
- Zod strict schemas.
- Express Helmet and Pino redaction.
- Role middleware on sensitive routes.
- Upload size and file-type restrictions.
- Tenant-aware unique dedupe and alert indexes.

### Observed Risks

1. Prior import batch writes may remain inserted if a later database operation fails; no explicit MongoDB transaction is visible.
2. `requiredTagKeys` is stored/editable, but import code does not visibly enforce it.
3. The validator accepts any correctly formatted 3-letter currency code rather than a known ISO 4217 set.
4. No refresh token or server-side token revocation mechanism is present.
5. CSRF protection relies on cookie attributes and Origin/CORS controls rather than a server-side CSRF token.
6. Email uniqueness is global, preventing the same email across separate workspaces.
7. Budget disable leaves stale open alerts, confirmed as BUG-01.
8. Demo credentials are intentionally present in seed scripts for synthetic demonstration only.

## 7. Screenshots and Logs

No screenshots were captured because browser automation/UI tools were unavailable.

Available execution evidence:

- 49 backend tests passed.
- 7 frontend tests passed.
- Server and client lint passed.
- Vite production build passed.
- Root npm audit reported 0 vulnerabilities.
- Stale-alert reproduction returned 1 open alert before disable and 1 after disable.
- Git status and diff remained unchanged.

## 8. Recommendations and Improvement Priorities

### P0

- Resolve stale alerts when budgets are disabled.
- Add transaction or compensation logic for large imports.
- Enforce required tag keys if they are intended to be policy controls.
- Add live deployment and browser end-to-end coverage.
- Verify production cookie, CORS, proxy, and Origin behavior.

### P1

- Add cost ledger pagination tests.
- Add direct budget edit/update tests.
- Add workspace/member frontend tests.
- Add server restart/partial-import failure tests.
- Add anomaly resolution behavior.
- Split the large frontend bundle with route-level code splitting.

### P2

- Clarify or revise global email uniqueness.
- Validate currencies against supported ISO 4217 values.
- Add refresh-token/session revocation if required.
- Add frontend audit coverage for role restrictions and forms.
- Run separate dependency audits for server and client packages.

## 9. Final Project Readiness

- **Development/demo:** Ready
- **Internal controlled deployment:** Ready with conditions
- **Public production deployment:** Not recommended until P0 items are addressed

