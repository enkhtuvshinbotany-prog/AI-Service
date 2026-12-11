# Phase 5.2 — Data Consistency and Comparison Logic Remediation Plan

**Current status:** Approved and implemented on 2026-12-11. See [Phase 5.2 implementation report](./PHASE_5_2_IMPLEMENTATION_REPORT.md) for modified files, validation results, and remaining limitations.  
**Status when this plan was drafted:** Investigation and proposed plan only; no application, style, or CSV files had been modified at that time.  
**Evidence reviewed:** [Phase 5.1 audit](./PHASE_5_1_DATA_AUDIT_REPORT.md), current comparison-screen logic in `app/screens.mjs`, dataset schemas and year fields in `app/data-service.mjs`, local CSVs, and the rendered comparison screen.

## 1. Problems identified

1. **The “39건 비교” badge counts source rows, not table groups.** The browser state reviewed for Phase 5.1 selected 24 species rows for 경기도 화성시 and 15 for 경상남도 합천군. The table aggregates those 39 rows into six visible agency/species/service-stage groups. This is not the source-code initial selection: `createCompareScreen` initializes and resets Region A to 전북특별자치도 장수군 and Region B to 경상남도 합천군. The 39-row result must therefore be described as a reviewed selection, not as the dashboard default.
2. **A region can be compared with itself.** Region A and B are independently selectable. The calculation concatenates both result arrays; selecting the same agency twice would include each matching source row twice in the combined chart, totals, and comparison table.
3. **Record-level uniqueness is not the same as physical non-overlap.** The 39 selected Hwaseong/Hapcheon species rows contain no exact duplicate complete rows, and each row is assigned to one group. However, the available information does not establish whether repeated parcel, project, or history entries describe additive work, revisions, or overlapping area. The portal does not define the additive semantics of `계획면적(제곱미터)` or `추진본수`.
4. **The selected “year” is used inconsistently.** Project rows are filtered by `사업년도` only for 2016 and 2017. For 2025 and 2026, the predicate accepts every project year. Species rows are included only when the selected option is 2025; the species CSV has no per-record year.
5. **The “2025” option is a reference/snapshot label, not a species project year.** The species filename/reference date is 2025-08-21. The project dataset’s `사업년도` values span 2013–2017, and its `최초작성일시`/`최종수정일시` timestamps are record dates, not a 2025 project-year field.
6. **Unsupported years produce misleading project counts.** On selecting 2025, the UI shows 2025-snapshot species rows alongside region-keyword-matched project rows spanning 2013–2017. On selecting 2026, the disclaimer says current-year data is absent, but the project filter still accepts all matching historical years. For 2016/2017, species rows are empty, but the computed area and count become zero and a “0본/ha” metric is rendered instead of an explicit non-comparable state.
7. **Region matching in the project file is heuristic.** Project rows are selected when a municipality keyword appears in either `발주기관명` or `사업명`. This is not a normalized administrative-region key and does not prove that the matched project is located in that municipality.
8. **There is no verified project-to-species join.** The candidate identifiers are `사유림산림사업번호` (project file) and `사유림사업번호` (species file). Their distinct-value counts are 1,042 and 57, with zero shared values and no official key relationship definition. Similar agency names, species names, or project text are not valid substitutes for a join key.
9. **Financial and application data are not present.** Neither CSV supplies official unit prices, grant rates, funding shares, annual subsidy amounts, eligibility rules, or application periods.
10. **Project-file duplicate and completeness concerns remain.** The full project dataset has 27 excess exact duplicate rows and 4,844 blank cells. The cause of duplicate rows is unknown; no automatic deduplication rule is justified.
11. **The Phase 5.1 “default” label is inconsistent with code.** The shared browser view showed Hwaseong/Hapcheon, while source-defined initial and reset state is Jangsu/Hapcheon. The audit’s 39-row calculation applies to the browser selection, not the code default. The reason for the differing visible state is not established by the audit.

## 2. Root causes

| Problem | Root cause in data or current logic |
|---|---|
| “39” appears to promise 39 table records | The badge uses `combinedSp.length`; the table groups records by `(기관명, 수종명, 용역구분명)` and renders aggregates. |
| The 39-row example is called the default | The Phase 5.1 report records the selected browser state as the default without reconciling it to the code-defined initial/reset values. |
| Same region can be counted twice | Region A and B arrays are concatenated without checking whether both selectors contain the same agency. |
| 2025/2026 includes old project years | `okYear` restricts `사업년도` only when the selected value is `"2016"` or `"2017"`; all other year values pass. |
| No valid same-year comparison | Project file has `사업년도`; species file has no event-year column. A filename reference date is used as a year option despite not being a record year. |
| “0” can look like a measured density | Empty species results are reduced to zero, and `density` falls back to zero when area is absent. The display does not distinguish unavailable from a measured zero. |
| Regional counts may be over/under-inclusive | Municipality text is matched against free-text agency/project-name fields rather than a verified region code. |
| Project/species linkage unavailable | Candidate keys have no overlap; no official relationship or alternative key is documented. |
| Sum semantics uncertain | Portal definitions do not specify whether area and count values are mutually exclusive across species rows, repeated parcels, or historical sequence rows. |
| Missing official program information | The source CSV schemas contain no financial, eligibility, or application-timing fields. |

## 3. Required corrections

### Must correct before presenting the screen as a temporal or financial comparison

- Replace the single ambiguous count with separate labels, e.g. **“39 source rows · 6 aggregate groups”**. Keep the aggregation keys and sum definitions visible.
- Prevent duplicate comparison inputs when Region A and Region B are the same. Prefer either rejecting the duplicate selection with an accessible explanation or including the agency once; do not silently double totals.
- Remove the implication that selecting a 2025 snapshot means the project history is from 2025.
- For any requested same-year comparison, require an actual event-year field in both datasets. Since the species file has none, return an explicit **“same-year comparison unavailable”** state rather than treating an undated snapshot as an annual record set.
- Do not display `0본/ha` when the underlying species data is unavailable. Use an unavailable/not-comparable state; reserve numeric zero for a measured zero from source values.
- Label the project-history selection as **keyword-matched rows** unless and until the data owner provides a valid regional identifier and mapping.
- Keep financial figures unavailable until official values and conditions have been acquired and verified.

### Do not “correct” without evidence

- Do not merge the two files by similar organization names, municipality substrings, species names, or project descriptions.
- Do not remove the 27 exact duplicate project rows or deduplicate by a candidate ID until the data owner explains their meaning and confirms a rule.
- Do not assume repeated parcel or project rows are duplicates; history-sequence and source-record semantics need official clarification.
- Do not infer area units for project `계획면적`/`사업면적`, or the exact counting meaning of `추진본수`, beyond what the published schema states.

## 4. Proposed comparison logic

### A. Keep three concepts distinct

1. **Source records:** the selected CSV rows that pass a documented filter.
2. **Aggregate groups:** a derived summary by stated dimensions.
3. **Distinct projects/parcels:** only reportable when a verified identity key and deduplication rule exist.

Never label one of these counts as another.

### B. Species summary

For each agency, filter `기관명` by exact equality and apply the optional exact `수종명` filter. Assign each resulting source row once to the group:

`(기관명, 수종명, 용역구분명)`

For each group, display:

- source-row count;
- sum of `계획면적(제곱미터)` as source square metres;
- a separately labelled derived hectare conversion (`㎡ ÷ 10,000`);
- sum of source `추진본수`, labelled with the source field name and its definition caveat.

This is a row aggregation, **not** a count of distinct projects, parcels, planted seedlings, or successful planting. If both selected agencies are identical, do not append the same rows twice. A source-record drill-down can support auditability without exposing PNU.

Treat the Jangsu/Hapcheon source-code initial/reset selection and the Hwaseong/Hapcheon selection reviewed in Phase 5.1 as separate test cases. The reported “39 source rows · 6 groups” applies only to Hwaseong/Hapcheon.

### C. Date and year filtering

- Project dataset: use `사업년도` as the event/project-year filter. `최초작성일시` and `최종수정일시` may be shown as timestamps but must not be substituted for project year.
- Species dataset: do not provide a per-record year filter unless the Forest Service supplies an actual year field or a documented derivation. `2025-08-21` is a file reference date, not the year of each record.
- Same-year mode: enable only when both sides have verified year semantics and selected-year coverage. Otherwise show each dataset independently, mark the comparison **not year-aligned**, and explain why.
- Unsupported year: show zero rows or “not available” for that dataset; never fall back to all available years.
- If the user selects 2025 or 2026, clearly state that the project dataset covers 2013–2017 and that species records have no per-record year. Do not present the historical project count beside the 2025/2026 species snapshot as a same-year result.
- If 2016 or 2017 is selected, the project side can filter by `사업년도`, but the species side must remain **undated/not comparable**, not a measured zero.

### D. Project history by region

Until an authoritative region key is available, either:

- label the result explicitly as a keyword search and show the matched field/keyword; or
- disable regional project comparison rather than presenting it as a verified geographic match.

Do not treat `발주기관명` as project location without a source definition. A future mapping should be based on an official administrative code or data-owner-approved normalization table and should report unmatched and ambiguous labels.

## 5. Data relationship assessment

| Candidate field or relationship | Assessment | Decision |
|---|---|---|
| Project `사유림산림사업번호` ↔ species `사유림사업번호` | 1,042 distinct versus 57 distinct; exact intersection is 0; no official relationship definition found | No join; all candidate identifiers are unmatched across these files |
| Project `발주기관명` ↔ species `기관명` | Both contain organization text, but naming levels/forms differ; no normalized code or relationship is specified | May be displayed as separate-source labels; not a project join |
| Project `사업명` ↔ species `수종명` | Different concepts and fields; text similarity is not identity | Never use as a join |
| Project year/timestamps ↔ species history sequence | Species has no year/timestamp column; a sequence number is not a date | No year alignment can be derived |
| Project permit number ↔ species PNU | Different identifiers with no documented mapping or shared field | No join |

No candidate project-number values match. The datasets therefore have **zero confirmed linked records** and no basis for describing a species row as belonging to a particular project row. “Unmatched” here means no exact candidate-number intersection in these snapshots; it does not prove that the underlying real-world projects are unrelated.

## 6. Data fields requiring official sources

Before adding an application, eligibility, or subsidy result, obtain authoritative, versioned data for each program and jurisdiction.

| Feature | Required official inputs |
|---|---|
| Subsidy rate | Program identifier/type; eligible cost basis; rate; maximum/minimum; covered applicant/activity; jurisdiction; effective year/date; exceptions; issuing authority and URL |
| National/local funding ratios | National, provincial, and municipal shares; whether ratios vary by program/year; matching-fund and self-payment rules; effective date and source |
| Official unit prices | Official unit and rate (e.g. cost per ha or work unit); work/species/terrain scope; annual schedule/version; price basis; issuing authority; effective dates |
| Eligibility conditions | Applicant/ownership criteria; parcel/forest classification; minimum/maximum area; forest-management-plan or forestry-entity requirements; species/age/work-type conditions; exclusions; required evidence; year and jurisdiction |
| Application periods | Issuing municipality; program and application round; opening/closing date and time; applicable year; submission channel; contact/source URL; update/correction history |

If any required field is missing or stale, display it as unavailable and link to the official source. Do not calculate amounts from planned area alone.

## 7. Testing requirements

### Aggregation and duplicate protection

- With the source-code initial/reset agencies (Jangsu/Hapcheon), assert the CSV-derived row/group totals and that group row counts sum exactly to the selected source-row count.
- Separately, with the reviewed Hwaseong/Hapcheon selection, assert **39 selected source rows**, **6 aggregate groups**, and that group row counts sum exactly to the selected source-row count.
- Assert each source row contributes to exactly one group; compare each group’s row count, source-area sum, and `추진본수` sum to an independent CSV-derived expected result.
- Assert the default agency filters are disjoint and totals reconcile to the two agency subtotals.
- Select the same agency in both controls and verify that duplicate rows are rejected or included only once, with a clear message.
- Include zero values, blanks, and non-numeric input cases; unavailable values must not silently become valid zero measures.
- Preserve exact duplicate source records in tests; do not silently deduplicate without an approved policy.
- Test repeated candidate IDs, parcel IDs, and history sequence values without assuming that repetition means duplication.

### Year behavior

- Verify project year filtering against `사업년도` for 2013–2017, including 2016 and 2017.
- Verify 2025 and 2026 do not return all 2013–2017 project rows.
- Verify an unsupported project year yields unavailable/no rows, not an all-years fallback.
- Verify that the species dataset has no event-year filter and displays a not-year-aligned warning in every attempted same-year comparison.
- Verify undated species rows are not rendered as “0” or “0본/ha” for an unavailable year.

### Linkage and financial safeguards

- Assert the current candidate join produces zero matches and no linked/recommended result.
- Assert agency-name or project-title similarity does not trigger a join.
- If official linkage evidence is later supplied, test key normalization, uniqueness/cardinality, matched/unmatched/ambiguous counts, and row-level provenance before enabling it.
- Assert no subsidy amount or funding ratio is rendered when official values are absent, expired, or missing required scope/effective-date fields.

### Provenance and user-facing states

- Show source filename, agency, source URL, file reference date, portal update date, data coverage, and retrieval-date status separately.
- Test missing, stale, unsupported, ambiguous, and empty states so they cannot be mistaken for zero or confirmed eligibility.

## 8. File-by-file implementation scope

The following matrix records the proposal that was approved. Actual changes and test outcomes are documented in the implementation report.

No CSV data, schema, encoding, or values were changed during implementation.

### Change A — Extract and test comparison calculations

- **Exact source files:** `app/data-service.mjs`; `app/data-service.test.mjs`.
- **Current problem:** Aggregation logic is embedded in the screen renderer. The table groups by `(기관명, 수종명, 용역구분명)`, counts source rows, sums `계획면적(제곱미터)` and `추진본수`; there is no isolated test of these rules.
- **Proposed correction:** Add small pure helpers in `app/data-service.mjs` to build the species aggregate and calculate explicitly scoped project/species results. Keep records independent and do not infer a join. Document that aggregate counts are source rows and values are raw-field sums.
- **Expected result:** Every selected source row is assigned to one aggregate group; row counts reconcile to input rows; area and `추진본수` sums can be compared deterministically with CSV-derived expected values. Outputs do not claim unique projects, parcels, planted seedlings, or ecological density.
- **How it will be tested:** Extend `app/data-service.test.mjs` with known rows covering all six Hwaseong/Hapcheon groups and the code-defined Jangsu/Hapcheon initial selection; assert row counts, group keys, area sums and `추진본수` sums. Cover blank/zero values and repeated-but-not-identical records without silently deduplicating them. Run `node --test app/data-service.test.mjs app/csv-reader.test.mjs` in a Node-capable environment. `node` was not available on the current PowerShell PATH during the prior check, so a successful test run requires the project’s Node runtime to be made available; browser acceptance checks remain separately required.
- **Original CSV unchanged:** Yes. Tests read fixture records or the existing files read-only; no CSV rewrite or normalization.

### Change B — Correct the year and snapshot controls

- **Exact source files:** `app/screens.mjs`; `app/data-service.mjs`; `app/data-service.test.mjs`.
- **Current problem:** The comparison year predicate filters projects only for 2016/2017 and lets every year through for 2025/2026. Species rows are included only for 2025 even though that is a file reference date, not a row-level project year. Empty species data becomes a numeric zero-density result.
- **Proposed correction:** Separate project-year scope from the species snapshot label. Offer project-year options from the verified `사업년도` values (2013–2017, plus all years), and identify the species dataset separately as the 2025-08-21 snapshot. Do not treat 2025/2026 as project years in this dataset. For same-year comparison, state “not available / not year-aligned” because species has no event-year field; never substitute all project years. Render unavailable metrics as unavailable, not zero.
- **Expected result:** A 2016/2017 project selection returns only rows whose `사업년도` equals that year; an unsupported project year returns no project rows with a clear message. Species information is never represented as a year-specific record set. Users can see historical project information and the dated species snapshot only as separate scopes, with a warning that they cannot be compared year-for-year.
- **How it will be tested:** Unit-test each supported project year against known CSV-derived counts; test all-years, unsupported years including 2025/2026, and the species no-year state. In the browser, verify the year label, warning, row counts, reset behavior, and that an unavailable selection never renders all years or “0본/ha”.
- **Original CSV unchanged:** Yes. The correction uses the existing `사업년도` field and the species file’s existing snapshot metadata only.

### Change C — Prevent duplicate region selection and clarify aggregation counts

- **Exact source files:** `app/screens.mjs`; `app/data-service.mjs`; `app/data-service.test.mjs`.
- **Current problem:** Region A and B may be identical; their arrays are concatenated, which repeats the same source records. The badge shows `combinedSp.length` as “건 비교” while the table shows grouped rows.
- **Proposed correction:** Reject identical region selections with a visible, accessible validation message (preferred), and do not render combined totals until distinct regions are selected. Label the badge as source rows and aggregate groups separately, such as “원자료 N행 · 그룹 M개”. Keep groups keyed by agency, species, and service stage.
- **Expected result:** No selected source row is counted twice because both selectors identify the same agency. The displayed row count, group count, and table contents have distinct meanings. For the reviewed Hwaseong/Hapcheon selection, the expected source result remains 39 rows and six groups; this is not the code-defined initial state.
- **How it will be tested:** Unit-test duplicate-region validation and disjoint-region aggregation. Browser-test selecting the same region twice, switching back to different regions, and check that warning/status and totals update. Assert separately the 39-row/six-group reviewed selection and the Jangsu/Hapcheon source-code initial/reset selection.
- **Original CSV unchanged:** Yes. This changes selection validation and labels only.

### Change D — Qualify regional project-history matches

- **Exact source files:** `app/screens.mjs`; `app/data-service.mjs`; `app/data-service.test.mjs`.
- **Current problem:** Project history is matched by a municipality substring in `발주기관명` or `사업명`, which does not establish an authoritative project location.
- **Proposed correction:** Until an official region key is provided, label counts as “keyword-matched project rows”, show the keyword/matched fields, and state that they are not verified distinct projects or confirmed geographic matches. Do not join those rows to species data. Keep the existing source-defined initial/reset selections unchanged; correct documentation that calls the Hwaseong/Hapcheon browser selection the default.
- **Expected result:** Regional project history is presented as an explicitly heuristic search, not an administrative/geographic fact. No artificial link to a species record is created.
- **How it will be tested:** Unit-test the documented substring behavior, including suffix and project-name matches, and ensure the result label remains “keyword match”. Browser-test known matches, unmatched agencies, and the source-defined initial/reset state.
- **Original CSV unchanged:** Yes. No region names or project records are rewritten.

### Change E — Keep project/species relationship unjoined

- **Exact source files:** `app/data-service.mjs`; `app/data-service.test.mjs`; `app/screens.mjs` only if wording/status needs clarification.
- **Current problem:** The two number fields appear join-like, but have zero overlapping distinct values and no official key definition. Similar agency names are not a safe alternative.
- **Proposed correction:** Preserve the diagnostic comparison of candidate IDs, keep the join disabled, and label all 1,042 project identifiers and 57 species identifiers as unmatched **within these snapshots**. Do not describe the real-world projects as unrelated; only state that these data files do not produce a verified match.
- **Expected result:** The app displays no project-to-species relationships, recommendations, or merged rows unless authoritative linkage evidence is later provided and validated.
- **How it will be tested:** Extend the existing zero-overlap and positive-overlap helper tests in `app/data-service.test.mjs`; assert that text similarity never triggers a join and that unmatched counts are reported from distinct keys and rows separately.
- **Original CSV unchanged:** Yes. Candidate values are read-only and compared as strings.

### Change F — Preserve “financial data unavailable” behavior

- **Exact source files:** No financial data source is currently available, so no subsidy calculator or financial-data file is proposed. If wording needs adjustment, the only application file is `app/screens.mjs`.
- **Current problem:** The dashboard has UI controls labelled as subsidy comparison, which may suggest the CSVs support amount/rate calculations even though no such official fields are present.
- **Proposed correction:** Keep all subsidy amounts, rates, national/local shares, eligibility conditions, and application dates marked unavailable. If approved, make the callout state that the current CSVs contain none of these fields and that a current official, jurisdiction/program-specific source is required before calculation.
- **Expected result:** No estimate or eligibility result is shown. Future implementation remains blocked until official sources include applicable program, jurisdiction, year/effective date, unit/rate, funding shares, criteria, and traceable provenance.
- **How it will be tested:** Browser acceptance test verifies “데이터 미제공”/unavailable text and confirms no amount or rate is rendered for any region/year. No data-inference test should substitute guessed values.
- **Original CSV unchanged:** Yes. No financial values will be inserted into CSVs.

### Change G — Correct prior documentation’s initial-state description

- **Exact source files:** `docs/PHASE_5_1_DATA_AUDIT_REPORT.md`; `docs/POSTER_RESEARCH_RESULTS.md`.
- **Current problem:** Both documents describe Hwaseong/Hapcheon as the dashboard default, while the source-defined initial and reset state is Jangsu/Hapcheon. The 39-row/six-group figures belong to the observed Hwaseong/Hapcheon browser selection.
- **Proposed correction:** Replace “default” claims with the exact code-defined initial/reset pair. Label the 39-row/six-group values as a separate reviewed Hwaseong/Hapcheon selection and preserve the distinction between source rows and grouped rows.
- **Expected result:** Audit and poster statements match the application’s initial/reset configuration and remain reproducible.
- **How it will be tested:** Manually compare the amended text against `cmpState` initialization/reset values in `app/screens.mjs`, then review all row counts and labels against the saved audit table. Documentation review only; no code execution required.
- **Original CSV unchanged:** Yes. This is documentation-only.

### Files intentionally not proposed for modification

- **`data/*.csv`:** all four source files remain read-only and unchanged.
- **`app/index.html` and `app/styles.css`:** no changes are currently necessary; existing controls, alert/status, and unavailable-callout styles can represent the proposed states.
- No new dependency, API, database, codebook, or data-normalization file is proposed for this phase.

## 9. Implementation priorities

| Priority | Proposed work | Gate / dependency |
|---|---|---|
| P0 | Fix year fallback; explicitly mark species data undated and same-year comparisons unavailable; suppress zero-like derived values for unavailable data | Can proceed from current schema after approval |
| P0 | Rename badge and distinguish source rows from aggregate groups; prevent same-agency double inclusion | Can proceed after sum semantics are labelled as descriptive only |
| P1 | Disclose keyword-based region matching or disable the geographic claim; separate project-row matches from distinct projects | Official region mapping needed for a verified regional comparison |
| P1 | Add source-row reconciliation and aggregation invariants to automated tests; test both the code-defined initial state and the Phase 5.1 reviewed selection | Based on current snapshot and stated rules |
| P1 | Request official field/code definitions and duplicate-row interpretation from the data owner | Needed before interpreting codes or changing deduplication |
| P2 | Add official region normalization and year-aligned comparisons | Requires authoritative region key and species event-year data, or explicit product decision to remain non-comparable |
| P2 | Add financial/eligibility content | Requires complete, current, versioned official data for each required field |
| Blocked | Join project and species data | Blocked until the Forest Service confirms the key relationship and at least one reproducible match exists |

**Approval boundary:** This document proposes changes only. No implementation should begin until the user explicitly approves the scope and the P0 display behavior.
