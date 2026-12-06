# Decisions — India National Qualifications Register (NSQF) API

## D-LIC — Licence and Duplication Gate (2026-12-06)

- **Decision:** **`go`** — Official XLSX summary feed (`POST https://nqr.gov.in/downloadSummaryFile`) under `https://nqr.gov.in/copyright-policy` permits free reproduction without specific permission subject to attribution and accurate rendering.

### 1. Licence Clause (`https://nqr.gov.in/copyright-policy`, HTTP `200`, verified 2026-12-06)
> "Material featured on this site may be reproduced free of charge in any format or media without requiring specific permission. This is subject to the material being reproduced accurately and not being used in a derogatory manner or in a misleading context. Where the material is being published or issued to others, the source must be prominently acknowledged."

### 2. Duplication Check (2026-12-06)
- `public-apis/public-apis` README: `0` matches for `NSQF` or `NQR`.
- `npm` registry (`nsqf` and `nsqf india`): `0` matching NSQF packages (`total: 0` for `nsqf`).
- `PyPI` (`nsqf`, `nqr`): both HTTP `404`.
- GitHub search (`nsqf api`, `national qualification register`): `0` matching public APIs.

## D-DESIGN — Endpoints, Storage & Portal (2026-12-06 — Awaiting Owner Input 6)

- **Approval state:** **Approved by owner (2026-12-06):** `"Approve all three designs (Phases 6, 8, and 9)"`. (`IDEA-LOG.md` moved to `design-approved`).

### Endpoints (`/v1`, CORS `*`, envelope `{ status, count, meta, data }`)

| Method & Path | Params | Behavior |
|---|---|---|
| `GET /health` | — | Health check |
| `GET /v1/qualifications` | `q`, `sector`, `level`, `awarding_body`, `status` (`active` / `expired` / `all`), `limit` (default `20`, max `100`), `offset` | Filter & search NCVET NSQF qualifications (`400` on invalid `level` or `limit > 100`) |
| `GET /v1/qualifications/by-code` | `code` (required, e.g. `2020/HYC/HSSCI/3770`) | Exact qualification lookup without `/` path-encoding ambiguity (`400` missing, `404` unknown) |
| `GET /v1/qualifications/:slug` | `:slug` (URL-safe kebab slug e.g. `2020-hyc-hssci-3770`) | Lookup by normalised slug (`404` if not found) |
| `GET /v1/sectors` | — | Distinct sectors with qualification counts |
| `GET /v1/levels` | — | NSQF levels with qualification counts |
| `GET /v1/meta` | — | Dataset summary, row counts, and latest export timestamp |

### Storage Choice (`D5`)
- **Committed JSON (`data/qualifications.json`, measured `3.72 MB` across `2,814` rows; `<< 50 MB` limit per D5; no database).**
- Every record carries `source_url` and `attribution`: `"Data: National Qualifications Register (NQR), NCVET, Ministry of Skill Development and Entrepreneurship, nqr.gov.in."`
- Portal pages per `CONVENTIONS.md`: `/`, `/docs`, `/playground`, `/guides`, `/status`, `/about`.
- **Owner sign-off:** Approved by owner on `2026-12-06` (`"Approve all three designs (Phases 6, 8, and 9)"`).

## D-AUDIT — Production Readiness & Non-Fixture Spot-Checks (2026-12-06)

- **Decision:** **`prod-audit-passed`**
- **Automated Verification (`SITE_URL=https://india-nsqf-api.vercel.app`):**
  - `npm run verify` exited `0` (ingest + backend tests, SSR test, Vite build + prerender of 7 routes + `404.html`, dist test, and `verify-seo` `0 errors, 0 warnings`).
  - `real-data-gate.js` returned `PASS (0 finding(s))`.
  - `manifest.js validate` exited `0`.
- **Non-Fixture Side-by-Side Spot-Checks vs Live `nqr.gov.in/downloadSummaryFile` (`2,816` XLSX rows, `670,681` bytes):**
  1. `2020/ITES/ASAP/03802`: `Certificate Course in Coding Skills`, `IT-ITeS`, `Level 5`, `270 Hours` — exact match.
  2. `2020/ITES/ITSSC/04331`: `AI – Data Quality Analyst`, `IT-ITeS`, `Level 5`, `480 Hours` — exact match.
  3. `2022/ITES/NIELIT/05878`: `O Level ‘IT’`, `IT-ITeS`, `Level 4`, `540 Hours` — exact match.
- **8-Dimension Audit & Remediation Summary:**
  - Resolved all `prod-auditor` findings: `NFKC` Unicode ligature folding in `nsqf-service.js` so `"Oﬃce"` matches ASCII `"Office"` queries (plus test coverage), `main.jsx` canonical-origin hydration sync, structured JSON 500 logging in `app.js`, OpenAPI `maxLength: 120` & parameterless response cleanup.
