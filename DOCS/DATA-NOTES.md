# Data Notes — India National Qualifications Register (NSQF) API

Captured: 2026-12-06 from live `POST https://nqr.gov.in/downloadSummaryFile` (`Qualifications 06-12-2026 03_30_31.xlsx`, `670,681` bytes, `2,816` worksheet rows; Row 1 banner, Row 2 blank, Row 3 headers, Rows 4–2816 = `~2,813` qualifications).

## XML Parsing Note

In `xl/worksheets/sheet1.xml`, optional empty columns omit `<c>` tags instead of emitting empty cells, shifting positional cell arrays per row. `ingest/parse.js` reads every `<c>` attribute `r="COL<ROW>"` (`A`–`R`) directly via built-in `zlib.inflateRawSync` with zero external XLSX dependencies.

## Column Mapping (`A`–`R`, Row 3)

| Col | Source Header | Example Value (`2020/HYC/HSSCI/3770`) | Normalised Field |
|---|---|---|---|
| `A` | `S No.` | `"1"` | `serial_no` (int) |
| `B` | `Title` | `"Line Patrolling Man (Oil  Gas)"` | `title` |
| `C` | `Code` | `"2020/HYC/HSSCI/3770"` | `code` (+ URL-safe `slug`: `"2020-hyc-hssci-3770"`) |
| `D` | `Description` | `"The primary role of Line Patrolling Man..."` | `description` |
| `E` | `Sector Name` | `"Hydrocarbon"` | `sector` |
| `F` | `Level` | `"Level 3"` | `level` |
| `G` | `Maximum Notational Hours` | `"330 Hours"` | `max_notional_hours` (int `330`) |
| `H` | `Minimum Notational Hours` | `"330 Hours"` | `min_notional_hours` (int `330`) |
| `I` | `Version` | `"Version "` | `version` |
| `J` | `Originally Approved` | `"17 Nov 2022"` | `originally_approved` |
| `K` | `Valid Till` | `"16 Nov 2025"` | `valid_till` |
| `L` | `Awarding Body` | `"Hydrocarbon Sector Skill Council (HSSCI)"` | `awarding_body` |
| `M` | `Certifying Bodies` | `"Hydrocarbon Sector Skill Council"` | `certifying_bodies` |
| `N` | `Proposed Occupation` | `"Pipeline Maintenance"` | `proposed_occupation` |
| `O` | `Progression Pathway` | `"Senior Line Patrolling Man"` | `progression_pathway` |
| `P` | `Qualifcation Type` *(sic)* | `"General Qualification"` | `qualification_type` |
| `Q` | `Adopted Qualifcation` *(sic)* | `"N.A."` -> `null` | `adopted_qualification` |
| `R` | `Training Delivery Hours` | `{"Theory":"90","Practical":"150","EmployabilitySkills":"60",...}` | `training_delivery_hours` (object) |
