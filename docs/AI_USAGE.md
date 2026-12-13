# AI Usage Log

## Automated Implementation Context (Truthful Summary)

- This repository was implemented in `e:\developer project` across structured phases covering Express 4 REST APIs, pure FinOps domain modules (`server/src/domain/`), Mongoose models & indexes, React 18 + Tailwind + Recharts frontend pages (`client/src/pages/`), Vitest/Supertest/`mongodb-memory-server`/React Testing Library tests, GitHub Actions CI, and technical documentation.
- **Assessment Integrity Note:** Automated coding tools outside CodeZero assisted in scaffolding, bug fixing, and verification, while the 5 activities below document the actual CodeZero QA and review session recorded in commit `4fc749f` on 2026-12-13.

---

## CodeZero Activities Performed (2026-12-13 QA Session)

### Activity 1 — Repository Architecture Analysis
- **Objective:** Verify that the implemented MERN codebase matched its layered design claims (`Routes -> Controllers -> Services -> Domain/Models`) and client routing architecture.
- **Requested from CodeZero:** Full read-only inspection of `client/src/`, `server/src/`, `docs/`, and `README.md`.
- **What CodeZero Analyzed:** Frontend entry and 16 protected/role-gated routes (`client/src/App.jsx`), Express app middleware (`server/src/app.js`), Mongoose schemas/indexes (`server/src/models/`), and domain/service separation.
- **Independently Inspected & Tested:** Verified `client/` and `server/` directory structure, route mounting under `/api/*`, and Axios Vite proxy setup.
- **Changes Made:** Documented source-based architecture findings in `docs/QA_REPORT.md` (no application source altered during the read-only QA session).
- **Final Outcome & Evidence:** Confirmed layered architecture (`A1–A5` PASS in `docs/QA_REPORT.md`, commit `4fc749f`).

### Activity 2 — Full Test Suite, Lint, Build, and Dependency Audit Execution
- **Objective:** Independently verify automated test health, code formatting/lint rules, Vite production bundle output, and production dependency vulnerabilities.
- **Requested from CodeZero:** Execute backend tests, frontend tests, repository lint, Vite production build, and `npm audit --omit=dev --json`.
- **What CodeZero Analyzed:** Test execution logs across Vitest (`server` and `client`), ESLint results, and Vite chunk sizes.
- **Independently Inspected & Tested:** Confirmed 49/49 backend tests, 7/7 frontend tests, lint pass, Vite build pass (noting the 698.88 kB bundle warning at the time), and root production audit (`0` vulnerabilities).
- **Changes Made:** Recorded exact metrics and the >500 kB chunk warning in `docs/QA_REPORT.md` (which later drove adding `manualChunks` in `client/vite.config.js`).
- **Final Outcome & Evidence:** All baseline suites and build checks verified (`D30–D33` in `docs/QA_REPORT.md`).

### Activity 3 — Security Controls, Validation & Coverage Gap Review
- **Objective:** Audit multi-tenant isolation, RBAC, Zod validation, secret handling, CI workflow, and missing test coverage.
- **Requested from CodeZero:** Review `.github/workflows/ci.yml`, `server/src/middleware/`, `server/src/validators/`, `.gitignore`, and test directories.
- **What CodeZero Analyzed:** JWT cookie configuration, `requireRole`, `workspaceId` scoping, `.strict()` Zod validators, Pino redaction, and untested workflow paths (`cost pagination`, `budget editing`, `live UI`).
- **Independently Inspected & Tested:** Verified `.env` exclusion and absence of tracked secrets; prioritized P0–P2 gaps.
- **Changes Made:** Documented security strengths, observed risks, and missing test coverage (`B11`, `B17`, `D34`, Section 6 & 8 of `docs/QA_REPORT.md`).
- **Final Outcome & Evidence:** Coverage gaps identified and later addressed with `workflowsAndRegressions.test.js` and `WorkspaceAndRbac.test.jsx`.

### Activity 4 — BUG-01 Investigation & Isolated Reproduction
- **Objective:** Verify whether disabling an active budget properly handles existing open threshold alerts.
- **Requested from CodeZero:** Reproduce budget disable behavior in an isolated `mongodb-memory-server` test run against `server/src/services/budget.js` and `server/src/services/alertEvaluator.js`.
- **What CodeZero Analyzed:** `updateBudget()` branch behavior when `enabled` transitions to `false`.
- **Independently Inspected & Tested:** Confirmed reproduction output: `beforeDisableOpenAlerts: 1`, `afterDisableOpenAlerts: 1` (`alertStates: [{ status: "open", type: "budget_threshold" }]`).
- **Changes Made:** Logged confirmed `BUG-01` (Medium severity) in `docs/QA_REPORT.md` without modifying application source during the QA pass.
- **Final Outcome & Evidence:** Root cause isolated and subsequently fixed in `server/src/services/budget.js` and `server/src/services/alertEvaluator.js` with regression tests in `server/tests/integration/workflowsAndRegressions.test.js`.

### Activity 5 — QA Assessment Report & Activity Documentation
- **Objective:** Consolidate all 35 evaluated QA scenarios, requirements matrix, and confirmed defect evidence into structured submission documentation.
- **Requested from CodeZero:** Author `docs/QA_REPORT.md` and update `docs/AI_USAGE.md` while keeping the Git working tree clean of application modifications.
- **What CodeZero Generated:** Structured 35-row QA matrix (`31 PASS`, `1 FAIL`, `1 BLOCKED`, `2 NOT EXECUTED` at the time of inspection) and truthful CodeZero session log.
- **Independently Inspected & Tested:** Verified `git status` and `git diff` confirmed only `docs/QA_REPORT.md` and `docs/AI_USAGE.md` were committed in `4fc749f`.
- **Final Outcome & Evidence:** Commit `4fc749f` (`Add QA assessment report and CodeZero activity documentation`).
