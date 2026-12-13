# CloudLedger – Cloud Cost and Budget Tracking Platform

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
- **CSV Preview & Streaming Commit:** Auto-detects delimiters, suggests generic & AWS CUR mappings, normalizes UTC midnight dates and minor-unit costs, logs up to 100 rejected row samples, and supports admin-only import deletion with budget re-evaluation.
- **Cost Analytics & Ledger:** Filterable, sortable cost records plus daily/monthly Recharts trends and breakdowns by provider, service, team, project, and environment.
- **Budgets, Forecasting & Anomaly Alerts:** Monthly budgets across 6 scope dimensions, configurable thresholds (default `50%, 80%, 100%`), linear run-rate forecasts, z-score daily spike detection, and alert acknowledge/resolve workflows.

## 4. Technology Stack

- **Frontend:** React 18, Vite, JavaScript/JSX, React Router, Axios, Recharts, Tailwind CSS, Vitest, React Testing Library
- **Backend:** Node.js 20+, Express 4 (ES Modules), Mongoose, Zod, bcryptjs, jsonwebtoken, cookie-parser, Helmet, express-rate-limit, Multer, csv-parse, Pino, Vitest, Supertest, mongodb-memory-server
- **Database:** MongoDB 6+ / MongoDB Atlas

## 5. Architecture Overview

```text
Routes -> Controllers (asyncHandler) -> Services (workspaceId scoped) -> Domain (pure JS) & Models (Mongoose)
```

- Detailed architecture, schema, and index rationale: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Complete REST API documentation: [docs/API.md](docs/API.md)
- Design & assumption log: [docs/DECISIONS.md](docs/DECISIONS.md)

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
4. Copy the SRV connection string into `server/.env` as `MONGODB_URI`.

### 7.4 Generate Sample CSV Files & Seed Demo Data

Generate synthetic sample CSV datasets in `sample-data/`:

```bash
npm run sample:csv
```

Seed a synthetic demo workspace, users, budgets, cost records, and alerts into MongoDB:

```bash
npm run seed
```

Demo login credentials (synthetic demonstration data):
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
npm test      # Runs server unit/integration tests + client RTL tests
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

## 11. Screenshots

_Add application screenshots from your local demonstration here (Dashboard, CSV Import Mapping, Budgets & Alerts)._

## 12. Deployment Instructions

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

## 13. Future Improvements

- Direct cloud billing API connectors (AWS S3 CUR sync, Azure Cost Exports, GCP BigQuery Billing Export).
- Background worker queue for multi-hundred-megabyte CSV imports.
- Configurable Slack/webhook alert delivery channels.
- Per-service anomaly detection and tag compliance audit reports.
