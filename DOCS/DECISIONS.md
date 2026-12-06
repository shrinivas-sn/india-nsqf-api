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
