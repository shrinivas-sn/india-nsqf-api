# India National Qualifications Register (NSQF) API

Keyless JSON REST API serving NCVET National Skills Qualifications Framework (NSQF) records, industry sectors, and NSQF levels exported from India's National Qualifications Register (`nqr.gov.in`).

## Endpoints

- `GET /health` — operational readiness, qualification counts, and endpoint list (`no-store`)
- `GET /v1/qualifications` — filter qualifications (`q`, `sector`, `level`, `awarding_body`, `status` `active|expired|all`, `limit` default `20` max `100`, `offset`)
- `GET /v1/qualifications/by-code` — exact lookup by qualification code query param (for example `2020/HYC/HSSCI/3770`)
- `GET /v1/qualifications/:slug` — single qualification lookup by normalized slug (for example `2020-hyc-hssci-3770`)
- `GET /v1/sectors` — NCVET sector buckets with counts
- `GET /v1/levels` — NSQF levels with qualification counts
- `GET /v1/meta` — upstream source, attribution, and record totals

## Attribution

Data: National Qualifications Register (NQR), NCVET, Ministry of Skill Development and Entrepreneurship, nqr.gov.in.

<!-- identity:start -->
## Built by

Built and maintained by [Shrinivas Nemagoudar](https://www.shrinivasn.com/) ([GitHub](https://github.com/shrinivas-sn)). Why this API exists, and how to report a bug, a data error or a feature request: [About page](https://india-nsqf-api.vercel.app/about).
More free India data APIs by Shrinivas Nemagoudar: [23 more on the About page](https://india-nsqf-api.vercel.app/about#more-apis).
<!-- identity:end -->
