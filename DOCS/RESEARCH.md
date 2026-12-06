# Candidate: India National Qualifications Register (NSQF) API

Date: 2026-12-06
Researched by: api-idea-scout (validation mode, Task 4.1 of `PLAN-next-apis.md`). Area: skilling, vocational education, and NSQF standards.

## Idea

A free, keyless REST API serving India's **National Qualifications Register (NQR)** maintained by NCVET under the **National Skills Qualifications Framework (NSQF)** — exposing qualification codes, titles, descriptions, sectors, NSQF levels, notional learning hours (min/max + theory/practical/OJT breakdown), approval/validity dates, awarding bodies, certifying bodies, and progression pathways.

Problem it solves: EdTech platforms, ITI/skill portals, HR-tech competency engines, and state skilling missions have no open REST API over NCVET's 2,800+ approved qualifications; the official portal only exposes a web search UI and a form-POST Excel download.

## Gates

- `dedupe-gate`: `proceed` (`route=proceed`, `conf=0.93`, `none: 0.93`, `aishe-college-directory: 0.04`). Distinct from every logged idea.

## Data source

- Authority: National Council for Vocational Education and Training (NCVET) / National Qualifications Register, Ministry of Skill Development and Entrepreneurship, Government of India (`https://nqr.gov.in/`).
- Web UI: `https://nqr.gov.in/qualifications-search`
- Verified bulk export endpoint: `POST https://nqr.gov.in/downloadSummaryFile` -> downloads `Qualifications DD-MM-YYYY HH_MM_SS.xlsx` (`670,681` bytes, `2,816` worksheet rows including header metadata, ~2,813 qualification records across columns `A`–`R`).
- **Format quirk observed (`xl/worksheets/sheet1.xml`):** Column cell positions shift in XML across rows due to optional fields and embedded JSON strings in column `R` (`Training Delivery Hours`). Any parser **must** map values by Excel cell column reference (`c/@r`, e.g. `A`..`R`), never positional array index!

## Real records pulled

Extracted directly from `Qualifications 06-12-2026 03_30_31.xlsx` (`sheet1.xml` + `sharedStrings.xml`):

| S No. (`A`) | Title (`B`) | Code (`C`) | Sector (`E`) | Level (`F`) | Max Hours (`G`) | Awarding Body (`L`) | Valid Till (`K`) |
|---|---|---|---|---|---|---|---|
| `1` | `Line Patrolling Man (Oil  Gas)` | `2020/HYC/HSSCI/3770` | `Hydrocarbon` | `Level 3` | `330 Hours` | `Hydrocarbon Sector Skill Council (HSSCI)` | `16 Nov 2025` |
| `2` | `Process Instrument Technician (Oil & Gas)` | `2020/HYC/HSSCI/3769` | `Hydrocarbon` | `Level 4` | `480 Hours` | `Hydrocarbon Sector Skill Council (HSSCI)` | `28 Sep 2026` |
| `3` | `Excavator-Pipeline` | `2020/HYC/HSSCI/3612` | — | — | — | — | — |

Column headers in Row 3 (`A`–`R`): `S No.`, `Title`, `Code`, `Description`, `Sector Name`, `Level`, `Maximum Notational Hours`, `Minimum Notational Hours`, `Version`, `Originally Approved`, `Valid Till`, `Awarding Body`, `Certifying Bodies`, `Proposed Occupation`, `Progression Pathway`, `Qualifcation Type`, `Adopted Qualifcation`, `Training Delivery Hours` (JSON object e.g. `{"Theory":"90","Practical":"150","EmployabilitySkills":"60",...}`).

## License findings (criterion 1)

`https://nqr.gov.in/copyright-policy` (fetched live, HTTP `200`):
> "Material featured on this site may be reproduced free of charge in any format or media without requiring specific permission. This is subject to the material being reproduced accurately and not being used in a derogatory manner or in a misleading context. Where the material is being published or issued to others, the source must be prominently acknowledged. However, the permission to reproduce this material does not extend to any material on this site, which is..."

Criterion 1: **pass** — free reproduction permitted without specific permission, subject to accurate reproduction, non-misleading context, and prominent source attribution (`National Qualifications Register (NQR), NCVET, Ministry of Skill Development & Entrepreneurship, nqr.gov.in`).

## Duplication check (criterion 2)

- `public-apis/public-apis` README: `0` hits for `NSQF` or `NQR`.
- GitHub search (`nsqf api`, `national qualification register`): `0` matching API repositories.
- `npm` registry (`nsqf` and `nsqf india`): `0` NSQF packages (`total: 0` for `nsqf`).
- `PyPI` (`nsqf` and `nqr`): both HTTP `404`.

Criterion 2: **pass**.

## Update cadence (criterion 3)

- NCVET approves and renews NSQF qualifications periodically (~monthly/quarterly approvals, visible via `Originally Approved` and `Valid Till` dates in the live summary workbook). Weekly or bi-weekly automated XLSX download via `POST https://nqr.gov.in/downloadSummaryFile` keeps the committed dataset fresh cleanly.

Criterion 3: **pass**.

## Scope sketch (criterion 4)

- Dataset size: ~2,813 rows (`0.67 MB` XLSX -> `< 3 MB` normalised `committed-json`).
- Candidate endpoints (`/v1`):
  - `GET /health`
  - `GET /v1/qualifications?q=&sector=&level=&awarding_body=&status=&limit=&offset=`
  - `GET /v1/qualifications/:code` (or URL-safe slug / query lookup since codes contain `/`, e.g. `2020/HYC/HSSCI/3770` + `GET /v1/qualifications/by-code?code=...`)
  - `GET /v1/sectors`
  - `GET /v1/levels`
  - `GET /v1/meta`

Criterion 4: **pass**.

## Awesome-list fit (criterion 5)

Keyless, HTTPS, CORS `*`, JSON envelopes under `/v1`, live root portal + `/docs`.

Criterion 5: **pass**.

## Scorecard (`rules.json`)

| # | Criterion | Result |
|---|---|---|
| 1 | Source and redistribution | **pass** — `nqr.gov.in/copyright-policy` |
| 2 | Not already well-served | **pass** — `0` public-apis, GitHub, npm, and PyPI matches |
| 3 | Sane update cadence | **pass** — Periodic NCVET approvals; weekly/bi-weekly cron |
| 4 | Buildable v1 scope | **pass** — 2,813 rows in direct XLSX export (`< 3 MB` JSON) |
| 5 | Awesome-list fit | **pass** — Keyless REST + portal |

- **Ranking score:** `gap_strength=3` (nothing exists across public-apis/GitHub/npm/PyPI; `3*3=9`) + `demand=0` (`2*0=0`) + `data_quality=2` (`2*2=4`) + `scope_small=1` (`1`) + `cadence_cronable=1` (`1`) = **15 / 21**.

## Verdict: go
