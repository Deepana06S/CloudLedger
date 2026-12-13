# CloudLedger Security Audit

**Audit Date:** 2026-12-13  
**Scope:** Backend (`server/`), Frontend (`client/`), Environment & Secrets, Git History, and Runtime Configuration

---

## 1. Control Verification Summary

| Control Area | Implementation Evidence | Status |
|---|---|---|
| **Password Hashing** | `bcryptjs` with cost factor `10` (`server/src/services/auth.js`, `workspace.js`); `passwordHash` excluded from API responses and auth user queries (`.select('-passwordHash')`). | PASS |
| **JWT Configuration** | `HS256` signed with required `env.JWT_SECRET` (minimum 16 chars, no hardcoded production fallback, placeholder rejected in production); payload contains `{ sub: userId }` only; 1-day expiration (`server/src/config/env.js`, `services/auth.js`). | PASS |
| **Cookie Security** | Stored in HTTP-only cookie `cl_token` with `sameSite: 'lax'`, `secure: true` in production (`env.IS_COOKIE_SECURE`), `path: '/'`, `maxAge: 86400000` (`server/src/controllers/auth.js`). | PASS |
| **Authentication Middleware** | `requireAuth` verifies signature/expiry and reloads `User` + `Workspace` from MongoDB on every request so role/membership changes take effect immediately (`server/src/middleware/auth.js`). | PASS |
| **Authorization (RBAC)** | `requireRole(...allowedRoles)` enforces `admin`, `analyst`, and `viewer` permissions across workspace, member, import, budget, and alert endpoints; frontend hides restricted nav links and guards routes (`ProtectedRoute`). | PASS |
| **Multi-Tenant Isolation** | Every service function requires `req.user.workspaceId` and enforces `{ workspaceId }` in every query, `bulkWrite`, and aggregation `$match`; cross-tenant IDs and invalid ObjectIds return `404`. | PASS |
| **CORS & Origin Verification** | `cors` runs in `development` only (`ALLOWED_ORIGINS`, `credentials: true`); `originCheck` validates `Origin` header on `POST`, `PUT`, `PATCH`, `DELETE` (`server/src/app.js`, `middleware/originCheck.js`). | PASS |
| **CSRF Considerations** | `SameSite=Lax` HTTP-only cookies + `originCheck` mitigate cross-site POST/PATCH/DELETE attacks in standard modern browsers; production single-origin serving keeps API and SPA same-site. (No separate synchronizer CSRF token header is used.) | PASS (Documented Model) |
| **Input Validation & NoSQL Injection** | All route inputs validated via `.strict()` Zod schemas (`server/src/validators/`); `groupBy`/`sortBy` mapped through explicit allow-lists (`GROUP_FIELD_MAP`, `SORT_FIELD_MAP`); search strings regex-escaped; Mongoose `strictQuery` enabled. | PASS |
| **CSV Upload & Parsing Safety** | `multer` memory storage capped at `10 MB`, `files: 1`, `.csv` MIME/extension check; `sanitizeHeaderColumns()` rejects `__proto__`, `constructor`, `prototype`; streams parsed via `csv-parse`. | PASS |
| **Request Size & Rate Limits** | `express.json({ limit: '100kb' })` and `urlencoded({ limit: '100kb' })`; `authRateLimiter` (10 req / 15 min per IP); `importRateLimiter` (20 req / hr per user). | PASS |
| **Helmet & Error Handling** | `helmet()` enabled, `x-powered-by` disabled; central `errorHandler` maps Zod -> `400`, duplicate key `11000` -> `409`, `CastError` -> `404`, JWT -> `401`, omitting stack traces in production. | PASS |
| **Logging & Redaction** | Pino logger redacts `req.headers.cookie`, `req.headers.authorization`, `res.headers["set-cookie"]`, `*.password`, `*.passwordHash`, `*.token`, and `*.secret` (`server/src/config/logger.js`). | PASS |
| **Secrets & Git History Scan** | `server/.env` excluded via `.gitignore`; `git ls-files "*.env"` is empty; `git log --all -S "mongodb+srv://"` verified zero committed credentials in Git history. | PASS |

---

## 2. Dependency Vulnerabilities & Residual Risks

- See [DEPENDENCY_SECURITY_REVIEW.md](DEPENDENCY_SECURITY_REVIEW.md) for the exact `npm audit --omit=dev` findings (`0` root, `4` server advisories, `2` client advisories requiring major-version upgrades) and active mitigations.
- Residual architectural risks documented in [QA_REPORT.md](QA_REPORT.md): no distributed transaction across >1,000-row CSV batches, metadata-only `requiredTagKeys`, global user email uniqueness, and lack of server-side token revocation blocklist prior to 24h JWT expiry.
