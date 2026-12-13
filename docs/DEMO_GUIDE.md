# CloudLedger – Technical Assessment Demonstration Guide

This guide walks you through a crisp, 7-step live demonstration of **CloudLedger** for your Frigga Cloud Labs technical interview.

> **Prerequisite:** Ensure `server/.env` contains your MongoDB Atlas `MONGODB_URI` and `JWT_SECRET`, then run:
> ```powershell
> npm run seed
> npm run dev
> ```
> Open `http://localhost:5173` in your browser. All seeded records and CSVs in `sample-data/` are **synthetic demonstration data**.

---

## Step 1: Login and Workspace Overview

- **Where to go:** `http://localhost:5173/login`
- **Action:** Sign in with the seeded administrator credentials:
  - Email: `admin@cloudledger.demo`
  - Password: `DemoPassword123!`
- **Expected outcome:**
  - Redirects to `/` (Dashboard).
  - Top bar displays the workspace name (`Acme FinOps (Synthetic Demo)`), fixed currency badge (`USD`), live open-alerts counter badge, and user profile/role (`admin`).
  - Browser sets an HTTP-only `cl_token` cookie (not accessible to `document.cookie`).
- **What to explain:**
  - Registration creates an isolated `Workspace` (currency locked at creation) and assigns the first user the `admin` role.
  - Authentication uses `HS256` JWTs stored in an HTTP-only, `SameSite=Lax` cookie containing only the user ID; `requireAuth` reloads the user from MongoDB on every request so role changes or member removals take effect immediately.

---

## Step 2: Dashboard and Cloud Expenditure

- **Where to go:** `/` (Dashboard)
- **Action:**
  1. Point out the 4 KPI cards: **Total Spend**, **Current Month Spend** (with Month-over-Month % comparison), **Active Budgets** (average utilization), and **Open Alerts** (plus run-rate forecast banner).
  2. Filter by **Provider** (`AWS`) and **From / To** dates, then clear filters.
- **Expected outcome:**
  - All numbers, Recharts trend/provider charts, Top Services / Team / Project / Environment breakdowns, and budget progress bars update dynamically from real MongoDB aggregations.
- **What to explain:**
  - All money is stored and aggregated in **integer minor units** (cents) — never floating-point numbers — and formatted on the client with `Intl.NumberFormat`.
  - The forecast banner uses a transparent month-to-date linear run-rate formula in `server/src/domain/forecast.js` with confidence rating and explicit estimate disclaimer.

---

## Step 3: Upload and Preview a Billing CSV

- **Where to go:** Sidebar -> **Import CSV** (`/imports/new`)
- **Action:**
  1. Select `sample-data/aws-cur-style.csv` and click **Preview CSV**.
  2. Point out the detected delimiter (`,`), first preview rows, auto-suggested AWS CUR mapping (`lineItem/UsageStartDate`, `lineItem/ProductCode`, `lineItem/UnblendedCost`, `resourceTags/user:*`), and additional tag column pill (`resourceTags/user:owner`).
  3. Click **Commit Import**.
  4. Immediately re-upload the exact same `sample-data/aws-cur-style.csv`, preview, and click **Commit Import**.
  5. *(Optional)* Upload `sample-data/invalid-dates-and-costs.csv` -> click **Inspect full import details** (`/imports/:id`) to show rejected row numbers, reasons (`Invalid date`, `European decimal comma`), and excerpts.
- **Expected outcome:**
  - First import inserts `4` rows (`completed`).
  - Second import of the same file inserts `0` rows and skips `4` duplicates.
  - `invalid-dates-and-costs.csv` finishes as `completed_with_errors` (`1` inserted, `3` rejected) with full sample audit details.
- **What to explain:**
  - Preview streams only the first 20 rows and writes nothing to MongoDB.
  - Commit streams the CSV through `csv-parse`, normalizes dates to UTC midnight and decimal strings via BigInt string math (`domain/money.js`), computes a SHA-256 `dedupeHash` with a per-file `occurrenceIndex` (preserving legitimately repeated billing lines inside a file while keeping re-imports idempotent), and upserts in batches of 1,000 via `CostRecord.bulkWrite`.

---

## Step 4: Cost Analytics and Service Breakdown

- **Where to go:** Sidebar -> **Cost Analytics** (`/analytics`) and **Cost Records** (`/costs`)
- **Action:**
  1. On **Cost Analytics**, switch **Group By** across `Service`, `Provider`, `Team`, `Project`, and `Environment`, and filter by a specific Team or Provider.
  2. Open **Cost Records** (`/costs`), search `AmazonEC2`, and sort by `Cost` ascending/descending (note negative credit rows such as `-$25.00`).
- **Expected outcome:**
  - Daily and monthly Recharts series and the breakdown bar chart + table re-aggregate cleanly; Cost Records paginates and highlights credits.
- **What to explain:**
  - Every `groupBy` and `sortBy` parameter is strictly validated by Zod and mapped through an allow-list in `server/src/services/costAnalytics.js` so user input is never interpolated into MongoDB pipelines.

---

## Step 5: Create a Budget and Explain Thresholds

- **Where to go:** Sidebar -> **Budgets** (`/budgets`) -> **Create Budget** (`/budgets/new`)
- **Action:**
  1. Create a budget: Name = `EC2 Production Cap`, Scope Dimension = `service`, Target service = `AmazonEC2`, Monthly Limit = `500.00`, Thresholds = `50, 80, 100`.
  2. Submit and inspect the budget card on `/budgets` (showing live current-month spend, utilization %, and forecast estimate).
  3. Demonstrate **Disable / Enable** and **Edit** (`/budgets/:id/edit`).
- **Expected outcome:**
  - Budget saves (`limitMinor: 50000`) and immediately evaluates current-month `AmazonEC2` expenditure, generating threshold/forecast alerts if crossed.
- **What to explain:**
  - Budget math runs in integer minor units (`actualMinor * 100 >= limitMinor * threshold`).
  - Budgets automatically re-evaluate whenever a CSV is imported, a budget is edited, or an admin deletes an import.

---

## Step 6: Demonstrate Alert Generation and Management

- **Where to go:** Sidebar -> **Alerts** (`/alerts`)
- **Action:**
  1. Filter alerts by type (`budget_threshold`, `budget_forecast`, `anomaly`) and severity (`critical`, `warning`, `info`).
  2. Click **Acknowledge** on an `open` alert, then click **Resolve**.
  3. Click **Run Evaluation Now** to demonstrate idempotency (`dedupeKey` prevents duplicate alerts).
- **Expected outcome:**
  - Alert status transitions `open -> acknowledged -> resolved` with timestamps and actor attribution, and re-running evaluation does not create duplicate alerts.
- **What to explain:**
  - Anomaly detection (`domain/anomaly.js`) uses an explainable trailing baseline mean and z-score (requiring >= 7 baseline days, >= 50% increase, and a minimum spend floor) rather than an opaque black-box model.

---

## Step 7: Architecture, RBAC, and Multi-Tenant Isolation

- **Where to go:** **Workspace Settings** (`/settings/workspace`) and **Team & Members** (`/settings/members`)
- **Action:**
  1. Show that `Currency (USD)` is locked after workspace creation while `Name` and `Required Tag Keys` are editable.
  2. Show member role management (`admin`, `analyst`, `viewer`), then **Logout** and sign in as `viewer@cloudledger.demo` / `DemoPassword123!`.
  3. Point out that **Import CSV** and **Team & Members** are hidden in the UI and restricted on the backend (`403 Forbidden` for unauthorized mutations).
- **What to explain:**
  - Clean separation of concerns: `Routes -> Controllers -> Services -> Domain/Models`.
  - Every query and aggregation includes `workspaceId` from `req.user.workspaceId` on the server; cross-workspace IDs return `404 Not Found` to avoid leaking existence.
