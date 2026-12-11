import { decodeCsv, parseCsv } from "./csv-reader.mjs";

export const CHART_COLORS = ["#253616", "#516440", "#b45309", "#596150", "#83976f"];

export const OFFICIAL_PORTALS = [
  {
    id: "data-projects",
    name: "공공데이터포털 · 산림청 사유림산림사업정보 (ID 15093771)",
    url: "https://www.data.go.kr/data/15093771/fileData.do",
    note: "로컬 파일 기준일 2021-10-21 · 2013~2017년 사업 11,554건",
  },
  {
    id: "data-species",
    name: "공공데이터포털 · 산림청 사유림업무지원 사업수종 (ID 15120694)",
    url: "https://www.data.go.kr/data/15120694/fileData.do",
    note: "로컬 파일 기준일 2025-08-21 · 11개 기관 859건",
  },
  {
    id: "kfs",
    name: "산림청 공식 홈페이지 (정책·사업 지침)",
    url: "https://www.forest.go.kr",
    note: "조림·숲가꾸기·산림병해충방제 연도별 시행지침 확인",
  },
  {
    id: "subsidy24",
    name: "정부24 보조금24 (개인 맞춤형 보조사업 조회)",
    url: "https://www.gov.kr",
    note: "지자체별 지원 비율·신청 기간·자격 요건 공식 확인",
  },
  {
    id: "foco",
    name: "산림청 임업-in 통합포털 (임업경영체·산림경영계획)",
    url: "https://www.foco.go.kr",
    note: "임업경영체 등록 및 산림경영 지원 안내",
  },
  {
    id: "kofpi",
    name: "한국임업진흥원 임업정보다드림 (필지별 임상·입지 조회)",
    url: "https://www.kofpi.or.kr",
    note: "지번별 임상도·토양·산사태위험등급 열람",
  },
];

export const API_STATUS = {
  gisParcelApi: {
    label: "산림공간정보(임상도·산림입지토양도·연속지적도) API",
    available: false,
    reason: "공간정보 DB(PostGIS) 및 VWorld/산림공간정보 API가 연결되지 않았습니다.",
  },
  recommendationApi: {
    label: "AI 맞춤형 추천 · 적격성 판정 API",
    available: false,
    reason: "연도별 법정 자격 기준 및 공간 임상 데이터가 없어 자동 적격성·AI 추천 점수를 산출할 수 없습니다.",
  },
  subsidyApi: {
    label: "보조금24 · 지자체별 지원 단가 API",
    available: false,
    reason: "로컬 CSV에는 ha당 보조 단가 및 국고·지방비·자부담 비율 데이터가 포함되어 있지 않습니다.",
  },
  guidelineApi: {
    label: "지자체 공고 · 신청 기간 · 담당부서 API",
    available: false,
    reason: "시·군·구별 당해연도 신청 기간, 구비서류 및 담당부서 연락처 데이터가 연결되지 않았습니다.",
  },
};

export const PROGRAM_KEYWORDS = [
  { id: "all", label: "전체 산림사업", keywords: [] },
  { id: "afforestation", label: "조림사업 (조림)", keywords: ["조림사업", "조림"] },
  { id: "tending_young", label: "조림지가꾸기 · 풀베기 · 덩굴제거", keywords: ["조림지", "풀베기", "덩굴"] },
  { id: "forest_care", label: "숲가꾸기 (어린나무 · 큰나무 · 공익)", keywords: ["숲가꾸기", "어린나무", "큰나무", "솎아베기", "가지치기"] },
  { id: "pest_control", label: "산림병해충 방제", keywords: ["병해충", "재선충", "방제"] },
];

export const DATASETS = {
  projects: {
    id: "projects",
    label: "산림사업 정보",
    file: "../data/02_산림청_사유림산림사업정보_20211021_2.csv",
    filename: "02_산림청_사유림산림사업정보_20211021_2.csv",
    referenceDate: "2021-10-21",
    sourceUrl: "https://www.data.go.kr/data/15093771/fileData.do",
    sourceLabel: "산림청_사유림산림사업정보",
    searchPlaceholder: "사업명, 발주기관명, 사업년도, 설계·감리업체명, 사업번호 검색",
    primaryFilter: { field: "사업년도", label: "사업년도", allLabel: "전체 연도", sort: "descNumeric" },
    secondaryFilter: { field: "발주기관명", label: "발주기관명", allLabel: "전체 발주기관", sort: "ko" },
    presets: [
      { label: "전체 자료", primary: "", secondary: "", query: "" },
      { label: "2017년 전체", primary: "2017", secondary: "", query: "" },
      { label: "2017년 · 조림지", primary: "2017", secondary: "", query: "조림지" },
      { label: "2016년 전체", primary: "2016", secondary: "", query: "" },
    ],
    headers: [
      "설계업체명",
      "감리업체명",
      "재원구분",
      "발주구분",
      "산림인허가번호",
      "최초작성일시",
      "최종수정일시",
      "발주기관명",
      "사업차수",
      "사유림산림사업번호",
      "산림사업자료유형구분코드",
      "사업구분",
      "사업년도",
      "사업명",
      "계획면적",
      "사업면적",
    ],
    searchFields: [
      "사업명",
      "발주기관명",
      "사업년도",
      "설계업체명",
      "감리업체명",
      "사유림산림사업번호",
    ],
    displayFields: ["사업년도", "사업명", "발주기관명", "계획면적", "사업면적"],
    numericFields: new Set(["계획면적", "사업면적"]),
    detailFields: [
      "설계업체명",
      "감리업체명",
      "산림인허가번호",
      "최초작성일시",
      "최종수정일시",
      "발주기관명",
      "사업차수",
      "사유림산림사업번호",
      "사업년도",
      "사업명",
      "계획면적",
      "사업면적",
    ],
    chartTitle: "사업년도별 비중",
    chartSubtitle: "조회된 산림사업 원자료의 사업년도 분포",
    chartTag: "연도 분포",
    tableTitle: "산림사업 원자료 목록",
  },
  species: {
    id: "species",
    label: "사업수종 정보",
    file: "../data/01_산림청_사유림업무지원_사업수종_20250821_2.csv",
    filename: "01_산림청_사유림업무지원_사업수종_20250821_2.csv",
    referenceDate: "2025-08-21",
    sourceUrl: "https://www.data.go.kr/data/15120694/fileData.do",
    sourceLabel: "산림청_사유림업무지원 사업수종",
    searchPlaceholder: "기관명, 용역구분명, 수종명, 묘령 검색",
    primaryFilter: { field: "기관명", label: "기관명", allLabel: "전체 기관", sort: "ko" },
    secondaryFilter: { field: "수종명", label: "수종명", allLabel: "전체 수종", sort: "ko" },
    presets: [
      { label: "전체 기관 · 전체 수종", primary: "", secondary: "", query: "" },
      { label: "장수군 · 소나무", primary: "전북특별자치도 장수군", secondary: "소나무", query: "" },
      { label: "합천군 · 편백", primary: "경상남도 합천군", secondary: "편백", query: "" },
      { label: "신안군 · 황칠나무", primary: "전라남도 신안군", secondary: "황칠나무", query: "" },
      { label: "화성시 · 전체 수종", primary: "경기도 화성시", secondary: "", query: "" },
    ],
    headers: [
      "기관명",
      "사유림사업번호",
      "용역구분명",
      "필지고유번호(PNU)",
      "수종명",
      "묘령",
      "수종일련번호",
      "조성사업수종정보이력순번",
      "계획면적(제곱미터)",
      "추진본수",
    ],
    searchFields: ["기관명", "용역구분명", "수종명", "묘령"],
    displayFields: [
      "기관명",
      "용역구분명",
      "수종명",
      "묘령",
      "계획면적(제곱미터)",
      "추진본수",
    ],
    numericFields: new Set(["계획면적(제곱미터)", "추진본수"]),
    detailFields: [
      "기관명",
      "사유림사업번호",
      "용역구분명",
      "수종명",
      "묘령",
      "수종일련번호",
      "조성사업수종정보이력순번",
      "계획면적(제곱미터)",
      "추진본수",
    ],
    chartTitle: "용역구분별 비중",
    chartSubtitle: "조회된 사업수종 원자료의 용역구분 분포",
    chartTag: "용역 분포",
    tableTitle: "사업수종 원자료 목록",
  },
};

export const datasetStates = Object.fromEntries(
  Object.keys(DATASETS).map((id) => [
    id,
    { status: "idle", records: [], error: "", loadPromise: null },
  ]),
);

export function formatNumber(value) {
  return Number(value).toLocaleString("ko-KR");
}

export function sortOptions(values, mode) {
  if (mode === "descNumeric") {
    return [...values].sort((a, b) => Number(b) - Number(a));
  }
  return [...values].sort((a, b) => a.localeCompare(b, "ko-KR"));
}

export function extractMunicipalityKeyword(fullAgencyName) {
  if (!fullAgencyName) return "";
  const tokens = fullAgencyName.trim().split(/\s+/);
  const last = tokens[tokens.length - 1] || "";
  return last.replace(/청$/, "");
}

export function matchesProgramCategory(projectName, categoryId) {
  if (!categoryId || categoryId === "all") return true;
  const cat = PROGRAM_KEYWORDS.find((item) => item.id === categoryId);
  if (!cat || cat.keywords.length === 0) return true;
  const text = (projectName ?? "").toLocaleLowerCase("ko-KR");
  return cat.keywords.some((kw) => text.includes(kw.toLocaleLowerCase("ko-KR")));
}

export function analyzeDatasetLinkage(projects, species) {
  const projectIds = new Set(
    projects.map((record) => record["사유림산림사업번호"]).filter(Boolean),
  );
  const speciesIds = new Set(
    species.map((record) => record["사유림사업번호"]).filter(Boolean),
  );
  const sharedIds = new Set([...projectIds].filter((id) => speciesIds.has(id)));

  return {
    projectUniqueIds: projectIds.size,
    speciesUniqueIds: speciesIds.size,
    sharedIds: sharedIds.size,
    matchedProjectRows: projects.filter((record) =>
      sharedIds.has(record["사유림산림사업번호"]),
    ).length,
    matchedSpeciesRows: species.filter((record) =>
      sharedIds.has(record["사유림사업번호"]),
    ).length,
  };
}

export function filterProjectsByYear(projects, year = "") {
  if (!year) return projects;
  return projects.filter((record) => record["사업년도"] === String(year));
}

function sumNumericField(records, field) {
  if (records.length === 0) return null;

  let total = 0;
  for (const record of records) {
    const rawValue = record[field];
    if (rawValue === null || rawValue === undefined || String(rawValue).trim() === "") {
      return null;
    }

    const value = Number(rawValue);
    if (!Number.isFinite(value)) return null;
    total += value;
  }
  return total;
}

export function summarizeSpeciesRecords(records) {
  return {
    sourceRows: records.length,
    plannedAreaSqm: sumNumericField(records, "계획면적(제곱미터)"),
    progressCount: sumNumericField(records, "추진본수"),
  };
}

export function aggregateSpeciesRecords(records) {
  const grouped = new Map();

  for (const record of records) {
    const region = record["기관명"] ?? "";
    const species = record["수종명"] ?? "";
    const service = record["용역구분명"] ?? "";
    const key = JSON.stringify([region, species, service]);
    const group = grouped.get(key) ?? { region, species, service, records: [] };
    group.records.push(record);
    grouped.set(key, group);
  }

  return [...grouped.values()].map(({ region, species, service, records: groupRecords }) => ({
    region,
    species,
    service,
    ...summarizeSpeciesRecords(groupRecords),
  }));
}

export async function loadDataset(id) {
  const dataset = DATASETS[id];
  const state = datasetStates[id];

  if (state.status === "loaded") {
    return state.records;
  }
  if (state.loadPromise) {
    return state.loadPromise;
  }

  state.status = "loading";
  state.error = "";
  state.loadPromise = (async () => {
    const response = await fetch(new URL(dataset.file, import.meta.url));
    if (!response.ok) {
      throw new Error(`파일 요청 실패 (HTTP ${response.status}).`);
    }

    const content = decodeCsv(await response.arrayBuffer());
    const { headers, records } = parseCsv(content);
    if (
      headers.length !== dataset.headers.length ||
      headers.some((header, index) => header !== dataset.headers[index])
    ) {
      throw new Error("CSV 헤더가 확인된 데이터 사전과 일치하지 않습니다.");
    }

    state.records = records.map((values) =>
      Object.fromEntries(headers.map((header, index) => [header, values[index]])),
    );
    state.status = "loaded";
    return state.records;
  })()
    .catch((error) => {
      state.status = "error";
      state.error = error.message;
      throw error;
    })
    .finally(() => {
      state.loadPromise = null;
    });

  return state.loadPromise;
}

export async function loadBothDatasets() {
  await Promise.all([loadDataset("species"), loadDataset("projects")]);
  return {
    species: datasetStates.species.records,
    projects: datasetStates.projects.records,
  };
}
