# CloudLedger Dependency Security Review

**Audit Date:** 2026-12-13  
**Commands Executed:**
- `npm audit --omit=dev` (root)
- `npm --prefix server audit --omit=dev --json`
- `npm --prefix client audit --omit=dev --json`
- `npm --prefix server outdated` / `npm --prefix client outdated`

---

## 1. Executive Summary

- **Root production dependencies:** `0` vulnerabilities.
- **Server production dependencies:** `4` reported advisories (`1 moderate`, `1 high`, `2 critical`), all requiring **SemVer major upgrades** (`csv-parse@7`, `zod@4`, `mongoose@9`).
- **Client production dependencies:** `2` reported advisories (`1 moderate`, `1 high` via `react-router`), requiring a **SemVer major upgrade** (`react-router-dom@7`).
- **Remediation Policy:** `npm audit fix --force` was **not** run so existing Express 4 / Mongoose 8 / Zod 3 / React Router 6 contracts remain stable. Application-layer mitigations were verified or added for reachable paths, and residual risks are documented below.

---

## 2. Detailed Advisory Inventory

| Package & Version | Advisory ID(s) | Severity | Patched Version | Upgrade Type | Reachability & Mitigation | Decision |
|---|---|---|---|---|---|---|
| `csv-parse@5.6.0` (server direct) | `GHSA-8cw4-87c7-c6xx` (CWE-1321: Prototype replacement via `columns` path) | Moderate | `>=7.0.2` (`7.0.3`) | SemVer Major (Breaking) | `sanitizeHeaderColumns()` in `server/src/services/import.js` explicitly rejects `__proto__`, `constructor`, and `prototype`; `columns` maps flat header names only. | Accepted residual risk until planned `csv-parse@7` migration |
| `zod@3.25.76` (server direct) | `GHSA-mrhx-c7xc-m3w5` (CWE-770: Memory exhaustion on oversized constrained collections) | High | `>=4.6.6` (`4.6.7`) | SemVer Major (Breaking) | `express.json({ limit: '100kb' })` caps payload size before Zod validation, and array validators enforce small explicit bounds (`.max(20)`, `.max(10)`). | Accepted residual risk until planned `zod@4` migration |
| `mongoose@8.24.13` -> `mongodb` (server transitive) | `GHSA-qmhq-mh7j-xr7c` (Critical, CWE-180 SRV validation), `GHSA-77w5-j825-v4qm` (High, CWE-226 timeout reply leak), `GHSA-c5cf-gf4q-92vj` (Moderate, CWE-923 OIDC env confusion) | Critical | `mongoose@9.13.4` (`mongodb >=7.9.0`) | SemVer Major (Breaking) | `MONGODB_URI` is operator-configured in `server/.env` (never user-controlled); OIDC callback auth is unused; `connectDb()` validates scheme and rejects placeholders. | Accepted residual risk until planned `mongoose@9` migration |
| `react-router-dom@6.30.6` -> `react-router` (client transitive) | `GHSA-wrjc-x8rr-h8h6` (Open redirect backslash), `GHSA-337j-9hxr-rhxg` (SSR hydration `deserializeErrors`), `GHSA-7m2v-44vx-v55w` (Tab redirect), `GHSA-x8j4-g9rr-8j87` (ReDoS `matchPath`) | High | `react-router-dom@7.18.7` (`react-router >=7.18.3`) | SemVer Major (Breaking) | CloudLedger is a client-only Vite SPA (no SSR hydration or `redirect()` data loaders); all `<Link>`/`navigate()` destinations are static internal routes. | Accepted residual risk until planned `react-router-dom@7` migration |

---

## 3. Recommended Post-Assessment Upgrade Roadmap

1. **P1 (Next Release Window):** Upgrade `zod` -> `4.x` and `csv-parse` -> `7.x` with full regression verification against `server/tests/`.
2. **P1 (Next Release Window):** Upgrade `mongoose` -> `9.x` (resolving all transitive `mongodb` driver advisories) and `multer` (`1.4.5-lts.2` -> `2.x`).
3. **P2 (Next Release Window):** Upgrade `react-router-dom` -> `7.x` and update router v7 future-flag handling.
