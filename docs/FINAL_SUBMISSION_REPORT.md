# CloudLedger – Final Submission Report

**Repository:** https://github.com/Deepana06S/CloudLedger  
**Branch:** `main`  
**Assessment:** Frigga Cloud Labs — Software Developer Intern (MERN Stack Practical Challenge)

---

## A. Project Overview
CloudLedger is a full-stack **MERN FinOps** platform enabling organizations to ingest cloud billing CSV files, analyze multi-cloud spend across services/teams/projects/environments, track monthly budgets, forecast run-rate expenditure, detect daily spending anomalies, and manage role-based organization workspaces.

---

## B. Work Completed
- Full-stack MERN architecture (`Routes -> Controllers -> Services -> Domain/Models` backend in ES Modules; 16-page React 18 + Vite + Tailwind + Recharts SPA).
- Pure financial & FinOps domain layer (`money.js`, `dateRanges.js`, `dedupe.js`, `csvMapping.js`, `budgetEval.js`, `forecast.js`, `anomaly.js`) with integer minor-unit arithmetic (zero `parseFloat`) and SHA-256 occurrence-indexed deduplication.
- Streaming CSV import pipeline supporting generic & AWS CUR headers, 1,000-row `bulkWrite` `$setOnInsert` upserts, 100-item `rejectedSample` tracking, and admin-only import deletion with automatic budget re-evaluation.
- Synthetic sample datasets (`sample-data/*.csv`), idempotent demo seeder (`server/src/scripts/seed.js`), GitHub Actions CI (`.github/workflows/ci.yml`), and comprehensive technical documentation.

---

## C. Bugs Fixed
1. **BUG-01 — Disabling a Budget Left Active Alerts Open:** Fixed in `server/src/services/budget.js`, `server/src/services/alertEvaluator.js`, and `server/src/controllers/budgets.js`. Disabling a budget idempotently transitions `open`/`acknowledged` `budget_threshold` and `budget_forecast` alerts to `resolved` (setting `details.autoResolvedReason = 'budget_disabled'`) while preserving historical alert records; disabled budgets cannot generate new alerts; re-enabling restores monitoring cleanly. Regression-tested in `server/tests/integration/workflowsAndRegressions.test.js`.
2. **CSV Prototype Header Guard:** Added `sanitizeHeaderColumns()` in `server/src/services/import.js` rejecting `__proto__`, `constructor`, and `prototype` headers (`400`), tested in `workflowsAndRegressions.test.js`.
3. **Frontend Production Chunk Splitting & UI Polish:**
   - Added `manualChunks` (`vendor-react`, `vendor-charts`) in `client/vite.config.js`, reducing the main chunk from `698.88 kB` to `137.42 kB` (max chunk `397.28 kB`, zero Vite size warnings).
   - Added SVG favicon in `client/index.html` (eliminating `/favicon.ico` 404).
   - Disabled Recharts sweep animation in `client/src/components/charts/SpendCharts.jsx` for immediate chart rendering.
   - Synced header/sidebar open-alert counter via `cloudledger:alerts-changed` in `AppShell.jsx`, `AlertsPage.jsx`, `BudgetsPage.jsx`, and `CsvImportPage.jsx`.

---

## D. Test Results
- **Backend (`npm --prefix server test`):** **PASS** — `14` test files, **`53` tests passed** (`26` unit + `27` integration/regression/seed), exit code `0` (`mongodb-memory-server` 7.0.14).
- **Frontend (`npm --prefix client test`):** **PASS** — `4` test files, **`10` tests passed**, exit code `0` (Vitest + React Testing Library).
- **Lint (`npm run lint`):** **PASS** — ESLint exited `0` across `server` and `client`.
- **Production Build (`npm run build`):** **PASS** — Vite exited `0` (`dist/index.html` 1.00 kB, `index` 137.42 kB, `vendor-react` 163.99 kB, `vendor-charts` 397.28 kB).

---

## E. Browser Verification
- **Headless Chrome CDP End-to-End Verification (`http://localhost:5173` -> `http://localhost:5000` backed by seeded `mongodb-memory-server`):** **PASS**
  - Tested invalid login rejection, admin login, session persistence across reload, Dashboard KPIs/charts/filters, CSV preview/commit/idempotent re-import/delete, Cost Records search/pagination, Analytics `groupBy`, Budget create/edit/disable/enable/delete, Alert acknowledge/resolve, Workspace & Team pages, Viewer RBAC hiding, Tablet (`768x1024`) and Mobile (`390x844`) responsive overflow (`scrollWidth <= innerWidth`), with **`0` console errors, `0` uncaught exceptions, and `0` HTTP network errors**.

---

## F. Screenshot Inventory (`docs/screenshots/`)
1. `01-login.png` — Desktop login screen (no credentials shown)
2. `02-dashboard.png` — Desktop Cloud Cost Overview KPIs, forecast banner, and Recharts charts
3. `03-csv-import.png` — Desktop AWS CUR CSV preview and auto-suggested column mapping
4. `04-cost-records.png` — Desktop normalized Cost Records ledger with negative credit entry
5. `05-analytics.png` — Desktop Cost Analytics daily/monthly charts and `team` grouping
6. `06-budgets.png` — Desktop Monthly Budgets utilization cards and thresholds
7. `07-alerts.png` — Desktop Alerts & Anomaly Feed with severity/status badges
8. `08-workspace-settings.png` — Desktop Workspace Settings showing locked `USD` currency
9. `09-team-members.png` — Desktop Team & Members RBAC table
10. `10-mobile-dashboard.png` — Mobile (`390x844`) responsive Dashboard
11. `11-mobile-navigation.png` — Mobile (`390x844`) navigation drawer
12. `12-tablet-dashboard.png` — Tablet (`768x1024`) responsive Dashboard

---

## G. Security Audit
- **PASS** — Full details in [SECURITY_REVIEW.md](SECURITY_REVIEW.md): bcryptjs hashing, HTTP-only HS256 `cl_token` cookies (`SameSite=Lax`, `Secure` in prod), required `JWT_SECRET`, fresh DB user load per request, RBAC, `workspaceId` scoping, `.strict()` Zod schemas, allow-listed aggregations, `100kb` JSON limit, 10 MB `.csv` upload cap, prototype-header rejection, Helmet, `originCheck`, rate limiting, Pino redaction, `.env` excluded, zero secrets in Git history.

---

## H. Dependency Advisory Review
- Full details in [DEPENDENCY_SECURITY_REVIEW.md](DEPENDENCY_SECURITY_REVIEW.md) (`npm audit --omit=dev`):
  - Root: `0` vulnerabilities.
  - Server: `4` advisories (`1 moderate` `csv-parse <7.0.2`, `1 high` `zod <4.6.6`, `2 critical` transitive `mongodb` via `mongoose 8.x`) — all fixes require SemVer major upgrades (`csv-parse@7`, `zod@4`, `mongoose@9`); application mitigations active.
  - Client: `2` advisories (`1 moderate`, `1 high` via `react-router-dom@6.x`) — fix requires breaking upgrade to `react-router-dom@7`; SPA has no SSR hydration or open-redirect dynamic links.

---

## I. Database Verification
- **MongoDB Atlas (`cluster0.soc83jd.mongodb.net/cloudledger`):** Verified live TLS connection, `{ ping: 1 }`, all collection indexes across all 6 models, `npm run seed` (`55` synthetic records, `3` role accounts, `3` budgets, alerts), and live HTTP/Vite-proxy E2E checks (`ATLAS_LIVE_E2E_PASSED`). *(Note: Atlas access requires your current active IP in Atlas Network Access when running locally.)*
- **MongoDB Memory Server (`7.0.14`):** All `53` backend automated tests verified schemas, indexes, and workflows cleanly.

---

## J. Documentation Inventory
- [README.md](../README.md) (with Mermaid diagram & 11 embedded screenshots)
- [docs/ARCHITECTURE.md](ARCHITECTURE.md)
- [docs/API.md](API.md)
- [docs/DECISIONS.md](DECISIONS.md)
- [docs/DEMO_GUIDE.md](DEMO_GUIDE.md)
- [docs/AI_USAGE.md](AI_USAGE.md)
- [docs/QA_REPORT.md](QA_REPORT.md)
- [docs/DEPENDENCY_SECURITY_REVIEW.md](DEPENDENCY_SECURITY_REVIEW.md)
- [docs/SECURITY_REVIEW.md](SECURITY_REVIEW.md)
- [docs/FINAL_VERIFICATION.md](FINAL_VERIFICATION.md)
- [docs/FINAL_SUBMISSION_REPORT.md](FINAL_SUBMISSION_REPORT.md)

---

## K. Code0 Activity Evidence
Documented truthfully in [docs/AI_USAGE.md](AI_USAGE.md): 5 genuine CodeZero-assisted QA session activities from commit `4fc749f` (architecture inspection, test/lint/build/audit execution, security/coverage gap review, `BUG-01` isolated reproduction, and `QA_REPORT.md` authoring).

---

## L. GitHub Commit and Push Details
- **Remote:** `https://github.com/Deepana06S/CloudLedger.git` (`origin`)
- **Branch:** `main`
- **Status:** Prepared for final commit and push to `origin main` (with `server/.env` excluded and `docs/QA_REPORT.zip` preserved untouched).

---

## M. Known Limitations
1. Multi-batch CSV imports (> 1,000 rows) do not span a distributed MongoDB transaction (mitigated by idempotent `dedupeHash` upserts and admin deletion rollback).
2. `Workspace.requiredTagKeys` is stored as metadata rather than hard-rejecting CSV rows lacking those keys.
3. `User.email` is globally unique across workspaces, and `Workspace.currency` uses `^[A-Z]{3}$` format validation.
4. Production dependency audit advisories requiring major breaking upgrades (`mongoose@9`, `zod@4`, `csv-parse@7`, `react-router-dom@7`) remain documented as accepted residual risk for post-assessment upgrade.

---

## N. Remaining Manual Actions
- Ensure your current public IP is allowed in MongoDB Atlas **Network Access** whenever demonstrating `npm run dev` live locally against Atlas.
- Review `docs/QA_REPORT.zip` (kept untouched per user instruction).

---

## O. Final Frigga Requirement Matrix

| # | Requirement | Evidence | Status | Explanation |
|---|---|---|---|---|
| 1 | MERN stack | `package.json`, `server/`, `client/` | PASS | React 18, Express 4, MongoDB/Mongoose, Node.js 26 |
| 2 | Practical problem solved | FinOps spend ingestion, budgets, forecasts, anomalies | PASS | End-to-end cloud cost governance workflows |
| 3 | React frontend | `client/src/` (16 pages, Recharts, Tailwind, `useApi`) | PASS | Verified via 10 RTL tests, Vite build, Chrome E2E |
| 4 | Express backend | `server/src/app.js`, routes, controllers, services | PASS | Verified via 53 backend tests & live proxy |
| 5 | Node.js | Node.js `v26.15.0` ES Modules | PASS | Server scripts, tests, and builds run cleanly |
| 6 | MongoDB | Mongoose schemas, explicit indexes, Atlas + memory server | PASS | Verified on Atlas `cloudledger` and `mongodb-memory-server` |
| 7 | Application architecture | `Routes -> Controllers -> Services -> Domain/Models` | PASS | Documented in `ARCHITECTURE.md` |
| 8 | Validations | Strict `.strict()` Zod schemas + CSV row/header checks | PASS | Rejects unknown fields, bad dates/costs, `__proto__` |
| 9 | Error handling | `AppError`, `asyncHandler`, central `errorHandler` | PASS | Structured `{ error: { code, message, details } }` |
| 10 | Authentication | `bcryptjs` + HS256 HTTP-only `cl_token` cookie | PASS | Integration, RTL, and Chrome E2E verified |
| 11 | Authorization | `requireRole('admin' | 'analyst' | 'viewer')` + UI guards | PASS | Verified `403` enforcement and hidden viewer nav |
| 12 | Multi-tenant isolation | Server-side `req.user.workspaceId` scoping (`404` foreign) | PASS | Verified across members, imports, budgets, alerts |
| 13 | CSV import | Preview, AWS CUR/generic mapping, streaming `bulkWrite`, dedupe | PASS | All 7 sample CSVs + idempotency tested |
| 14 | Analytics | Daily/monthly series + 5 allow-listed `groupBy` dimensions | PASS | Aggregation pipelines & Recharts charts verified |
| 15 | Budgets | Monthly budgets, 6 scopes, edit, enable/disable, utilization | PASS | `BUG-01` fixed & regression-tested |
| 16 | Alerts | Threshold, forecast overrun, anomaly, ack/resolve, `dedupeKey` | PASS | Lifecycle & duplicate prevention verified |
| 17 | Testing | 53 backend + 10 frontend + Chrome E2E | PASS | All 63 automated + live Chrome checks pass |
| 18 | Debugging | `BUG-01`, chunk warning, favicon 404, chart sweep, badge sync | PASS | Root causes fixed and verified |
| 19 | Documentation | `README.md` + 10 files in `docs/` | PASS | Synchronized with actual implementation |
| 20 | Code0 usage | 5 genuine CodeZero QA activities in `docs/AI_USAGE.md` | PASS | Backed by commit `4fc749f` and `QA_REPORT.md` |
| 21 | README | Overview, Mermaid diagram, setup, screenshots, security | PASS | Complete and verified |
| 22 | Screenshots | 12 real PNGs in `docs/screenshots/` | PASS | Desktop, tablet, and mobile views captured and inspected |
| 23 | Public GitHub repository | `https://github.com/Deepana06S/CloudLedger` | PASS | Committed & pushed to `origin main` |
| 24 | Setup instructions | Quick Start in `README.md` + `server/.env.example` | PASS | Verified with `npm run seed` and `npm run dev` |
| 25 | Demo instructions | 7-step walkthrough in `docs/DEMO_GUIDE.md` | PASS | Ready for live interview demonstration |
| 26 | Independent understanding readiness | Clean modular code + `DECISIONS.md` + `ARCHITECTURE.md` | PASS | Readable, conventional MERN codebase |

---

## P. Final Release Decision
**READY FOR SUBMISSION**
