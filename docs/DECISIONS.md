# Architectural Decisions

1. **Integer Minor Units for All Financial Arithmetic**
   - Every monetary value (`amountMinor`, `limitMinor`) is parsed from decimal strings using BigInt/string math in `server/src/domain/money.js` (`parseMoneyToMinor`) and never via `parseFloat`.
   - APIs return integer minor units; the React client formats values using `Intl.NumberFormat` and the workspace's immutable ISO 4217 currency.

2. **Direct Member Creation Over Email Invites (Section 12 Default)**
   - Because no SMTP/email provider is included in the required stack, workspace admins add members directly via `POST /api/workspace/members` with name, email, initial password, and role.

3. **CSV Upload Size, Streaming Batch Flush, and Header Safety**
   - Multipart CSV uploads are capped at 10 MB via `multer` memory storage and streamed through `csv-parse` in chunks, flushing `CostRecord.bulkWrite` upserts (`$setOnInsert`) every 1,000 valid rows so memory stays bounded.
   - CSV headers matching prototype-pollution keys (`__proto__`, `constructor`, `prototype`) are rejected explicitly before row parsing.

4. **Idempotent Deduplication With Occurrence Indexing**
   - `server/src/domain/dedupe.js` computes a SHA-256 base hash over normalized billing attributes (including sorted tags and `workspaceId`) plus an incrementing `occurrenceIndex` per file. Legitimately identical rows in a single CSV survive, while re-importing the same CSV yields 0 new inserts.

5. **Disabled Budget Alert Lifecycle (BUG-01 Resolution)**
   - Disabling a budget via `PATCH /api/budgets/:id` (`enabled: false`) resolves existing `open` and `acknowledged` `budget_threshold` and `budget_forecast` alerts for that budget while preserving the alert documents for audit history and tagging `details.autoResolvedReason = 'budget_disabled'`.
   - Repeated disable requests are idempotent, disabled budgets are skipped during evaluation, and re-enabling a budget restores alerts auto-resolved by `budget_disabled` if thresholds remain crossed while keeping manually resolved alerts closed.

6. **Transparent Run-Rate Monthly Forecasting (`domain/forecast.js`)**
   - Projects end-of-month expenditure linearly from month-to-date daily run rate (`round(mtdMinor * daysInMonth / elapsedDays)`), or trailing daily average when no current-month rows exist yet. All responses include explicit confidence (`low | medium | high`) and a disclaimer that the value is an estimate.

7. **Statistical Anomaly Detection (`domain/anomaly.js`)**
   - Evaluates each day with at least 7 prior baseline days (up to 21-day lookback), flagging days that exceed a minimum amount floor (`1000` minor units), are at least 1.5x the baseline mean, and have `zScore >= 2.0` (or `ratio >= 2.0` when baseline variance is zero).

8. **Production Same-Origin Serving & Client Chunk Splitting**
   - Because authentication uses `SameSite=Lax` HTTP-only cookies (`cl_token`), `server/src/app.js` supports serving `client/dist` directly in production when present, avoiding cross-site cookie issues while still allowing reverse-proxy split deployments.
   - `client/vite.config.js` splits `react`/`react-router-dom` (`vendor-react`) and `recharts` (`vendor-charts`) into separate chunks so no production JS bundle exceeds Vite's 500 kB advisory threshold.
