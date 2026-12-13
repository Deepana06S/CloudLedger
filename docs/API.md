# CloudLedger REST API Reference

Base URL: `/api`

All authenticated endpoints require a valid `cl_token` HTTP-only cookie. Errors follow:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message",
    "details": {}
  }
}
```

---

## Health

### `GET /api/health`
- **Auth:** Public
- **Response (`200`):** `{ "status": "ok", "service": "cloudledger-api", "database": "connected", "timestamp": "..." }`

---

## Authentication

### `POST /api/auth/register`
- **Auth:** Public (rate-limited: 10 / 15 min per IP)
- **Body:** `{ "name": string, "email": string, "password": string(>=8), "workspaceName": string, "currency": "USD" }`
- **Response (`201`):** Sets `cl_token` cookie; returns `{ "user": {...}, "workspace": {...} }`.
- **Errors:** `400` validation error, `409` duplicate email.

### `POST /api/auth/login`
- **Auth:** Public (rate-limited: 10 / 15 min per IP)
- **Body:** `{ "email": string, "password": string }`
- **Response (`200`):** Sets `cl_token` cookie; returns `{ "user": {...}, "workspace": {...} }`.
- **Errors:** `401` (`Invalid email or password`).

### `POST /api/auth/logout`
- **Auth:** Public / Authenticated
- **Response (`200`):** Clears `cl_token` cookie; `{ "message": "Logged out successfully" }`.

### `GET /api/auth/me`
- **Auth:** Any role
- **Response (`200`):** `{ "user": {...}, "workspace": {...} }`
- **Errors:** `401` unauthorized.

### `PATCH /api/auth/me`
- **Auth:** Any role
- **Body:** `{ "name"?: string, "currentPassword"?: string, "newPassword"?: string }`
- **Response (`200`):** `{ "user": {...} }`
- **Errors:** `400` invalid current password or validation error.

---

## Workspace & Members

### `GET /api/workspace`
- **Auth:** Any role
- **Response (`200`):** `{ "workspace": { id, name, currency, requiredTagKeys, createdAt } }`

### `PATCH /api/workspace`
- **Auth / Role:** `admin`, `analyst`
- **Body:** `{ "name"?: string, "requiredTagKeys"?: string[] }` (`currency` is immutable and rejected if supplied)
- **Response (`200`):** `{ "workspace": {...} }`
- **Errors:** `403` for `viewer`, `400` unknown/invalid fields.

### `GET /api/workspace/members`
- **Auth / Role:** `admin`
- **Response (`200`):** `{ "members": [...] }`

### `POST /api/workspace/members`
- **Auth / Role:** `admin`
- **Body:** `{ "name": string, "email": string, "password": string(>=8), "role": "admin" | "analyst" | "viewer" }`
- **Response (`201`):** `{ "member": {...} }`
- **Errors:** `409` duplicate email, `403` non-admin.

### `PATCH /api/workspace/members/:id`
- **Auth / Role:** `admin`
- **Body:** `{ "role": "admin" | "analyst" | "viewer" }`
- **Response (`200`):** `{ "member": {...} }`
- **Errors:** `400` demoting last admin, `404` unknown or cross-workspace member.

### `DELETE /api/workspace/members/:id`
- **Auth / Role:** `admin`
- **Response (`200`):** `{ "message": "Member removed" }`
- **Errors:** `400` deleting self or last admin, `404` unknown or cross-workspace member.

---

## CSV Imports

### `POST /api/imports/preview`
- **Auth / Role:** `admin`, `analyst` (rate-limited: 20 / hr per user)
- **Content-Type:** `multipart/form-data` (`file`: `.csv`, max 10 MB)
- **Response (`200`):** `{ "headers": [], "sampleRows": [], "delimiter": ",", "suggestedMapping": {} }`
- **Errors:** `400` empty or non-CSV file, `413` > 10 MB.

### `POST /api/imports`
- **Auth / Role:** `admin`, `analyst` (rate-limited: 20 / hr per user)
- **Content-Type:** `multipart/form-data` (`file`, `mapping` JSON string, `defaultProvider`, `dateFormat`)
- **Response (`201`):** `{ "importJob": {...} }`
- **Errors:** `400` invalid mapping or unreadable CSV, `403` for `viewer`.

### `GET /api/imports`
- **Auth:** Any role
- **Query:** `page`, `limit`, `status`
- **Response (`200`):** `{ "items": [...], "pagination": {...} }`

### `GET /api/imports/:id`
- **Auth:** Any role
- **Response (`200`):** `{ "importJob": {...} }` (includes up to 100 `rejectedSample` rows)
- **Errors:** `404` not found or cross-workspace.

### `DELETE /api/imports/:id`
- **Auth / Role:** `admin`
- **Response (`200`):** `{ "deletedImportId": string, "deletedCostRecords": number }`
- **Errors:** `403` non-admin, `404` not found or cross-workspace.

---

## Costs & Dashboard

### `GET /api/costs`
- **Auth:** Any role
- **Query:** `page`, `limit`, `from`, `to`, `provider`, `service`, `team`, `project`, `environment`, `importId`, `search`, `sortBy` (`usageDate | amountMinor | service | provider`), `sortDir` (`asc | desc`)
- **Response (`200`):** `{ "items": [...], "totalMinor": number, "pagination": {...} }`

### `GET /api/costs/analytics`
- **Auth:** Any role
- **Query:** `from`, `to`, `provider`, `service`, `team`, `project`, `environment`, `groupBy` (`provider | service | team | project | environment`)
- **Response (`200`):** `{ "totalMinor": number, "recordCount": number, "groupBy": string, "dailySeries": [], "monthlySeries": [], "breakdown": [], "dimensions": {} }`

### `GET /api/dashboard`
- **Auth:** Any role
- **Query:** `from`, `to`, `provider`, `team`, `environment`, `month` (`YYYY-MM`)
- **Response (`200`):** `{ "summary": {...}, "forecast": {...}, "dailyTrend": [], "breakdowns": {...}, "budgets": [], "recentImports": [], "recentAlerts": [] }`

---

## Budgets

### `GET /api/budgets`
- **Auth:** Any role
- **Response (`200`):** `{ "budgets": [...] }` (each includes `actualMinor`, `utilizationPct`, `crossedThresholds`, `forecast`)

### `GET /api/budgets/:id`
- **Auth:** Any role
- **Response (`200`):** `{ "budget": {...} }`
- **Errors:** `404` not found or cross-workspace.

### `POST /api/budgets`
- **Auth / Role:** `admin`, `analyst`
- **Body:** `{ "name": string, "scope": { "dimension": "all" | "provider" | "service" | "team" | "project" | "environment", "value"?: string }, "period": "monthly", "limitMinor": int(>0), "thresholds": int[], "enabled": boolean }`
- **Response (`201`):** `{ "budget": {...} }`

### `PATCH /api/budgets/:id`
- **Auth / Role:** `admin`, `analyst`
- **Body:** Partial `{ name, scope, limitMinor, thresholds, enabled }`
- **Response (`200`):** `{ "budget": {...} }`
- **Side Effects:** When `enabled` is `true`, immediately re-evaluates budget thresholds and forecast. When `enabled` is `false`, idempotently resolves any `open` or `acknowledged` `budget_threshold` / `budget_forecast` alerts linked to the budget (`details.autoResolvedReason: "budget_disabled"`), preserving historical alert records.

### `DELETE /api/budgets/:id`
- **Auth / Role:** `admin`, `analyst`
- **Response (`200`):** `{ "deletedBudgetId": string }`

---

## Alerts

### `GET /api/alerts`
- **Auth:** Any role
- **Query:** `page`, `limit`, `status` (`open | acknowledged | resolved`), `type`, `severity`
- **Response (`200`):** `{ "items": [...], "openCount": number, "pagination": {...} }`

### `POST /api/alerts/:id/acknowledge`
- **Auth / Role:** `admin`, `analyst`
- **Response (`200`):** `{ "alert": {...} }`

### `POST /api/alerts/:id/resolve`
- **Auth / Role:** `admin`, `analyst`
- **Response (`200`):** `{ "alert": {...} }`

### `POST /api/alerts/evaluate`
- **Auth / Role:** `admin`, `analyst`
- **Response (`200`):** `{ "evaluatedMonths": [...], "asOfDate": "YYYY-MM-DD", "anomaliesDetected": number }`
