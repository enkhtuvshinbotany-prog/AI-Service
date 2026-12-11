# Research Results for a Bilingual A1 Scientific Poster

**Poster title / 포스터 제목**  
**A Data-Guided Navigator for Private-Forest Projects in Korea**  
**공공데이터 기반 사유림 산림사업 길잡이**

> **Poster status / 자료 성격:** This is a research-results summary of a local prototype and two historical/open-data snapshots. It is not an evaluation of project effectiveness, an eligibility decision, a species recommendation, or a subsidy estimate.  
> 본 자료는 로컬 프로토타입과 산림청 공개데이터 스냅샷의 탐색 결과를 요약합니다. 사업 효과 평가, 지원 자격 판정, 수종 추천 또는 보조금 산정 결과가 아닙니다.

## Background and objective / 배경 및 목적

**EN** — Private-forest project and species information is distributed across separate public CSV datasets. This project develops a small data-navigation prototype to help users search, filter, and inspect historical records while making source dates, missing values, and data limitations explicit.

**KO** — 사유림 산림사업 정보와 사업수종 정보는 서로 다른 공개 CSV 자료로 제공됩니다. 본 프로젝트는 과거 자료를 검색·필터링·상세 확인할 수 있는 데이터 탐색 프로토타입을 구현하고, 출처 기준일·결측값·자료의 한계를 함께 표시하는 것을 목표로 합니다.

## Data and methods / 데이터 및 방법

**EN**

- Inspected all four local CSV files: two current `_2.csv` files and two legacy-named copies.
- Current files decode as UTF-8 with BOM; legacy files decode as CP949. Parsed records in each current/legacy pair are identical.
- Independently analyzed the project and species datasets. Candidate project-number fields were compared as text; no shared values were found, so no project-to-species join was made.
- Reproduced a reviewed comparison example by filtering species records for Hwaseong and Hapcheon and aggregating by agency, species, and service stage. This is separate from the code-defined initial/reset selection (Jangsu and Hapcheon). Area totals are source square metres converted to hectares; the sum of `추진본수` is reported using the source field name because its counting definition is not specified in the portal dictionary.

**KO**

- 현재 `_2.csv` 2개와 구버전 파일명 CSV 2개, 총 4개 파일을 점검했습니다.
- 현재 파일은 UTF-8 BOM, 구버전 파일은 CP949로 읽혔으며, 각 쌍의 파싱된 레코드는 행 단위로 동일합니다.
- 산림사업 자료와 사업수종 자료를 독립적으로 분석했습니다. 사업번호 후보 필드를 문자열 기준으로 대조했으나 공통 값이 없어 사업-수종 조인은 수행하지 않았습니다.
- 검토 사례로 화성시·합천군의 수종자료를 추출해 기관명·수종명·용역구분명으로 집계했습니다. 이는 코드에 정의된 초기화 지역(장수군·합천군)과 다른 선택입니다. 면적은 원자료 ㎡를 ha로 환산했고, `추진본수`는 포털 데이터사전에 산정 정의가 없어 원자료 필드명 그대로 합계를 표시했습니다.

## Verified dataset profile / 확인된 데이터 개요

| Dataset / 자료 | Records / 행 수 | Observed coverage / 관찰 범위 | Quality / 품질 |
|---|---:|---|---|
| Forest Service private-forest project information / 산림청 사유림산림사업정보 | 11,554 | Project years 2013–2017; 470 distinct non-empty ordering-agency strings / 사업년도 2013–2017, 발주기관명 470종 | 4,844 blank cells; 27 excess exact duplicate rows / 빈 셀 4,844개, 완전 동일 행 초과분 27개 |
| Forest Service private-forest project species / 산림청 사유림업무지원 사업수종 | 859 | 11 agency strings; 27 species labels; no project-year field / 기관명 11종, 수종명 27종, 사업년도 필드 없음 | No blank cells or exact duplicate rows / 빈 셀 및 완전 동일 행 없음 |

**EN** — Project-file years are not interchangeable with the species file’s `2025-08-21` filename/reference date. The species dataset cannot be assigned a year per record from its available columns.

**KO** — 산림사업 자료의 사업년도와 사업수종 파일명의 `2025-08-21` 기준일은 같은 연도 정보가 아닙니다. 사업수종 자료에는 레코드별 사업년도가 없습니다.

## Regional comparison example / 지역 비교 사례

The reviewed 39-row example selects **Gyeonggi-do Hwaseong-si** and **Gyeongsangnam-do Hapcheon-gun**. The code-defined initial/reset selection is **Jeonbuk Jangsu-gun** and **Gyeongsangnam-do Hapcheon-gun**.

39행 검토 사례의 선택 지역은 **경기도 화성시**와 **경상남도 합천군**입니다. 코드에 정의된 초기화 지역은 **전북특별자치도 장수군**과 **경상남도 합천군**입니다.

| Agency / 기관 | Source rows / 원자료 행 | Planned area / 계획면적 | Sum of source `추진본수` / 원자료 `추진본수` 합 |
|---|---:|---:|---:|
| Hwaseong-si / 경기도 화성시 | 24 | 20.00 ha (200,000 ㎡) | 60,010 |
| Hapcheon-gun / 경상남도 합천군 | 15 | 49.60 ha (496,000 ㎡) | 121,150 |
| **Combined / 합계** | **39** | **69.60 ha (696,000 ㎡)** | **181,160** |

The 39 source rows are displayed as **six aggregated agency–species–service groups**, not as 39 distinct comparison rows. The groups are:

39개 원자료 행은 **기관명·수종명·용역구분명 기준 6개 그룹**으로 표시됩니다. 표의 39건은 서로 다른 39개 비교 그룹을 뜻하지 않습니다.

| Agency / 기관 | Species / 수종 | Service stage / 용역구분 | Rows / 행 | Area / 면적 | `추진본수` sum / 합 |
|---|---|---|---:|---:|---:|
| 경기도 화성시 | 백합나무 | 실시설계 | 4 | 5.00 ha | 15,000 |
| 경기도 화성시 | 헛개나무 | 실시설계 | 7 | 6.00 ha | 18,010 |
| 경기도 화성시 | 편백 | 실시설계 | 9 | 4.00 ha | 12,000 |
| 경기도 화성시 | 화백 | 실시설계 | 4 | 5.00 ha | 15,000 |
| 경상남도 합천군 | 편백 | 실시설계 | 3 | 25.50 ha | 76,500 |
| 경상남도 합천군 | 침엽수 | 실시설계 | 12 | 24.10 ha | 44,650 |

**Interpretation / 해석**

- **EN:** These are descriptive summaries of historical source records. `추진본수` is shown as a source-field total; do not treat it as a verified survival count, completed planting count, or recommendation. The two datasets are not linked at project level.
- **KO:** 위 수치는 과거 원자료의 기술통계입니다. `추진본수`는 원자료 필드의 합계이며, 생존본수·실제 완료 식재량·추천 기준으로 해석할 수 없습니다. 두 자료는 사업 단위로 연결되지 않았습니다.

## System development achievements / 시스템 개발 성과

**EN**

- Built a browser-based prototype for searching, filtering, and viewing records from two separate CSV datasets.
- Added source links, reference-date notices, detail views, missing-value handling, and explicit empty/error states.
- Added independent historical summaries and an on-screen linkage diagnostic; kept unsupported joins and subsidy calculations unavailable.
- Preserved source-file values and did not expose PNU in the comparison view.

**KO**

- 두 CSV 자료를 분리해 검색·필터링·상세 조회할 수 있는 브라우저 기반 프로토타입을 구현했습니다.
- 출처 링크와 기준일 안내, 상세 보기, 결측값 처리, 빈 결과·오류 상태 안내를 제공하도록 구성했습니다.
- 자료별 과거 통계와 화면 내 연결성 진단을 제공하고, 근거가 없는 조인과 보조금 산정은 제공하지 않습니다.
- 원자료 값은 보존하고 비교 화면에 PNU를 노출하지 않습니다.

## Officially verified vs. unavailable / 공식 확인 및 미확인 사항

### Officially verified / 공식 출처에서 확인된 사항

- **EN:** Provider agency is the Korea Forest Service; portal item identifiers are 15093771 and 15120694. The portal pages list registration/update metadata and the field schemas. The project item lists registration 2021-10-28 and update 2025-11-20; the species item lists registration 2023-08-28 and update 2026-09-04.
- **KO:** 제공기관은 산림청이며 공공데이터포털 식별자는 각각 15093771, 15120694입니다. 포털에서 등록·수정 메타데이터와 필드 스키마를 확인했습니다. 산림사업 자료는 등록 2021-10-28·수정 2025-11-20, 사업수종 자료는 등록 2023-08-28·수정 2026-09-04로 표시됩니다.

### Unavailable or unverified / 미제공 또는 미확인

- **EN:** No official join-key relationship, codebook for numeric classification codes, project-year field in the species CSV, per-record retrieval date, or verified nationwide representativeness.
- **KO:** 공식 조인 키 관계, 숫자형 분류코드 코드표, 수종자료의 레코드별 사업년도, 파일별 실제 다운로드일, 전국 대표성은 확인되지 않았습니다.
- **EN:** Neither CSV includes official subsidy rates, unit costs, funding shares, annual subsidy amounts, or current eligibility rules. The prototype does not estimate them.
- **KO:** 두 CSV에는 공식 보조율·단가·재원 분담률·연간 보조금·당해연도 자격 기준이 없습니다. 프로토타입은 이를 추정하지 않습니다.

## Limitations and future priorities / 한계 및 향후 개발 우선순위

1. **Temporal mismatch / 시점 불일치:** Phase 5.2 removed the 2025 snapshot as a project-year option and filters project rows strictly by `사업년도`. The species file still has no per-record year, so a same-year comparison remains unavailable.  
   Phase 5.2에서 2025 스냅샷을 산림사업 연도 선택지에서 분리하고 `사업년도`로 산림사업 행을 엄격히 필터링합니다. 사업수종 파일에는 레코드별 사업년도가 없어 동일 연도 비교는 여전히 불가합니다.
2. **Heuristic region matching / 지역명 추정 매칭:** Project-history counts use municipality substrings in agency or project-name text, not an authoritative normalized region key.  
   산림사업 이력 수는 공식 지역 키가 아니라 발주기관명·사업명 문자열의 지자체명 포함 여부로 집계됩니다.
3. **Duplicates and missingness / 중복 및 결측:** Resolve the meaning of 27 exact duplicate project rows with the data owner; do not remove them automatically. Disclose 4,844 blank project cells.  
   완전 동일한 산림사업 행 초과분 27개의 의미를 제공기관에 확인해야 하며 자동 삭제하지 않아야 합니다. 산림사업 자료의 빈 셀 4,844개도 함께 고지해야 합니다.
4. **Definitions / 필드 정의:** Obtain codebooks, area units for project-area fields, and a definition/counting rule for `추진본수` before interpreting categories or derived ratios.  
   코드표, 산림사업 면적 필드의 단위, `추진본수`의 정의·산정 규칙을 확보한 뒤에만 분류·비율을 해석해야 합니다.
5. **Validated linkage / 검증된 연결:** Keep datasets independent unless the Forest Service confirms the relationship between project identifiers and a reproducible overlap is found.  
   산림청이 사업번호 관계를 확인하고 재현 가능한 공통 값이 검증되기 전까지 두 자료는 독립적으로 다뤄야 합니다.
6. **Financial data / 재정 정보:** Add subsidy or eligibility features only from current, official, region/program-specific sources with effective dates and traceable provenance.  
   보조금·자격 기능은 적용일과 출처 추적 정보가 있는 최신 공식 지역·사업별 자료를 확보한 뒤에만 추가해야 합니다.

## Conclusion / 결론

**EN** — The prototype demonstrates transparent exploration of two real Forest Service datasets and verifies a regional species-data summary. It supports historical data navigation, not project-level linkage, current-year advice, subsidy estimation, or causal claims about forestry outcomes.

**KO** — 본 프로토타입은 산림청 공개자료 2종의 투명한 탐색과 지역별 사업수종 자료 요약을 보여줍니다. 과거 데이터 탐색을 지원하지만, 사업 단위 연계·당해연도 안내·보조금 추정·산림사업 성과의 인과적 판단을 제공하지 않습니다.

## Sources / 출처

- Korea Forest Service, **Private-Forest Project Information**, Data.go.kr item 15093771: <https://www.data.go.kr/data/15093771/fileData.do>
- Korea Forest Service, **Private-Forest Project Species Information**, Data.go.kr item 15120694: <https://www.data.go.kr/data/15120694/fileData.do>
- Local snapshot filenames: `02_산림청_사유림산림사업정보_20211021_2.csv`; `01_산림청_사유림업무지원_사업수종_20250821_2.csv`.
- Audit record: [`PHASE_5_1_DATA_AUDIT_REPORT.md`](./PHASE_5_1_DATA_AUDIT_REPORT.md).
