# CloudLedger – Cloud Cost and Budget Tracking Platform

**Repository:** https://github.com/Deepana06S/CloudLedger

CloudLedger is a full-stack **MERN FinOps** platform for ingesting cloud billing CSVs, analyzing multi-cloud expenditure, enforcing monthly budgets, forecasting run-rate spend, detecting daily anomalies, and managing organization workspaces with role-based access control.

---

## 1. Problem Statement

Cloud infrastructure bills are fragmented across providers, services, teams, projects, and environments. Without centralized FinOps visibility, teams face unexpected spend spikes, missed budget overruns, duplicate/unreconciled billing rows, and poor accountability across departments.

## 2. Solution

CloudLedger centralizes billing ingestion and spend governance in isolated organization workspaces:
- Streaming CSV import pipeline supporting generic cloud CSVs and AWS Cost & Usage Report (CUR) headers.
- Integer minor-unit financial precision (zero floating-point drift) with credit support.
- SHA-256 deduplication with occurrence indexing for idempotent re-imports.
- Real-time dashboards, allow-listed MongoDB cost aggregations, monthly budgets, run-rate forecasting, statistical anomaly detection, and deduplicated alerts.

## 3. Key Features

- **Multi-Tenant Workspaces & RBAC:** `admin`, `analyst`, and `viewer` roles with HTTP-only JWT (`cl_token`) sessions.
- **CSV Preview & Streaming Commit:** Auto-detects delimiters, suggests generic & AWS CUR mappings, normalizes UTC midnight dates and minor-unit costs, logs up to 100 rejected row samples, rejects unsafe prototype headers, and supports admin-only import deletion with budget re-evaluation.
- **Cost Analytics & Ledger:** Filterable, sortable, paginated cost records plus daily/monthly Recharts trends and breakdowns by provider, service, team, project, and environment.
- **Budgets, Forecasting & Anomaly Alerts:** Monthly budgets across 6 scope dimensions, configurable thresholds (default `50%, 80%, 100%`), linear run-rate forecasts, z-score daily spike detection, alert acknowledge/resolve workflows, and automatic resolution of active budget alerts when a budget is disabled.

## 4. Technology Stack

- **Frontend:** React 18, Vite, JavaScript/JSX, React Router v6, Axios, Recharts, Tailwind CSS, Vitest, React Testing Library
- **Backend:** Node.js 20+, Express 4 (ES Modules), Mongoose, Zod, bcryptjs, jsonwebtoken, cookie-parser, Helmet, express-rate-limit, Multer, csv-parse, Pino, Vitest, Supertest, mongodb-memory-server
- **Database:** MongoDB 6+ / MongoDB Atlas

## 5. Architecture Overview

```mermaid
flowchart LR
  UI["React 18 + Vite SPA<br/>(Recharts, Tailwind, useApi)"] -->|"/api/* (Cookie cl_token)"| API["Express 4 API<br/>(Helmet, OriginCheck, RateLimit, Zod)"]
  API --> Routes["Routes & Controllers<br/>(asyncHandler, requireRole)"]
  Routes --> Services["Services<br/>(workspaceId Tenant Isolation)"]
  Services --> Domain["Pure FinOps Domain<br/>(money, dedupe, forecast, anomaly)"]
  Services --> Models["Mongoose Models & Indexes"]
  Models --> DB[("MongoDB Atlas / MongoDB 6+")]
```

### Project Folder Structure

```text
developer project/
├── package.json              # Root scripts + concurrently
├── README.md
├── .github/workflows/ci.yml
├── docs/                     # Architecture, API, Decisions, AI Usage, QA & Demo docs
├── sample-data/              # 7 synthetic billing CSV datasets
├── server/
│   ├── .env.example
│   ├── src/
│   │   ├── config/           # env.js, db.js, logger.js
│   │   ├── models/           # User, Workspace, ImportJob, CostRecord, Budget, Alert
│   │   ├── routes/           # REST endpoints
│   │   ├── controllers/      # Thin asyncHandler adapters
│   │   ├── services/         # Tenant-scoped business operations
│   │   ├── domain/           # Pure JS calculations (no DB/network)
│   │   ├── middleware/       # auth, requireRole, validate, originCheck, rateLimit, upload, errors
│   │   ├── validators/       # Strict Zod schemas
│   │   └── scripts/          # seed.js, generateSampleCsv.js
│   └── tests/                # unit/ and integration/ Vitest suites
└── client/
    ├── vite.config.js        # Proxy + vendor chunk splitting
    └── src/
        ├── api/              # Axios client & endpoints
        ├── hooks/            # useApi (AbortController, loading, error, refetch)
        ├── context/          # AuthContext
        ├── components/       # layout, ui, charts, budgets, imports
        ├── pages/            # 16 React Router pages
        └── __tests__/        # Vitest + React Testing Library specs
```

- Detailed architecture, schema, and index rationale: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Complete REST API documentation: [docs/API.md](docs/API.md)
- Design & assumption log: [docs/DECISIONS.md](docs/DECISIONS.md)
- Step-by-step live walkthrough script: [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md)

## 6. Prerequisites

- **Node.js** 20.x or newer (and npm)
- **Git**
- **MongoDB Atlas** cluster (or local MongoDB 6+) connection string for running the live server/seed script (automated tests run locally against `mongodb-memory-server`)

## 7. Quick Start (Under 10 Minutes)

### 7.1 Install Dependencies

```bash
npm run install:all
```

### 7.2 Environment Setup (`server/.env`)

Copy the example environment file and configure your MongoDB Atlas URI and JWT secret:

```bash
cp server/.env.example server/.env
```

On Windows PowerShell:

```powershell
Copy-Item server\.env.example server\.env
```

Edit `server/.env`:
- Set `MONGODB_URI` to your MongoDB Atlas connection string (never commit `server/.env`).
- Set `JWT_SECRET` to a strong random string (at least 16–32 characters).
- Keep `CLIENT_ORIGIN=http://localhost:5173` for local development.

### 7.3 MongoDB Atlas Configuration

1. Create a free M0 cluster in MongoDB Atlas.
2. Under **Database Access**, create a database user with read/write permissions.
3. Under **Network Access**, allow your current IP address.
4. Copy the SRV connection string into `server/.env` as `MONGODB_URI`, including `/cloudledger` before query parameters.

### 7.4 Generate Sample CSV Files & Seed Demo Data

Generate synthetic sample CSV datasets in `sample-data/`:

```bash
npm run sample:csv
```

Seed a synthetic demo workspace, users, budgets, cost records, and alerts into MongoDB:

```bash
npm run seed
```

Demo login credentials (**synthetic demonstration data only**):
- **Admin:** `admin@cloudledger.demo` / `DemoPassword123!`
- **Analyst:** `analyst@cloudledger.demo` / `DemoPassword123!`
- **Viewer:** `viewer@cloudledger.demo` / `DemoPassword123!`

*(Use `node server/src/scripts/seed.js --reset` to reset the demo workspace.)*

### 7.5 Run Development Servers

```bash
npm run dev
```

- Frontend (Vite): `http://localhost:5173` (proxies `/api` to port `5000`)
- Backend (Express): `http://localhost:5000` (`GET /api/health`)

## 8. Running Tests, Lint, and Production Build

```bash
npm test      # Runs 53 server unit/integration tests + 10 client RTL tests
npm run lint  # Runs ESLint across server and client
npm run build # Builds client production bundle into client/dist
```

## 9. Sample Data Inventory (`sample-data/`)

All generated files are synthetic demonstration datasets:
- `generic-cloud-billing.csv` — multi-provider generic billing rows with tags
- `aws-cur-style.csv` — AWS Cost & Usage Report-style headers (`lineItem/*`, `resourceTags/user:*`)
- `missing-values.csv` — missing date/service/cost rejection cases
- `duplicate-rows.csv` — legitimately repeated billing lines
- `invalid-dates-and-costs.csv` — invalid calendar dates and European comma rejection cases
- `negative-credits.csv` — negative `-35.50` and accounting `(14.25)` credits
- `multi-team-projects.csv` — multi-month, multi-team/project/environment spend

## 10. API Overview

Key resource prefixes (see [docs/API.md](docs/API.md) for full schemas):
- `/api/health` — liveness & database state
- `/api/auth` — register, login, logout, current session, profile updates
- `/api/workspace` — workspace settings & admin member management
- `/api/imports` — CSV preview, streaming import commit, history, details, admin delete
- `/api/costs` — paginated cost ledger & aggregation analytics
- `/api/dashboard` — KPIs, MoM delta, breakdowns, recent imports & alerts, forecast
- `/api/budgets` — monthly budget CRUD & threshold evaluation
- `/api/alerts` — alert filtering, acknowledge, resolve, manual evaluation

## 11. Screenshots & Live Demo

All 12 screenshots below were captured directly from the running CloudLedger application using synthetic demonstration data (`admin@cloudledger.demo`). Follow [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) for the full 7-step walkthrough.

### Desktop Views (`1440×900`)

**Login Screen**
![CloudLedger Login](docs/screenshots/01-login.png)

**Cloud Cost Overview Dashboard**
![CloudLedger Dashboard](docs/screenshots/02-dashboard.png)

**CSV Import Preview & Auto-Mapping (AWS CUR)**
![CSV Import Preview and Mapping](docs/screenshots/03-csv-import.png)

**Cost Records Ledger (Credits & Pagination)**
![Cost Records Ledger](docs/screenshots/04-cost-records.png)

**Cost Analytics & Multi-Dimensional Grouping**
![Cost Analytics](docs/screenshots/05-analytics.png)

**Monthly Budgets & Utilization Tracking**
![Monthly Budgets](docs/screenshots/06-budgets.png)

**Alerts & Anomaly Feed**
![Alerts and Anomaly Feed](docs/screenshots/07-alerts.png)

**Workspace Settings (Locked Currency & Tag Governance)**
![Workspace Settings](docs/screenshots/08-workspace-settings.png)

**Team & Members Role Management (RBAC)**
![Team and Members](docs/screenshots/09-team-members.png)

### Tablet & Mobile Responsive Views

**Tablet Dashboard (`768×1024`)**
![Tablet Dashboard](docs/screenshots/12-tablet-dashboard.png)

**Mobile Dashboard (`390×844`)**
![Mobile Dashboard](docs/screenshots/10-mobile-dashboard.png)

**Mobile Navigation Drawer (`390×844`)**
![Mobile Navigation Drawer](docs/screenshots/11-mobile-navigation.png)

## 12. Security Considerations & Known Limitations

- **Security Controls:** HS256 JWT stored in HTTP-only `cl_token` cookies (`SameSite=Lax`, `Secure` in production), bcrypt password hashing, fresh DB user lookup per request, RBAC (`admin`/`analyst`/`viewer`), server-side `workspaceId` scoping, strict `.strict()` Zod schemas, allow-listed aggregation/sort dimensions, CSV prototype-header blocking (`__proto__`/`constructor`/`prototype`), 100 KB JSON body limit, 10 MB `.csv` upload cap, Helmet headers, Origin verification, rate limiting, and Pino secret redaction.
- **Known Limitations:**
  - Large CSV batch `bulkWrite` calls execute in 1,000-row batches without wrapping the entire multi-batch import in a distributed MongoDB transaction (mitigated by idempotent `dedupeHash` upserts and admin import rollback).
  - `requiredTagKeys` is stored as workspace tag-governance metadata and is not currently enforced as a hard rejection rule during CSV import.
  - Email uniqueness is global across `User` accounts (`{ email: 1 }` unique), and currency validation checks 3-letter uppercase ISO format (`^[A-Z]{3}$`).
  - No refresh-token revocation store is implemented beyond 1-day JWT expiry and DB user deletion checks.
  - See [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md) and [docs/DEPENDENCY_SECURITY_REVIEW.md](docs/DEPENDENCY_SECURITY_REVIEW.md) for the full security audit and production dependency advisory review, and [docs/QA_REPORT.md](docs/QA_REPORT.md) for remaining P1/P2 recommendations.

## 13. Code0 Development & QA Experience

Genuine CodeZero-assisted QA, repository architecture review, test execution, and BUG-01 reproduction activities performed on 2026-12-13 are documented in [docs/AI_USAGE.md](docs/AI_USAGE.md) and [docs/QA_REPORT.md](docs/QA_REPORT.md).

## 14. Deployment Instructions

### Option A: Single-Origin Node Hosting (Recommended for Same-Site Cookies)
1. Build the frontend bundle:
   ```bash
   npm run build
   ```
2. Configure production environment variables on your host (e.g., Render, Railway, or Fly.io):
   - `NODE_ENV=production`
   - `PORT=5000`
   - `MONGODB_URI=<your MongoDB Atlas production URI>`
   - `JWT_SECRET=<strong 32+ char secret>`
   - `CLIENT_ORIGIN=https://your-domain.example`
   - `COOKIE_SECURE=true`
3. Start the production server:
   ```bash
   npm start
   ```
   When `NODE_ENV=production` and `client/dist` exists, Express serves both `/api/*` and the built React SPA from the same origin, ensuring `SameSite=Lax` HTTP-only cookies work seamlessly.

### Option B: Split Frontend + Backend Hosting
- **Frontend (Vercel / Netlify / Cloudflare Pages):** Build `client/` (`npm --prefix client run build`, publish `client/dist`). Configure a rewrite/reverse-proxy forwarding `/api/*` requests to your backend URL so API cookies remain first-party (`SameSite=Lax`), since `client/src/api/http.js` targets `baseURL: '/api'`.
- **Backend (Render / Railway / Fly.io):** Deploy `server/` with `npm --prefix server start`, set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` (your frontend HTTPS origin), and `COOKIE_SECURE=true`.
- **Database (MongoDB Atlas):** Allow-list your backend host egress IPs (or VPC peering) under Atlas **Network Access**.
