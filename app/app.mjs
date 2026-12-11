import {
  CHART_COLORS,
  DATASETS,
  datasetStates,
  formatNumber,
  loadDataset,
  sortOptions,
} from "./data-service.mjs";
import {
  createCompareScreen,
  createGuideScreen,
  createRecommendScreen,
} from "./screens.mjs";

const PAGE_SIZE = 25;

const nav = document.querySelector("#dataset-nav");
const suiteView = document.querySelector("#suite-view");
const explorerView = document.querySelector("#explorer-view");
const explorerFilterBar = document.querySelector("#explorer-filter-bar");

const searchInput = document.querySelector("#search-input");
const primarySelect = document.querySelector("#primary-filter");
const primaryLabel = document.querySelector("#primary-filter-label");
const secondarySelect = document.querySelector("#secondary-filter");
const secondaryLabel = document.querySelector("#secondary-filter-label");
const applyButton = document.querySelector("#apply-filters");
const clearButton = document.querySelector("#clear-filters");
const presetRow = document.querySelector("#preset-row");

const sourceLink = document.querySelector("#source-link");
const referenceDate = document.querySelector("#reference-date");
const datasetFileBadge = document.querySelector("#dataset-file-badge");
const statusBanner = document.querySelector("#status-banner");
const statusText = document.querySelector("#status-text");
const retryLoadButton = document.querySelector("#retry-load");

const kpiSection = document.querySelector("#kpi-section");
const workspaceSplit = document.querySelector("#workspace-split");
const kpi1Title = document.querySelector("#kpi-1-title");
const kpi1Value = document.querySelector("#kpi-1-value");
const kpi1Unit = document.querySelector("#kpi-1-unit");
const kpi1Sub = document.querySelector("#kpi-1-sub");
const kpi2Title = document.querySelector("#kpi-2-title");
const kpi2Value = document.querySelector("#kpi-2-value");
const kpi2Unit = document.querySelector("#kpi-2-unit");
const kpi2Extra = document.querySelector("#kpi-2-extra");
const kpi2Sub = document.querySelector("#kpi-2-sub");
const kpi3Title = document.querySelector("#kpi-3-title");
const kpi3Value = document.querySelector("#kpi-3-value");
const kpi3Unit = document.querySelector("#kpi-3-unit");
const kpi3Sub = document.querySelector("#kpi-3-sub");

const chartTitle = document.querySelector("#chart-title");
const chartSubtitle = document.querySelector("#chart-subtitle");
const chartTag = document.querySelector("#chart-tag");
const donutSegments = document.querySelector("#donut-segments");
const donutCenterCount = document.querySelector("#donut-center-count");
const breakdownList = document.querySelector("#chart-breakdown-list");

const tableTitle = document.querySelector("#table-title");
const resultsSummary = document.querySelector("#results-summary");
const resultsTable = document.querySelector("#results-table");
const resultsHead = resultsTable.querySelector("thead");
const resultsBody = resultsTable.querySelector("tbody");
const emptyState = document.querySelector("#empty-state");
const emptyResetButton = document.querySelector("#empty-reset");
const previousButton = document.querySelector("#previous-page");
const nextButton = document.querySelector("#next-page");
const pageMessage = document.querySelector("#page-message");

const detailsPanel = document.querySelector("#details-panel");
const detailsTitle = document.querySelector("#details-title");
const detailsSourceInfo = document.querySelector("#details-source-info");
const detailsBody = document.querySelector("#details-body");
const closeDetailsButton = document.querySelector("#close-details");

const screens = {
  recommend: createRecommendScreen(suiteView),
  guide: createGuideScreen(suiteView),
  compare: createCompareScreen(suiteView),
};

let activeView = "recommend";
let activeDatasetId = "projects";
let activePage = 1;
let selectedRowRef = null;
let searchTimer = null;

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusBanner.classList.toggle("is-error", isError);
  statusBanner.setAttribute("role", isError ? "alert" : "status");
  retryLoadButton.hidden = !isError;
}

function setDataVisibility(visible) {
  kpiSection.hidden = !visible;
  workspaceSplit.hidden = !visible;
}

function currentDataset() {
  return DATASETS[activeDatasetId];
}

function currentState() {
  return datasetStates[activeDatasetId];
}

function closeDetails() {
  detailsPanel.hidden = true;
  selectedRowRef = null;
}

function resetFilterDropdownHeaders() {
  const dataset = currentDataset();
  primaryLabel.textContent = dataset.primaryFilter.label;
  primarySelect.replaceChildren(new Option(dataset.primaryFilter.allLabel, ""));
  secondaryLabel.textContent = dataset.secondaryFilter.label;
  secondarySelect.replaceChildren(new Option(dataset.secondaryFilter.allLabel, ""));
}

function populateFilterOptions() {
  const dataset = currentDataset();
  const records = currentState().records;

  const populate = (selectEl, labelEl, config) => {
    labelEl.textContent = config.label;
    selectEl.replaceChildren(new Option(config.allLabel, ""));
    const uniqueValues = sortOptions(
      new Set(records.map((r) => r[config.field]).filter((v) => v !== "")),
      config.sort,
    );
    for (const value of uniqueValues) {
      selectEl.add(new Option(value, value));
    }
  };

  populate(primarySelect, primaryLabel, dataset.primaryFilter);
  populate(secondarySelect, secondaryLabel, dataset.secondaryFilter);
}

function renderPresets() {
  const dataset = currentDataset();
  const currentPrimary = primarySelect.value;
  const currentSecondary = secondarySelect.value;
  const currentQuery = searchInput.value.trim();

  presetRow.replaceChildren();
  const label = document.createElement("span");
  label.className = "field-label";
  label.textContent = "빠른 조합:";
  presetRow.append(label);

  for (const preset of dataset.presets) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-chip";
    const isActive =
      currentPrimary === preset.primary &&
      currentSecondary === preset.secondary &&
      currentQuery === preset.query;
    btn.setAttribute("aria-pressed", String(isActive));
    btn.textContent = preset.label;
    btn.addEventListener("click", () => {
      primarySelect.value = preset.primary;
      secondarySelect.value = preset.secondary;
      searchInput.value = preset.query;
      activePage = 1;
      closeDetails();
      renderLoadedView();
    });
    presetRow.append(btn);
  }
}

function filteredRecords() {
  const dataset = currentDataset();
  const query = searchInput.value.trim().toLocaleLowerCase("ko-KR");
  const primaryValue = primarySelect.value;
  const secondaryValue = secondarySelect.value;

  return currentState().records.filter((record) => {
    const matchesText =
      query.length === 0 ||
      dataset.searchFields.some((field) =>
        (record[field] ?? "").toLocaleLowerCase("ko-KR").includes(query),
      );
    const matchesPrimary =
      primaryValue === "" || record[dataset.primaryFilter.field] === primaryValue;
    const matchesSecondary =
      secondaryValue === "" || record[dataset.secondaryFilter.field] === secondaryValue;
    return matchesText && matchesPrimary && matchesSecondary;
  });
}

function renderKpis(records) {
  const dataset = currentDataset();
  const totalLoaded = currentState().records.length;

  if (dataset.id === "projects") {
    const missingAgencyCount = records.filter((r) => r["발주기관명"] === "").length;
    const missingAreaCount = records.filter((r) => r["사업면적"] === "").length;
    const nonZeroAreaRecords = records.filter((r) => {
      const n = Number(r["사업면적"]);
      return r["사업면적"] !== "" && Number.isFinite(n) && n > 0;
    });
    const totalAreaRaw = nonZeroAreaRecords.reduce((sum, r) => sum + Number(r["사업면적"]), 0);

    const yearCounts = new Map();
    for (const r of records) {
      const y = r["사업년도"] || "정보 없음";
      yearCounts.set(y, (yearCounts.get(y) ?? 0) + 1);
    }
    const topYear = [...yearCounts.entries()].sort((a, b) => b[1] - a[1])[0];

    kpi1Title.textContent = "조회된 산림사업 수";
    kpi1Value.textContent = formatNumber(records.length);
    kpi1Unit.textContent = "건";
    kpi1Sub.textContent = `전체 ${formatNumber(totalLoaded)}건 중 · 발주기관명 누락 ${formatNumber(missingAgencyCount)}건`;

    kpi2Title.textContent = "사업면적 입력 합계 (원본 수치)";
    kpi2Value.textContent = formatNumber(totalAreaRaw);
    kpi2Unit.textContent = "";
    kpi2Extra.textContent = "";
    kpi2Sub.textContent = `0 초과 입력 ${formatNumber(nonZeroAreaRecords.length)}건 · 사업면적 누락 ${formatNumber(missingAreaCount)}건`;

    kpi3Title.textContent = "최다 분포 사업년도";
    if (topYear) {
      const pct = ((topYear[1] / records.length) * 100).toFixed(1);
      kpi3Value.textContent = formatNumber(topYear[1]);
      kpi3Unit.textContent = "건";
      kpi3Sub.textContent = `${topYear[0]}년 비중 ${pct}% (계획면적은 원본 전건 0)`;
    } else {
      kpi3Value.textContent = "0";
      kpi3Unit.textContent = "건";
      kpi3Sub.textContent = "조회된 사업이 없습니다";
    }
  } else {
    const serviceCounts = new Map();
    let totalSqm = 0;
    let totalTrees = 0;
    const speciesCounts = new Map();

    for (const r of records) {
      const svc = r["용역구분명"] || "정보 없음";
      serviceCounts.set(svc, (serviceCounts.get(svc) ?? 0) + 1);
      const area = Number(r["계획면적(제곱미터)"]);
      if (Number.isFinite(area)) totalSqm += area;
      const trees = Number(r["추진본수"]);
      if (Number.isFinite(trees)) totalTrees += trees;
      const sp = r["수종명"] || "정보 없음";
      speciesCounts.set(sp, (speciesCounts.get(sp) ?? 0) + 1);
    }

    const totalHa = totalSqm / 10000;
    const avgHa = records.length > 0 ? totalHa / records.length : 0;
    const topSpecies = [...speciesCounts.entries()].sort((a, b) => b[1] - a[1])[0];

    kpi1Title.textContent = "조회된 사업수종 이력";
    kpi1Value.textContent = formatNumber(records.length);
    kpi1Unit.textContent = "건";
    kpi1Sub.textContent = `실시설계 ${formatNumber(serviceCounts.get("실시설계") ?? 0)}건 · 시공 ${formatNumber(serviceCounts.get("시공") ?? 0)}건 · 감리 ${formatNumber(serviceCounts.get("감리") ?? 0)}건`;

    kpi2Title.textContent = "계획면적 합계 요약";
    kpi2Value.textContent = totalHa.toFixed(2);
    kpi2Unit.textContent = "ha";
    kpi2Extra.textContent = `(${formatNumber(totalSqm)}㎡)`;
    kpi2Sub.textContent =
      records.length > 0
        ? `건당 평균 계획면적 ${avgHa.toFixed(2)}ha`
        : "조회된 이력이 없습니다";

    kpi3Title.textContent = "총 추진본수 및 최다 수종";
    kpi3Value.textContent = formatNumber(totalTrees);
    kpi3Unit.textContent = "본";
    if (topSpecies) {
      const pct = ((topSpecies[1] / records.length) * 100).toFixed(1);
      kpi3Sub.textContent = `최다 분포 수종: ${topSpecies[0]} (${pct}%)`;
    } else {
      kpi3Sub.textContent = "최다 분포 수종: 해당 없음";
    }
  }
}

function renderChart(records) {
  const dataset = currentDataset();
  chartTitle.textContent = dataset.chartTitle;
  chartSubtitle.textContent = dataset.chartSubtitle;
  chartTag.textContent = dataset.chartTag;
  donutCenterCount.textContent = formatNumber(records.length);

  donutSegments.replaceChildren();
  breakdownList.replaceChildren();

  if (records.length === 0) {
    const emptyNote = document.createElement("p");
    emptyNote.className = "panel-subtitle";
    emptyNote.textContent = "표시할 분포 데이터가 없습니다.";
    breakdownList.append(emptyNote);
    return;
  }

  const groupField = dataset.id === "projects" ? "사업년도" : "용역구분명";
  const counts = new Map();
  for (const r of records) {
    const key = r[groupField] === "" ? "정보 없음" : r[groupField];
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  entries.forEach(([label, count], index) => {
    const color = CHART_COLORS[index % CHART_COLORS.length];
    const pct = (count / records.length) * 100;
    const segLen = (count / records.length) * circumference;

    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", "80");
    circle.setAttribute("cy", "80");
    circle.setAttribute("r", String(radius));
    circle.setAttribute("fill", "none");
    circle.setAttribute("stroke", color);
    circle.setAttribute("stroke-width", "22");
    circle.setAttribute("stroke-dasharray", `${segLen.toFixed(2)} ${circumference.toFixed(2)}`);
    circle.setAttribute("stroke-dashoffset", (-offset).toFixed(2));
    donutSegments.append(circle);
    offset += segLen;

    const item = document.createElement("div");
    item.className = "breakdown-item";

    const row = document.createElement("div");
    row.className = "breakdown-row";

    const labelWrap = document.createElement("span");
    labelWrap.className = "breakdown-label";
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.backgroundColor = color;
    const text = document.createElement("span");
    text.textContent = dataset.id === "projects" && label !== "정보 없음" ? `${label}년` : label;
    labelWrap.append(swatch, text);

    const metric = document.createElement("span");
    metric.className = "mono tabular-nums";
    metric.textContent = `${formatNumber(count)}건 (${pct.toFixed(1)}%)`;

    row.append(labelWrap, metric);

    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.backgroundColor = color;
    fill.style.width = `${pct.toFixed(1)}%`;
    track.append(fill);

    item.append(row, track);
    breakdownList.append(item);
  });
}

function makeCell(value, isNumeric = false) {
  const cell = document.createElement("td");
  if (isNumeric) cell.className = "is-numeric";
  if (value === "") {
    cell.textContent = "정보 없음";
    cell.classList.add("missing-value");
  } else {
    cell.textContent = value;
  }
  return cell;
}

function showDetails(record) {
  const dataset = currentDataset();
  selectedRowRef = record;
  detailsTitle.textContent = `${dataset.label} 상세 정보`;
  detailsSourceInfo.textContent =
    `${dataset.sourceLabel} · 파일명 기준일 ${dataset.referenceDate} · 최신 현황을 보장하지 않습니다.`;
  detailsBody.replaceChildren();

  for (const field of dataset.detailFields) {
    const item = document.createElement("div");
    item.className = "detail-item";
    const term = document.createElement("dt");
    term.textContent = field;
    const value = document.createElement("dd");
    value.textContent = record[field] === "" ? "정보 없음" : record[field];
    item.append(term, value);
    detailsBody.append(item);
  }

  detailsPanel.hidden = false;
  renderTableOnly();
  closeDetailsButton.focus();
}

function renderTableOnly() {
  const dataset = currentDataset();
  const records = filteredRecords();
  const pageCount = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  activePage = Math.min(activePage, pageCount);
  const pageStart = (activePage - 1) * PAGE_SIZE;
  const pageRecords = records.slice(pageStart, pageStart + PAGE_SIZE);

  tableTitle.textContent = dataset.tableTitle;
  resultsSummary.textContent =
    records.length === 0
      ? "검색 결과 0건"
      : `검색 결과 ${formatNumber(records.length)}건`;

  resultsBody.replaceChildren();
  emptyState.hidden = records.length > 0;
  resultsTable.hidden = records.length === 0;

  for (const record of pageRecords) {
    const row = document.createElement("tr");
    if (record === selectedRowRef) row.classList.add("is-selected");

    for (const field of dataset.displayFields) {
      const raw = record[field] ?? "";
      const isNum = dataset.numericFields.has(field);
      if (field === "용역구분명" && raw !== "") {
        const cell = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = raw === "시공" ? "tag tag-accent" : "tag tag-secondary";
        badge.textContent = raw;
        cell.append(badge);
        row.append(cell);
      } else if (field === "계획면적(제곱미터)" && raw !== "" && Number.isFinite(Number(raw))) {
        const cell = document.createElement("td");
        cell.className = "is-numeric";
        const ha = (Number(raw) / 10000).toFixed(2);
        const primary = document.createElement("span");
        primary.className = "cell-primary mono";
        primary.textContent = `${ha}ha`;
        const secondary = document.createElement("span");
        secondary.className = "cell-secondary";
        secondary.textContent = `${formatNumber(raw)}㎡`;
        cell.append(primary, secondary);
        row.append(cell);
      } else if (isNum && raw !== "" && Number.isFinite(Number(raw))) {
        const suffix = field === "추진본수" ? "본" : "";
        row.append(makeCell(`${formatNumber(raw)}${suffix}`, true));
      } else {
        row.append(makeCell(raw, isNum));
      }
    }

    const actionCell = document.createElement("td");
    const detailButton = document.createElement("button");
    detailButton.type = "button";
    detailButton.className = "btn btn-secondary btn-sm";
    detailButton.textContent = "상세 보기";
    detailButton.addEventListener("click", () => showDetails(record));
    actionCell.append(detailButton);
    row.append(actionCell);
    resultsBody.append(row);
  }

  pageMessage.textContent =
    records.length === 0 ? "0 / 0 페이지" : `${activePage} / ${pageCount} 페이지`;
  previousButton.disabled = records.length === 0 || activePage <= 1;
  nextButton.disabled = records.length === 0 || activePage >= pageCount;
}

function renderTableHead() {
  const dataset = currentDataset();
  const headRow = document.createElement("tr");
  for (const field of dataset.displayFields) {
    const heading = document.createElement("th");
    heading.scope = "col";
    if (dataset.numericFields.has(field)) heading.className = "is-numeric";
    heading.textContent = field;
    headRow.append(heading);
  }
  const actionHeading = document.createElement("th");
  actionHeading.scope = "col";
  actionHeading.textContent = "상세";
  headRow.append(actionHeading);
  resultsHead.replaceChildren(headRow);
}

function renderDatasetMetadata() {
  const dataset = currentDataset();
  sourceLink.href = dataset.sourceUrl;
  sourceLink.textContent = dataset.sourceLabel;
  referenceDate.textContent = `파일명 기준일 ${dataset.referenceDate} · 최신 현황을 보장하지 않습니다.`;
  datasetFileBadge.textContent = dataset.filename;
  searchInput.placeholder = dataset.searchPlaceholder;
  resetFilterDropdownHeaders();
  renderTableHead();
}

function renderLoadedView() {
  const records = filteredRecords();
  setDataVisibility(true);
  renderPresets();
  renderKpis(records);
  renderChart(records);
  renderTableOnly();
}

function resetFilters() {
  searchInput.value = "";
  primarySelect.value = "";
  secondarySelect.value = "";
  activePage = 1;
  closeDetails();
  if (currentState().status === "loaded") {
    renderLoadedView();
    searchInput.focus();
  }
}

async function activateDataset(id) {
  activeDatasetId = id;
  activePage = 1;
  searchInput.value = "";
  closeDetails();

  renderDatasetMetadata();
  renderPresets();

  const state = currentState();
  if (state.status === "loaded") {
    populateFilterOptions();
    renderLoadedView();
    setStatus(`${currentDataset().label} ${formatNumber(state.records.length)}행을 불러왔습니다.`);
    return;
  }

  setDataVisibility(false);
  resultsBody.replaceChildren();
  resultsSummary.textContent = "불러오는 중";
  pageMessage.textContent = "—";
  previousButton.disabled = true;
  nextButton.disabled = true;
  setStatus(`${currentDataset().label} 불러오는 중...`);

  try {
    await loadDataset(id);
    if (activeView !== id) return;
    populateFilterOptions();
    renderLoadedView();
    setStatus(`${currentDataset().label} ${formatNumber(currentState().records.length)}행을 불러왔습니다.`);
  } catch (error) {
    if (activeView !== id) return;
    setDataVisibility(false);
    closeDetails();
    setStatus(
      `${currentDataset().filename}을(를) 불러오지 못했습니다: ${error.message}`,
      true,
    );
  }
}

async function activateView(viewId) {
  activeView = viewId;
  for (const button of nav.querySelectorAll("[data-view]")) {
    button.setAttribute("aria-pressed", String(button.dataset.view === viewId));
  }

  const isExplorer = viewId === "projects" || viewId === "species";
  suiteView.hidden = isExplorer;
  explorerView.hidden = !isExplorer;
  explorerFilterBar.hidden = !isExplorer;

  if (isExplorer) {
    await activateDataset(viewId);
  } else {
    await screens[viewId].render();
  }
}

nav.addEventListener("click", (event) => {
  const button = event.target.closest("[data-view]");
  if (button) {
    activateView(button.dataset.view);
  }
});

searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    activePage = 1;
    closeDetails();
    if (currentState().status === "loaded") {
      renderLoadedView();
    }
  }, 150);
});

primarySelect.addEventListener("change", () => {
  activePage = 1;
  closeDetails();
  if (currentState().status === "loaded") renderLoadedView();
});

secondarySelect.addEventListener("change", () => {
  activePage = 1;
  closeDetails();
  if (currentState().status === "loaded") renderLoadedView();
});

applyButton.addEventListener("click", () => {
  clearTimeout(searchTimer);
  activePage = 1;
  closeDetails();
  if (currentState().status === "loaded") renderLoadedView();
});

clearButton.addEventListener("click", resetFilters);
emptyResetButton.addEventListener("click", resetFilters);

retryLoadButton.addEventListener("click", () => {
  const state = currentState();
  state.status = "idle";
  state.error = "";
  activateDataset(activeDatasetId);
});

previousButton.addEventListener("click", () => {
  activePage -= 1;
  closeDetails();
  renderTableOnly();
});

nextButton.addEventListener("click", () => {
  activePage += 1;
  closeDetails();
  renderTableOnly();
});

closeDetailsButton.addEventListener("click", () => {
  closeDetails();
  renderTableOnly();
});

const requestedView = new URLSearchParams(window.location.search).get("view");
const initialView =
  requestedView && (requestedView in screens || requestedView === "projects" || requestedView === "species")
    ? requestedView
    : "recommend";

activateView(initialView);
