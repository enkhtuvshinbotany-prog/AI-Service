# Phase 5.2 — Data Consistency Remediation Implementation Report

**Implementation date:** 2026-12-11  
**Status:** Approved remediation scope implemented; original CSV files preserved.

## 1. Summary

- Comparison aggregation now groups business-species source rows by `(기관명, 수종명, 용역구분명)` and reports source-row counts separately from aggregate-group counts.
- The reviewed Hwaseong/Hapcheon example is shown as **39 source rows · 6 aggregate groups**, with all six groups visible.
- Project-year filtering now uses exact `사업년도` equality. The comparison selector offers the project dataset's 2013–2017 values and no longer treats the 2025 species-file snapshot date or 2026 as project years.
- Species records remain an independently dated snapshot because they have no per-record year. The UI explicitly warns that the species and project data are not same-year or project-linked comparisons.
- The application does not join the datasets: their candidate project-number fields have zero shared values and no official key relationship was verified.
- Subsidy rates, funding ratios, eligibility, application requirements, and amounts remain labeled **“데이터 미제공 (Data unavailable)”**. No estimate or AI performance result was added.
- Same-region selections are included only once in combined species totals and show a notice.

## 2. Modified files

| File | Change |
|---|---|
| [app/data-service.mjs](../app/data-service.mjs) | Added strict project-year filtering, source-field summaries that preserve missingness, and aggregation by agency/species/service stage. |
| [app/screens.mjs](../app/screens.mjs) | Separated project-year controls from the undated species snapshot; clarified source rows versus groups; prevented duplicate-region summation; labeled heuristic project matches, unverified linkage, and unavailable official data. |
| [app/data-service.test.mjs](../app/data-service.test.mjs) | Added tests for strict year filtering, aggregation/missing values, the original CSV-derived 39-row/six-group figures, annual project counts, the initial region pair, and candidate-key overlap. |
| [docs/PHASE_5_1_DATA_AUDIT_REPORT.md](./PHASE_5_1_DATA_AUDIT_REPORT.md) | Marked the Hwaseong/Hapcheon result as an observed selection rather than the code default and noted the Phase 5.2 corrections. |
| [docs/POSTER_RESEARCH_RESULTS.md](./POSTER_RESEARCH_RESULTS.md) | Corrected the initial/reset region description and updated the year-filtering limitation to reflect the implementation. |
| [docs/PHASE_5_2_DATA_REMEDIATION_PLAN.md](./PHASE_5_2_DATA_REMEDIATION_PLAN.md) | Updated the current implementation status and linked this report. |

No CSS, application HTML, data schema, or API integration was changed.

## 3. Application backups

Before editing, byte-for-byte copies of the three modified application files were created and SHA-256 verified in [backups/phase_5_2_pre_implementation_2026-12-11](../backups/phase_5_2_pre_implementation_2026-12-11/):

- `screens.mjs`
- `data-service.mjs`
- `data-service.test.mjs`

The backups are retained in the workspace.

## 4. CSV-derived figure verification

The checks used the original `_2.csv` files directly; no CSV values were normalized or rewritten.

### Project dataset

The 11,554 project rows reconcile to the source `사업년도` counts:

| Year | Source rows |
|---:|---:|
| 2013 | 121 |
| 2014 | 1,526 |
| 2015 | 2,915 |
| 2016 | 3,345 |
| 2017 | 3,647 |

The actual project CSV returns **0 rows** for 2025 and 2026 under exact year filtering. The comparison UI now offers only all years or a year present in `사업년도`.

For the Hwaseong/Hapcheon browser check with 2017 selected, the existing municipality-substring matching produced 11 and 60 project-history rows respectively. These remain explicitly labeled **keyword matches**, not verified region joins or distinct-project counts.

### Species dataset: reviewed Hwaseong/Hapcheon selection

| Agency | Species | Service | Source rows | Planned area (㎡) | `추진본수` sum |
|---|---|---|---:|---:|---:|
| 경기도 화성시 | 백합나무 | 실시설계 | 4 | 50,000 | 15,000 |
| 경기도 화성시 | 헛개나무 | 실시설계 | 7 | 60,000 | 18,010 |
| 경기도 화성시 | 편백 | 실시설계 | 9 | 40,000 | 12,000 |
| 경기도 화성시 | 화백 | 실시설계 | 4 | 50,000 | 15,000 |
| 경상남도 합천군 | 편백 | 실시설계 | 3 | 255,000 | 76,500 |
| 경상남도 합천군 | 침엽수 | 실시설계 | 12 | 241,000 | 44,650 |
| **Total** |  |  | **39** | **696,000** | **181,160** |

The table renders **six groups**, each row states its contributing source-row count, and the group counts sum to 39. The 696,000 ㎡ converts to 69.60 ha. The report and UI retain the source-field caveat for `추진본수`; this value is not described as survival, completion, or verified planting density.

The code-defined Jangsu/Hapcheon initial/reset selection contains 630 species source rows and 35 groups. Same-region selection was also checked: Hwaseong/Hwaseong shows 24 source rows and four groups, not doubled totals.

### Dataset relationship

For the original snapshots, the candidate fields have 1,042 distinct project IDs and 57 distinct species IDs, with **zero overlapping values**. The UI continues to analyze the datasets separately and labels the candidate-key diagnostic as unverified. No join or cross-dataset recommendation was added.

## 5. Validation results

### Automated browser checks — passed

Playwright checks against the running application verified:

- the 39-row selection displays “39개 원자료 행 · 6개 집계 그룹” and exactly six table rows;
- every displayed group, area, `추진본수` sum, and unavailable financial cell matches a calculation from the original species CSV;
- the project-year selector has no 2025 or 2026 option; the project filter returns zero source rows for either unsupported year;
- selecting 2017 displays only 2017 keyword-matched project rows (11 for Hwaseong and 60 for Hapcheon in the reviewed selection);
- selecting the same region twice does not double the species rows;
- all three dashboard screens load without a data-load error and display “Data unavailable” for unavailable subsidy/eligibility information; and
- the tested comparison view has no horizontal page overflow.

### Node unit-test runner — not executed

Focused test discovery through VS Code found no matching test items, and `node`/`npm` are not installed on the current PowerShell `PATH`. Therefore, `node --test app/data-service.test.mjs app/csv-reader.test.mjs` could not be run in this environment. The Node test cases have been added but are **not reported as passing**. Browser-based automated checks exercised the changed JavaScript against the actual CSV files as described above.

### Original CSV integrity — passed

SHA-256 hashes were recorded before implementation and recomputed after. All four original CSV files match their pre-change hashes:

| CSV file | SHA-256 |
|---|---|
| `01_산림청_사유림업무지원_사업수종_20250821_2.csv` | `241C0F0A5B3DB5F5369E3BDFDB21F20501BAB5F38D614283ED5309C1C2913BFC` |
| `02_산림청_사유림산림사업정보_20211021_2.csv` | `A604A2D5B7682C6936179F36DBA4EDC71C74B93420C6A1A649BED7789D0F6941` |
| `산림청_사유림산림사업정보_20211021.csv` | `2E780719D8E9DD9904C5DC20ED8B23B56701EBA40E3E5C158E34B15024696623` |
| `산림청_사유림업무지원 사업수종_20250821.csv` | `10961479751861615F6AE5AF62CCE304713FDE5C1D100BD2C372B0AD7F0583C7` |

## 6. Remaining limitations

- The species CSV has no record-level year, so a same-year project/species comparison remains unavailable even though project-year filtering is now strict.
- Region-based project-history counts still use municipality-name substrings in free-text fields; they are disclosed as heuristic matches.
- No official financial rates, funding ratios, eligibility rules, or application periods are present in the local datasets. Those values remain unavailable.
- A common candidate number, if found in a later snapshot, would not alone establish an official join relationship.
- The Node test suite still needs to be executed in an environment with Node.js available.
