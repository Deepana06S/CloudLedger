# CloudLedger Architecture

## 1. Application Architecture

CloudLedger uses a layered MERN architecture separated into two independent npm packages (`client/` and `server/`) orchestrated from a minimal root `package.json`:

- **Frontend (`client/`):** React 18 SPA bundled with Vite, styled with Tailwind CSS, routed with React Router v6, and powered by Axios + a custom `useApi` hook (`AbortController`, loading, error, refetch). Charts are rendered with Recharts, and all money values are formatted with `Intl.NumberFormat` using the workspace's ISO 4217 currency.
- **Backend (`server/`):** Express 4 REST API in ES Modules following `Routes -> Controllers -> Services -> Domain/Models`:
  - **Routes (`src/routes/`):** Bind HTTP endpoints, rate limiters, auth/role checks, and Zod validators.
  - **Controllers (`src/controllers/`):** Thin request/response adapters wrapped in `asyncHandler`.
  - **Services (`src/services/`):** Multi-tenant business workflows, Mongoose queries, aggregations, and budget/alert evaluation.
  - **Domain (`src/domain/`):** Pure functions with zero database, Express, or network dependencies (`money.js`, `dateRanges.js`, `dedupe.js`, `csvMapping.js`, `budgetEval.js`, `forecast.js`, `anomaly.js`).
  - **Models (`src/models/`):** Mongoose schemas and explicit indexes.

## 2. Database Schema & Relationships

- `Workspace` (1) -> (N) `User`, `ImportJob`, `CostRecord`, `Budget`, `Alert`
- `User` (1) -> (N) `ImportJob` (`uploadedBy`), `Budget` (`createdBy`)
- `ImportJob` (1) -> (N) `CostRecord` (`importId`)
- `Budget` (1) -> (N) `Alert` (`budgetId`, optional)

### Explicit Indexes & Purpose

1. **`CostRecord`**
   - `{ workspaceId: 1, dedupeHash: 1 }` (`unique: true`): Enforces per-workspace idempotent deduplication during `bulkWrite` upserts so re-importing the same CSV skips already-stored records.
   - `{ workspaceId: 1, usageDate: 1 }`: Accelerates date-range filtering, daily trend aggregations, and month-over-month dashboard totals within a tenant.
   - `{ workspaceId: 1, service: 1, usageDate: 1 }`: Optimizes service-scoped queries, service breakdowns, and service-level monthly budget calculations.
   - `{ workspaceId: 1, team: 1, usageDate: 1 }`: Optimizes team-level spend reporting and team-scoped budget evaluations.
   - `{ workspaceId: 1, importId: 1 }`: Enables fast deletion of all cost records belonging to a specific `ImportJob`.
2. **`Alert`**
   - `{ workspaceId: 1, dedupeKey: 1 }` (`unique: true`): Prevents duplicate alerts for the same budget threshold, forecast month, or anomaly date.
   - `{ workspaceId: 1, status: 1, createdAt: -1 }`: Powers fast open/acknowledged/resolved alert feeds and topbar open-alert counters.
3. **`Budget`**
   - `{ workspaceId: 1, enabled: 1 }`: Quickly fetches active monthly budgets during import/budget evaluation and dashboard rendering.
4. **`ImportJob`**
   - `{ workspaceId: 1, startedAt: -1 }`: Supports paginated import history sorted newest-first per workspace.
5. **`User`**
   - `{ email: 1 }` (`unique: true`): Guarantees globally unique login emails and fast credential lookups.

## 3. Authentication & Multi-Tenant Isolation

- **Sessions:** HS256 JWT containing only `{ sub: userId }` (1-day expiry) stored in an HTTP-only `cl_token` cookie (`SameSite: Lax`, `Secure` in production).
- **Fresh Role Enforcement:** `requireAuth` loads the user and workspace from MongoDB on every request, ensuring role updates or member removals take effect immediately.
- **Tenant Isolation:** Every service function requires `req.user.workspaceId` and includes it in every query and aggregation `$match`. Foreign resource IDs or malformed ObjectIds return `404 Not Found`.

## 4. Streaming CSV Import Pipeline

1. **Preview (`POST /api/imports/preview`):** Detects delimiter from the first 4 KB, streams up to 20 data rows via `csv-parse`, auto-suggests generic or AWS CUR mappings, and writes nothing to MongoDB.
2. **Commit (`POST /api/imports`):** Validates mapping JSON, creates an `ImportJob` (`processing`), streams the buffer through `csv-parse`, normalizes UTC dates and integer minor-unit amounts (zero `parseFloat`), computes SHA-256 `dedupeHash` with per-file `occurrenceIndex`, and executes `CostRecord.bulkWrite` upserts (`$setOnInsert`) in batches of 1,000.
3. **Post-Import Evaluation:** Updates `ImportJob` stats (capturing up to 100 `rejectedSample` items) and runs `evaluateBudgetsForMonths` + `evaluateAnomaliesForWorkspace` on affected months.

## 5. Security Controls

- `helmet()` security headers, disabled `x-powered-by`, and `100kb` JSON/urlencoded body limit.
- Development-only `cors` + mutating-request `originCheck` verifying `Origin` against `CLIENT_ORIGIN`.
- Strict `.strict()` Zod schemas rejecting unknown fields and validating tag keys (`^[a-z0-9_-]{1,40}$`).
- Allow-listed `groupBy` and `sortBy` mappings (zero user-input interpolation in MongoDB aggregation pipelines).
- Rate limiters for auth (`10 / 15 min` per IP) and imports (`20 / hr` per user), disabled when `DISABLE_RATE_LIMIT=true`.
- Pino redaction of cookies, authorization headers, passwords, and secrets; stack traces omitted in production.
