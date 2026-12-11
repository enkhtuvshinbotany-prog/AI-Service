# Phase 5.1 — Forestry Data Validation and Provenance Audit

**Audit date:** 2026-12-11  
**Scope:** All CSV files in `data/`, official data-portal metadata, and the currently rendered comparison screen at `http://127.0.0.1:8765/app/?view=compare`.  
**Change boundary:** This audit did not modify application code or any CSV file. This report is the only audit deliverable.

## Executive summary

- Four CSV files were inspected: two current `_2.csv` files and two legacy-named copies. Each current file parses successfully as UTF-8 with BOM; each legacy copy parses as CP949. Parsed headers and every data row in each current/legacy pair are identical.
- The project dataset contains 11,554 rows for 2013–2017; the species dataset contains 859 rows from 11 agencies but has no project-year field. The two candidate project-number columns have no overlapping values (1,042 distinct project IDs versus 57 distinct species-project IDs; intersection 0), and no official join definition was found.
- In the browser state reviewed during this audit, the “39건 비교” badge counted 39 source rows (24 from Hwaseong and 15 from Hapcheon), not 39 distinct comparison groups. Those rows formed six agency/species/service groups. This reviewed selection differs from the code-defined initial/reset selection of Jangsu/Hapcheon.
- Project CSV contains 27 excess exact duplicate rows across the full dataset. The 30 Hwaseong and 333 Hapcheon project-history rows shown in the current screen contain no exact duplicate rows, but they are text-substring matches and are row counts, not proven counts of distinct projects.
- Neither CSV provides official subsidy unit prices, subsidy rates, national/local cost shares, annual subsidy amounts, or eligibility criteria. The dashboard correctly shows financial values as unavailable and does not calculate subsidy amounts.
- The most important dashboard correction for Phase 5.2 is temporal: selecting the 2025 species-data reference option also includes all 2013–2017 project rows. The project-history count is therefore not a 2025 comparison.

## 1. Dataset inventory and provenance

The official source pages are the [Forest Service private-forest project information page](https://www.data.go.kr/data/15093771/fileData.do) and [Forest Service private-forest project species page](https://www.data.go.kr/data/15120694/fileData.do). Portal metadata was checked on the audit date. A local file’s filename date is not evidence of its actual download date.

| Local CSV | Encoding | Rows × columns | Official source / portal metadata | Local data coverage |
|---|---:|---:|---|---|
| `data/02_산림청_사유림산림사업정보_20211021_2.csv` | UTF-8 BOM | 11,554 × 16 | Korea Forest Service; [portal ID 15093771](https://www.data.go.kr/data/15093771/fileData.do); registered 2021-10-28; portal updated 2025-11-20; update cycle “as needed (one-off)” | Business years 2013–2017; 470 distinct non-empty ordering-agency strings |
| `data/산림청_사유림산림사업정보_20211021.csv` | CP949 | 11,554 × 16 | Same source and portal item as above | Parsed rows exactly match the `_2.csv` copy |
| `data/01_산림청_사유림업무지원_사업수종_20250821_2.csv` | UTF-8 BOM | 859 × 10 | Korea Forest Service; [portal ID 15120694](https://www.data.go.kr/data/15120694/fileData.do); registered 2023-08-28; portal updated 2026-09-04; update cycle “annual” | 11 agency strings; **no project-year column** |
| `data/산림청_사유림업무지원 사업수종_20250821.csv` | CP949 | 859 × 10 | Same source and portal item as above | Parsed rows exactly match the `_2.csv` copy |

For both source records, the portal shows CSV, free of charge, and an “unrestricted” license label. This does not establish that the local file was retrieved on the filename date, nor does it independently resolve privacy or third-party rights questions for individual fields such as PNU.

**Retrieval provenance limitation:** The actual download/retrieval date of the local CSV snapshots is not recorded in the files or workspace metadata. `2021-10-21` and `2025-08-21` are filename/reference dates; `2026-12-11` is the audit review date, not the file retrieval date.

### Observed species-dataset agency coverage

| Agency string in source | Rows |
|---|---:|
| 전북특별자치도 장수군 | 615 |
| 전라남도 신안군 | 88 |
| 대전광역시 유성구 | 63 |
| 산림청 강릉국유림관리소 | 34 |
| 경기도 화성시 | 24 |
| 경상남도 합천군 | 15 |
| 산림청 | 7 |
| 충청북도 음성군 | 5 |
| 대전광역시 서구 | 3 |
| 충청북도 청주시 | 3 |
| 충청남도 예산군 | 2 |

These are observed source labels, not evidence that the file covers all regions or all projects in those regions.

## 2. Data dictionary

The portal’s column descriptions generally repeat the column name rather than defining business rules or code values. The meanings below are therefore limited to the published field labels; where a unit or codebook is absent, that absence is explicit.

### Private-forest project information (16 columns)

| Column | Published meaning / audit interpretation | Unit or caveat |
|---|---|---|
| 설계업체명 | Name of design company | None specified |
| 감리업체명 | Name of supervision company | None specified |
| 재원구분 | Funding-source classification | Codebook not verified; 3,159 blank cells |
| 발주구분 | Ordering classification | Codebook not verified; 1,392 blank cells |
| 산림인허가번호 | Forest permit/authorization number | Identifier; preserve as text |
| 최초작성일시 | Initial creation timestamp | Timestamp text |
| 최종수정일시 | Last-modified timestamp | Timestamp text |
| 발주기관명 | Ordering agency name | 291 blank cells; strings vary in administrative level/form |
| 사업차수 | Project sequence/round | Numeric-looking value; exact semantics not further defined |
| 사유림산림사업번호 | Private-forest project number | Candidate join key; relationship to species file is unverified |
| 산림사업자료유형구분코드 | Forest-project data-type classification code | Codebook not verified; observed value `2` |
| 사업구분 | Project classification | Codebook not verified; observed values `8`, `9` |
| 사업년도 | Project year | Observed coverage 2013–2017 |
| 사업명 | Project name | Text |
| 계획면적 | Planned project area | Unit not specified in portal dictionary; observed values are zero |
| 사업면적 | Executed/project area | Unit not specified in portal dictionary; 2 blanks; zero values are common |

### Private-forest project species information (10 columns)

| Column | Published meaning / audit interpretation | Unit or caveat |
|---|---|---|
| 기관명 | Agency name | Source label; 11 distinct values |
| 사유림사업번호 | Private-forest project number | Candidate join key; 57 distinct values; no overlap with project-file candidate key |
| 용역구분명 | Service/work stage | Observed values: 실시설계, 시공, 감리 |
| 필지고유번호(PNU) | Parcel unique number (PNU) | Present in source; not needed for this comparison and not displayed |
| 수종명 | Tree-species name | 27 distinct labels; includes broad labels such as 침엽수/활엽수 as well as named species |
| 묘령 | Seedling age | Unit/format definition not supplied |
| 수종일련번호 | Species sequence number | Identifier-like field; preserve as text |
| 조성사업수종정보이력순번 | Species-history sequence number for the forest-establishment project | Identifier-like field; preserve as text |
| 계획면적(제곱미터) | Planned area | Square metres (㎡), as specified by the field name |
| 추진본수 | Number of trees/seedlings to be implemented | Count-like field; portal dictionary does not define a separate unit or counting rule |

## 3. Data quality assessment

### Encoding, parsing, and numeric formats

- All four files decode strictly as UTF-8 BOM or CP949, as appropriate; Korean headers and records parse successfully.
- Each file has the expected number of columns on every row. The `_2.csv` and legacy files have identical parsed headers and data rows within each dataset pair.
- Numeric-looking fields tested contain integer-formatted values without thousands separators or other malformed strings: project `사업차수`, `사업년도`, `계획면적`, `사업면적`; species sequence/history numbers, planned square metres, and `추진본수`. Identifiers remain strings and should not be numerically transformed.
- The source does not define units for project `계획면적`/`사업면적` or a counting convention for `추진본수`. The UI’s display of those values with `ha` or `본` is a presentation convention, not a fuller definition from the portal dictionary.

### Missing values, duplicates, and questionable measures

| Dataset | Quality finding |
|---|---|
| Project information | 4,844 blank cells: `재원구분` 3,159; `발주구분` 1,392; `발주기관명` 291; `사업면적` 2. No blanks in the other columns. |
| Project information | 27 excess exact duplicate rows in the 11,554-row file (11,527 distinct complete rows). The cause and intended deduplication rule are not documented. Do not silently deduplicate until the data owner clarifies whether repeated rows are erroneous or meaningful. |
| Project information | `계획면적` is zero throughout the local file; `사업면적` is also zero for 10,296 rows, positive for 1,256 rows, and blank for 2 rows. Zero must not be interpreted as a missing value without source guidance. |
| Species information | No blank cells and no exact duplicate complete rows among 859 records. |
| Both | Code meanings for `재원구분`, `발주구분`, `산림사업자료유형구분코드`, and `사업구분` are not established by the available codebook evidence. Do not render code values as official labels. |
| Both | Project-number candidates have 1,042 distinct values in the project file and 57 in the species file; exact intersection is zero. No official relationship definition was found. A join is not supported. |

### Region names, categories, and annual coverage

- Species-file agency labels are directly verifiable as strings in `기관명`; the selected labels 경기도 화성시 and 경상남도 합천군 each occur exactly as written.
- Project-file `발주기관명` contains 470 distinct non-empty strings, with inconsistent administrative suffixes/levels (for example, some values end in `군`, others in `군청`). The dashboard’s comparison screen finds project-history rows by searching for the municipality substring in either `발주기관명` or `사업명`. That is a heuristic, not a verified administrative-region key; it may miss or include unrelated names.
- Project `사업구분` contains code values `8` and `9`, but no verified codebook. The app’s named project categories are keyword groupings over `사업명`, not official categories. Their coverage and precision are not established; categories may overlap or omit projects.
- Project annual coverage is 2013–2017: 2013: 121 rows; 2014: 1,526; 2015: 2,915; 2016: 3,345; 2017: 3,647.
- Species data has no year field. The filename/reference date `2025-08-21` identifies a snapshot label, not a per-record project year. The species rows cannot be assigned to an annual series from this CSV alone.

## 4. Dashboard validation: 39 badge and displayed records

The browser state reviewed during this audit selected 경기도 화성시 and 경상남도 합천군, species “전체 수종,” and reference option 2025. This was not the code-defined initial/reset selection, which is 전북특별자치도 장수군 and 경상남도 합천군. The source CSV has 24 species rows for Hwaseong and 15 for Hapcheon: 39 source rows total. These selected rows are distinct complete source rows.

The dashboard groups those source rows by `(기관명, 수종명, 용역구분명)`. It displays **six grouped rows**, not 39 individual comparison rows. The six displayed group counts add up to 39.

| Agency | Species | Service stage | Source rows in group | Planned area (㎡) | Planned area (ha) | `추진본수` shown |
|---|---|---|---:|---:|---:|---:|
| 경기도 화성시 | 백합나무 | 실시설계 | 4 | 50,000 | 5.00 | 15,000 |
| 경기도 화성시 | 헛개나무 | 실시설계 | 7 | 60,000 | 6.00 | 18,010 |
| 경기도 화성시 | 편백 | 실시설계 | 9 | 40,000 | 4.00 | 12,000 |
| 경기도 화성시 | 화백 | 실시설계 | 4 | 50,000 | 5.00 | 15,000 |
| 경상남도 합천군 | 편백 | 실시설계 | 3 | 255,000 | 25.50 | 76,500 |
| 경상남도 합천군 | 침엽수 | 실시설계 | 12 | 241,000 | 24.10 | 44,650 |
| **Total** |  |  | **39** | **696,000** | **69.60** | **181,160** |

The six groups and totals above match the values rendered on the dashboard for the current CSV data. The calculations are sums of source `계획면적(제곱미터)` and `추진본수` values; hectares are square metres divided by 10,000. The dashboard’s region KPIs show 20.00 ha / 60,010 trees for Hwaseong and 49.60 ha / 121,150 trees for Hapcheon.

### Project-history rows shown beside the species snapshot

- At audit time, the screen displayed 30 project rows for Hwaseong and 333 for Hapcheon, found by substring search in either project `발주기관명` or `사업명`. Each selected subset had no exact duplicate complete rows.
- These are matching **rows**, not verified distinct projects; the test does not group by project ID or verify an authoritative municipality key.
- At audit time, selecting the 2025 species-reference option did not apply a project year to project rows. The 30 and 333 counts could include any year in the project file’s 2013–2017 range. This was a material temporal mismatch, not a 2025 project comparison.
- The 2025/2026 controls therefore mix a species-file snapshot/reference selection with either all project years or an unavailable project year. The project dataset itself has no 2025 or 2026 records.

## 5. Financial data availability

Neither local CSV contains fields for:

- official unit prices (including per-hectare rates);
- subsidy or grant percentages;
- national versus municipal funding ratios or self-contribution shares;
- annual subsidy amounts or budget allocations;
- current-year application eligibility, minimum area, age requirements, or application periods.

The portal descriptions and metadata confirm the datasets’ subject matter and publication information, but do not supply those financial or eligibility values. No financial calculation is supported by these files. The current UI’s “데이터 미제공” financial labels are appropriate; no amount should be calculated until an official, dated, region/program-specific source is linked and validated.

## 6. Findings requiring correction or qualification

1. **Clarify the “39건 비교” label (addressed in Phase 5.2).** The audit-time badge counted source rows; the table showed six aggregated groups. Phase 5.2 now labels source rows and groups separately and displays the grouping rule.
2. **Fix the year semantics (addressed in Phase 5.2).** The audit-time 2025 reference selection retained 2013–2017 project-history rows. Phase 5.2 now filters project rows strictly by the selected `사업년도` and treats the 2025 species snapshot as undated at record level.
3. **Qualify region matching.** Substring matches across agency and project-name text are not an authoritative region join. Label them as keyword matches or obtain a normalized official agency/region field.
4. **Do not present keyword filters as official project categories.** The project classification codes are unmapped; keyword groups are exploratory and should be labeled as such.
5. **Account for source duplicates in broad project totals.** There are 27 excess exact duplicate rows in the full project dataset. No deduplication is recommended without owner guidance, but row-count KPIs and analyses should disclose the issue. The current 30/333 regional subsets themselves contain no exact duplicate rows.
6. **Qualify derived “density.”** The displayed trees-per-hectare ratio is computed from planned area and `추진본수`; the source does not define either the count convention or this as a silvicultural density measure. Label it as a derived ratio, not a suitability or performance metric.
7. **Keep financial and eligibility values unavailable.** No application amounts, subsidy shares, or eligibility rules can be inferred from these CSVs.
8. **Record retrieval date as unknown.** Preserve filename/reference dates and portal metadata dates as separate provenance fields; do not imply the local CSV was retrieved on its filename date.

## 7. Phase 5.2 recommendations

1. Add a visible provenance panel for each source: exact local filename, source agency and URL, portal registration/update date, filename/reference date, audit date, retrieval date (unknown until logged), region scope, and year scope.
2. Revise comparison wording to distinguish source-row counts, grouped rows, and distinct project IDs. Provide an auditable drill-down from each aggregate to its contributing source rows without exposing PNU.
3. Replace substring-based region matching with a documented normalization/mapping table backed by the data owner or an official administrative code. Until then, call results keyword matches.
4. Separate species snapshot date from project-year filters. Make unsupported years return “not available” instead of falling back to all project years.
5. Request official code lists and definitions for project classification, resource/ordering codes, area units, `추진본수`, and duplicate-row semantics. Keep unmapped codes uninterpreted.
6. Keep the two datasets unjoined until the Forest Service confirms the key relationship and at least one valid overlap is reproducibly verified.
7. Only add subsidy or eligibility analysis after obtaining current official documents/API data that specify program, jurisdiction, applicable year, unit/rate, funding split, eligibility, effective date, and source URL. Store those provenance attributes with every displayed value.
8. Review public handling of PNU and any personal/third-party information before introducing row-level parcel display or search.

## 8. Audit limitations

- This review audited the local files and metadata available on the official portal pages. It did not download a new official data release, establish when the local snapshots were originally retrieved, or obtain unpublished Forest Service codebooks.
- “Exact duplicate row” means all parsed field values in a row are identical; it does not determine whether the repetition is erroneous or represents a valid repeated record.
- This report does not certify legal eligibility, ecological suitability, project success, or financial entitlement.
