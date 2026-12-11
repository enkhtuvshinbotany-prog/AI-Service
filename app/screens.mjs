import {
  API_STATUS,
  CHART_COLORS,
  DATASETS,
  OFFICIAL_PORTALS,
  PROGRAM_KEYWORDS,
  aggregateSpeciesRecords,
  analyzeDatasetLinkage,
  datasetStates,
  extractMunicipalityKeyword,
  filterProjectsByYear,
  formatNumber,
  loadBothDatasets,
  matchesProgramCategory,
  summarizeSpeciesRecords,
  sortOptions,
} from "./data-service.mjs";

const DATA_UNAVAILABLE_LABEL = "데이터 미제공 (Data unavailable)";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeTag(text, variant = "muted") {
  return el("span", `tag tag-${variant}`, text);
}

function renderStatusCard(container, { title, message, isError = false, onRetry = null }) {
  const box = el("div", `status-banner${isError ? " is-error" : ""}`);
  box.setAttribute("role", isError ? "alert" : "status");
  const textWrap = el("div");
  if (title) {
    textWrap.append(el("strong", "", `${title}: `));
  }
  textWrap.append(document.createTextNode(message));
  box.append(textWrap);
  if (onRetry) {
    const btn = el("button", "btn btn-secondary btn-sm", "다시 불러오기");
    btn.type = "button";
    btn.addEventListener("click", onRetry);
    box.append(btn);
  }
  container.append(box);
}

function renderUnavailableCallout(title, reason, portals = []) {
  const card = el("article", "ledger-card unavailable-card");
  const head = el("div", "unavailable-head");
  const titleWrap = el("div");
  titleWrap.append(el("h3", "panel-title", title));
  titleWrap.append(el("p", "panel-subtitle", reason));
  head.append(titleWrap, makeTag(`${DATA_UNAVAILABLE_LABEL} · API 미연결`, "accent"));
  card.append(head);

  if (portals.length > 0) {
    const links = el("div", "portal-links-row");
    links.append(el("span", "field-label", "공식 확인처:"));
    for (const portal of portals) {
      const a = el("a", "source-link", portal.name);
      a.href = portal.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      links.append(a);
    }
    card.append(links);
  }
  return card;
}

/* ============================================================================
 * SCREEN 1: OWNER INPUT & RECOMMENDATION DASHBOARD
 * ============================================================================ */
export function createRecommendScreen(root) {
  const formState = {
    ownerType: "개인 산주",
    forestryEntity: "미확인",
    mgmtPlan: "미확인",
    region: "전북특별자치도 장수군",
    pnu: "",
    forestType: "침엽수림",
    species: "소나무",
    areaHa: "3.0",
    ageGroup: "1~5년 (유령림·조림지)",
    slope: "중경사 (15°~25°)",
    goal: "목재 생산 (경제림)",
    demoMode: false,
    submitted: true,
  };

  function validateInputs() {
    const errors = [];
    const pnuTrim = formState.pnu.trim();
    if (pnuTrim !== "" && !/^\d{19}$/.test(pnuTrim)) {
      errors.push("필지고유번호(PNU)는 19자리 숫자로 입력해야 합니다.");
    }
    const areaNum = Number(formState.areaHa);
    if (!Number.isFinite(areaNum) || areaNum <= 0) {
      errors.push("임야 면적(ha)은 0보다 큰 숫자여야 합니다.");
    }
    return errors;
  }

  function evaluateInputCompleteness() {
    const checks = [
      {
        item: "임야 소재지 (지자체)",
        status: formState.region && formState.region !== "__UNLISTED__" ? "입력됨" : "미수록 지역",
        detail:
          formState.region === "__UNLISTED__"
            ? "선택한 지자체는 로컬 사업수종 CSV(11개 기관)에 수록되지 않았습니다."
            : `${formState.region} 선택됨 (사업수종 CSV 대조 가능)`,
        ok: formState.region !== "__UNLISTED__",
      },
      {
        item: "필지고유번호(PNU) 및 공간 경계",
        status: formState.pnu.trim() ? "형식만 확인" : "미입력",
        detail: "연속지적도·임상도 공간 API 미연결로 필지 경계·실제 임황 조회 불가",
        ok: false,
      },
      {
        item: "임업경영체 · 산림경영계획",
        status:
          formState.forestryEntity === "등록" && formState.mgmtPlan === "인가 보유"
            ? "사전 입력 완료"
            : "공식 확인 필요",
        detail: "임업-in 연계 API 미연결로 실제 등록 여부는 보조금24/지자체 확인 필요",
        ok: formState.forestryEntity === "등록" && formState.mgmtPlan === "인가 보유",
      },
      {
        item: "연도별 법정 자격 기준 · 보조 단가",
        status: DATA_UNAVAILABLE_LABEL,
        detail: API_STATUS.recommendationApi.reason,
        ok: false,
      },
    ];
    return checks;
  }

  async function render() {
    root.replaceChildren();

    const headerBanner = el("section", "source-banner");
    const headerMain = el("div", "source-main");
    const titleLine = el("div", "source-line");
    titleLine.append(
      el("strong", "", "화면 1 · 산주 맞춤형 산림사업 추천 대시보드"),
      makeTag("원자료 연동 + 추천 API 미연결 상태 안내", "secondary"),
    );
    headerMain.append(
      titleLine,
      el(
        "p",
        "source-caution",
        "산주의 임야 조건을 입력하면 연결된 산림청 공개 CSV(사업수종 2025-08-21, 산림사업 2021-10-21)의 실제 동일 지역·수종 이력을 조회하고, 미구축된 GIS·AI 추천·지원금 데이터의 미제공 사유를 구분해 안내합니다.",
      ),
    );
    headerBanner.append(headerMain);
    root.append(headerBanner);

    const statusHolder = el("div");
    root.append(statusHolder);

    if (datasetStates.species.status === "idle" || datasetStates.projects.status === "idle") {
      renderStatusCard(statusHolder, {
        title: "데이터 불러오는 중",
        message: "산림청 공개 CSV(산림사업 정보 · 사업수종 정보)를 확인하고 있습니다...",
      });
      try {
        await loadBothDatasets();
        render();
        return;
      } catch (err) {
        statusHolder.replaceChildren();
        renderStatusCard(statusHolder, {
          title: "데이터 로드 오류",
          message: `원자료 CSV를 불러오지 못했습니다: ${err.message}`,
          isError: true,
          onRetry: () => {
            datasetStates.species.status = "idle";
            datasetStates.projects.status = "idle";
            render();
          },
        });
        return;
      }
    }

    if (datasetStates.species.status === "error" || datasetStates.projects.status === "error") {
      const errMsg = datasetStates.species.error || datasetStates.projects.error;
      renderStatusCard(statusHolder, {
        title: "데이터 로드 오류",
        message: `원자료 CSV를 불러오지 못했습니다: ${errMsg}`,
        isError: true,
        onRetry: () => {
          datasetStates.species.status = "idle";
          datasetStates.projects.status = "idle";
          render();
        },
      });
      return;
    }

    const speciesRecords = datasetStates.species.records;
    const projectRecords = datasetStates.projects.records;
    const regionOptions = sortOptions(new Set(speciesRecords.map((r) => r["기관명"]).filter(Boolean)), "ko");
    const speciesOptions = sortOptions(new Set(speciesRecords.map((r) => r["수종명"]).filter(Boolean)), "ko");

    // Input Form Panel
    const formCard = el("section", "ledger-card form-panel");
    formCard.setAttribute("aria-label", "산주 및 임야 정보 입력");
    const formHead = el("header", "panel-header");
    const fhText = el("div");
    fhText.append(
      el("h2", "panel-title", "산주 · 임야 정보 입력"),
      el("p", "panel-subtitle", "입력 조건으로 실제 CSV 이력을 대조하고, AI 추천·적격성 판정에 필요한 데이터 충족 여부를 점검합니다."),
    );
    const demoWrap = el("label", "demo-toggle");
    const demoCheckbox = el("input");
    demoCheckbox.type = "checkbox";
    demoCheckbox.id = "rec-demo-toggle";
    demoCheckbox.checked = formState.demoMode;
    demoCheckbox.addEventListener("change", () => {
      formState.demoMode = demoCheckbox.checked;
      render();
    });
    demoWrap.append(demoCheckbox, el("span", "", "시연용 추천 UI 구조 보기 (DEMONSTRATION DATA)"));
    formHead.append(fhText, demoWrap);
    formCard.append(formHead);

    const formGrid = el("div", "input-grid");

    const addSelect = (id, label, options, currentVal, onChange) => {
      const wrap = el("label", "filter-field");
      wrap.htmlFor = id;
      wrap.append(el("span", "field-label", label));
      const sel = el("select", "field-control");
      sel.id = id;
      for (const opt of options) {
        const value = typeof opt === "string" ? opt : opt.value;
        const text = typeof opt === "string" ? opt : opt.label;
        sel.add(new Option(text, value));
      }
      sel.value = currentVal;
      sel.addEventListener("change", () => onChange(sel.value));
      wrap.append(sel);
      formGrid.append(wrap);
    };

    const addInput = (id, label, type, placeholder, currentVal, onInput) => {
      const wrap = el("label", "filter-field");
      wrap.htmlFor = id;
      wrap.append(el("span", "field-label", label));
      const inp = el("input", "field-control");
      inp.id = id;
      inp.type = type;
      inp.placeholder = placeholder;
      inp.value = currentVal;
      if (type === "number") {
        inp.step = "0.1";
        inp.min = "0.1";
      }
      inp.addEventListener("input", () => onInput(inp.value));
      wrap.append(inp);
      formGrid.append(wrap);
    };

    addSelect(
      "rec-owner-type",
      "산주 소유 형태",
      ["개인 산주", "공동 소유", "법인·종중"],
      formState.ownerType,
      (v) => {
        formState.ownerType = v;
      },
    );
    addSelect(
      "rec-entity",
      "임업경영체 등록 여부",
      ["등록", "미등록", "확인 필요"],
      formState.forestryEntity,
      (v) => {
        formState.forestryEntity = v;
      },
    );
    addSelect(
      "rec-mgmt-plan",
      "산림경영계획 인가 여부",
      ["인가 보유", "미인가", "확인 필요"],
      formState.mgmtPlan,
      (v) => {
        formState.mgmtPlan = v;
      },
    );
    addSelect(
      "rec-region",
      "임야 소재지 (지자체 · 사업수종 CSV 기준)",
      [
        { value: "", label: "전체 지자체 (전국)" },
        ...regionOptions.map((r) => ({ value: r, label: r })),
        { value: "__UNLISTED__", label: "강원특별자치도 춘천시 (CSV 미수록 테스트)" },
      ],
      formState.region,
      (v) => {
        formState.region = v;
      },
    );
    addInput(
      "rec-pnu",
      "필지고유번호 PNU (선택 · 19자리 숫자)",
      "text",
      "예: 4574031021200450001 (공간API 미연결)",
      formState.pnu,
      (v) => {
        formState.pnu = v;
      },
    );
    addSelect(
      "rec-forest-type",
      "임상 구분 (사용자 입력)",
      ["침엽수림", "활엽수림", "혼효림", "미확인"],
      formState.forestType,
      (v) => {
        formState.forestType = v;
      },
    );
    addSelect(
      "rec-species",
      "현황 / 희망 수종 (사업수종 CSV 기준)",
      [{ value: "", label: "전체 수종" }, ...speciesOptions.map((s) => ({ value: s, label: s }))],
      formState.species,
      (v) => {
        formState.species = v;
      },
    );
    addInput(
      "rec-area",
      "보유 임야 면적 (ha)",
      "number",
      "예: 3.0",
      formState.areaHa,
      (v) => {
        formState.areaHa = v;
      },
    );
    addSelect(
      "rec-age",
      "임령 / 생육 단계 (사용자 입력)",
      ["1~5년 (유령림·조림지)", "6~15년 (어린나무)", "16년 이상 (큰나무)", "미확인"],
      formState.ageGroup,
      (v) => {
        formState.ageGroup = v;
      },
    );
    addSelect(
      "rec-slope",
      "평균 경사도 (사용자 입력)",
      ["완경사 (15° 미만)", "중경사 (15°~25°)", "급경사 (25° 이상)", "미확인"],
      formState.slope,
      (v) => {
        formState.slope = v;
      },
    );
    addSelect(
      "rec-goal",
      "산림경영 목표",
      ["목재 생산 (경제림)", "단기소득 임산물", "밀원수·특용수 조성", "탄소흡수원·공익 관리", "산림병해충 예방·복구"],
      formState.goal,
      (v) => {
        formState.goal = v;
      },
    );

    formCard.append(formGrid);

    const formActions = el("div", "form-actions-row");
    const submitBtn = el("button", "btn btn-primary", "맞춤 분석 및 실데이터 조회");
    submitBtn.id = "btn-rec-submit";
    submitBtn.type = "button";
    submitBtn.addEventListener("click", () => {
      formState.submitted = true;
      render();
    });

    const resetBtn = el("button", "btn btn-secondary", "입력 초기화");
    resetBtn.id = "btn-rec-reset";
    resetBtn.type = "button";
    resetBtn.addEventListener("click", () => {
      Object.assign(formState, {
        ownerType: "개인 산주",
        forestryEntity: "미확인",
        mgmtPlan: "미확인",
        region: "",
        pnu: "",
        forestType: "침엽수림",
        species: "",
        areaHa: "3.0",
        ageGroup: "1~5년 (유령림·조림지)",
        slope: "중경사 (15°~25°)",
        goal: "목재 생산 (경제림)",
        demoMode: false,
        submitted: true,
      });
      render();
    });

    formActions.append(submitBtn, resetBtn);
    formCard.append(formActions);
    root.append(formCard);

    // Validation Errors
    const validationErrors = validateInputs();
    if (validationErrors.length > 0) {
      renderStatusCard(statusHolder, {
        title: "입력값 확인 필요",
        message: validationErrors.join(" "),
        isError: true,
      });
      return;
    }

    // API Unavailability & Completeness Verification Grid
    const apiGrid = el("section", "scope-grid");
    apiGrid.append(
      renderUnavailableCallout(
        "AI 맞춤형 추천 · 적격성 판정 결과",
        `${API_STATUS.recommendationApi.reason} (입력하신 임야 조건에 대한 자동 적격성·우선순위 점수를 임의로 생성하지 않습니다.)`,
        [OFFICIAL_PORTALS[2], OFFICIAL_PORTALS[3]],
      ),
      renderUnavailableCallout(
        "필지 공간정보(임상도·토양·경사) 검증",
        API_STATUS.gisParcelApi.reason,
        [OFFICIAL_PORTALS[5]],
      ),
      renderUnavailableCallout(
        "예상 보조금 · 자부담 산출",
        API_STATUS.subsidyApi.reason,
        [OFFICIAL_PORTALS[3], OFFICIAL_PORTALS[4]],
      ),
    );
    root.append(apiGrid);

    // Input & Documented Readiness Checklist
    const readinessCard = el("article", "ledger-card table-panel");
    const rHead = el("header", "panel-header");
    const rhLeft = el("div");
    rhLeft.append(
      el("h3", "panel-title", "입력 조건 검증 및 필요 공식 데이터 현황"),
      el("p", "panel-subtitle", "현재 입력된 산주 정보와 연동 가능한 공식 데이터 요건을 구분해 표시합니다."),
    );
    rHead.append(rhLeft, makeTag("실시간 입력 점검", "secondary"));
    readinessCard.append(rHead);

    const rTableWrap = el("div", "table-wrap");
    const rTable = el("table");
    const rThead = el("thead");
    const rHr = el("tr");
    for (const h of ["점검 항목", "현재 상태", "상세 근거"]) {
      rHr.append(el("th", "", h));
    }
    rThead.append(rHr);
    const rTbody = el("tbody");
    for (const chk of evaluateInputCompleteness()) {
      const tr = el("tr");
      tr.append(el("td", "", chk.item));
      const tdStatus = el("td");
      tdStatus.append(makeTag(chk.status, chk.ok ? "secondary" : "accent"));
      tr.append(tdStatus, el("td", "", chk.detail));
      rTbody.append(tr);
    }
    rTable.append(rThead, rTbody);
    rTableWrap.append(rTable);
    readinessCard.append(rTableWrap);
    root.append(readinessCard);

    // Optional DEMONSTRATION DATA block (ONLY shown when explicitly toggled ON)
    if (formState.demoMode) {
      const demoCard = el("article", "ledger-card demo-panel");
      const dHead = el("header", "panel-header");
      const dLeft = el("div");
      dLeft.append(
        el("h3", "panel-title", "시연용 맞춤형 추천 UI 구조 미리보기"),
        el("p", "panel-subtitle", "실제 정부 적격성·보조금 결과가 아니며, 향후 공간·지침 API 연결 시 표시될 설명 카드 형식만 시연합니다."),
      );
      dHead.append(dLeft, makeTag("DEMONSTRATION DATA · 시연용 예시", "accent"));
      demoCard.append(dHead);

      const dBody = el("div", "scope-grid");
      const demoItems = [
        {
          title: `[시연] ${formState.goal} 연계 후보 유형`,
          why: `선택된 조건(${formState.region || "전국"}, ${formState.species || "전체 수종"}, ${formState.areaHa}ha, ${formState.ageGroup}, ${formState.slope})을 기반으로 향후 공식 API 연결 시 적지적수·임령 매칭 근거가 표시될 영역입니다.`,
          subsidy: `${DATA_UNAVAILABLE_LABEL} (공식 보조 단가표 미연결)`,
        },
        {
          title: "[시연] 산림경영계획 · 임업경영체 확인 안내",
          why: `입력된 소유 형태(${formState.ownerType}), 임업경영체(${formState.forestryEntity}), 산림경영계획(${formState.mgmtPlan}) 상태에 따라 필요 서류 및 사전 절차가 안내될 영역입니다.`,
          subsidy: `${DATA_UNAVAILABLE_LABEL} (보조금24 API 미연결)`,
        },
        {
          title: "[시연] 공간입지(표고·경사·토심) 적합성 설명",
          why: "산림입지토양도 및 1:5,000 임상도 공간 교차 분석 결과와 수종별 적합도 사유가 표시될 영역입니다.",
          subsidy: `${DATA_UNAVAILABLE_LABEL} (산림공간정보 API 미연결)`,
        },
      ];
      for (const item of demoItems) {
        const card = el("div", "scope-card");
        const ch = el("div", "scope-card-head");
        ch.append(el("h4", "scope-card-title", item.title), makeTag("DEMONSTRATION DATA", "accent"));
        card.append(ch, el("p", "scope-card-desc", item.why), el("p", "scope-card-desc mono", item.subsidy));
        dBody.append(card);
      }
      demoCard.append(dBody);
      root.append(demoCard);
    }

    // REAL CSV Reference Results (Strictly Separated)
    const matchedSpecies = speciesRecords.filter((r) => {
      if (formState.region === "__UNLISTED__") return false;
      const okRegion = !formState.region || r["기관명"] === formState.region;
      const okSpecies = !formState.species || r["수종명"] === formState.species;
      return okRegion && okSpecies;
    });

    const regionKw =
      formState.region === "__UNLISTED__"
        ? "춘천"
        : extractMunicipalityKeyword(formState.region);
    const matchedProjects = projectRecords.filter((r) => {
      if (!regionKw) return true;
      return (
        (r["발주기관명"] ?? "").includes(regionKw) ||
        (r["사업명"] ?? "").includes(regionKw)
      );
    });

    // Real KPI Summary for matched historical species records
    const totalSqm = matchedSpecies.reduce((s, r) => s + (Number(r["계획면적(제곱미터)"]) || 0), 0);
    const totalTrees = matchedSpecies.reduce((s, r) => s + (Number(r["추진본수"]) || 0), 0);

    const kpiGrid = el("section", "kpi-grid");
    const makeKpi = (title, value, unit, sub) => {
      const c = el("article", "ledger-card kpi-card");
      const h = el("header", "kpi-header");
      h.append(el("h3", "kpi-title", title), makeTag("실제 CSV", "secondary"));
      const vr = el("div", "kpi-value-row");
      vr.append(el("p", "kpi-value tabular-nums", value), el("span", "kpi-unit", unit));
      const ft = el("div", "kpi-footer", sub);
      c.append(h, vr, ft);
      return c;
    };

    kpiGrid.append(
      makeKpi(
        "동일 지역·수종 사업수종 이력 (2025-08-21)",
        formatNumber(matchedSpecies.length),
        "건",
        formState.region === "__UNLISTED__"
          ? "선택한 지자체는 사업수종 CSV(11개 기관)에 수록되어 있지 않습니다."
          : `${formState.region || "전체 기관"} · ${formState.species || "전체 수종"} 실제 행`,
      ),
      makeKpi(
        "이력 계획면적 합계",
        (totalSqm / 10000).toFixed(2),
        "ha",
        `원자료 합계 ${formatNumber(totalSqm)}㎡ · 추진본수 ${formatNumber(totalTrees)}본`,
      ),
      makeKpi(
        "동일 지자체명 포함 산림사업 이력 (2021-10-21)",
        formatNumber(matchedProjects.length),
        "건",
        regionKw
          ? `'${regionKw}' 포함 2013~2017년 이력 (사업수종과 ID 미연결 · 별도 자료)`
          : "전체 11,554건 (2013~2017년 원자료)",
      ),
    );
    root.append(kpiGrid);

    // Real Species History Table
    const spPanel = el("article", "ledger-card table-panel");
    const spHead = el("header", "panel-header");
    const spLeft = el("div");
    spLeft.append(
      el("h3", "panel-title", "실제 원자료 참고 조회 ① · 사업수종 정보 (기준일 2025-08-21)"),
      el("p", "panel-subtitle", "추천 결과가 아닌 과거 동일 지자체·수종의 실제 등록 이력입니다 (상위 15건 표시, PNU 비노출)."),
    );
    spHead.append(spLeft, makeTag(`${formatNumber(matchedSpecies.length)}건 매칭`, "secondary"));
    spPanel.append(spHead);

    if (matchedSpecies.length === 0) {
      const emp = el("div", "empty-state");
      emp.append(
        el("p", "empty-state-title", "선택한 지자체 및 수종 조건에 해당하는 사업수종 원자료가 없습니다."),
        el("p", "empty-state-desc", "로컬 사업수종 CSV는 11개 기관(859건)만 포함하고 있습니다. 지자체 또는 수종을 '전체'로 넓혀 확인해 보세요."),
      );
      spPanel.append(emp);
    } else {
      const tw = el("div", "table-wrap");
      const tbl = el("table");
      const th = el("thead");
      const thr = el("tr");
      for (const col of ["기관명", "용역구분명", "수종명 (묘령)", "계획면적(㎡ / ha)", "추진본수", "참고 근거"]) {
        thr.append(el("th", "", col));
      }
      th.append(thr);
      const tb = el("tbody");
      for (const row of matchedSpecies.slice(0, 15)) {
        const tr = el("tr");
        const sqm = Number(row["계획면적(제곱미터)"]) || 0;
        const why = `${row["기관명"]}에서 ${row["수종명"]}(${row["묘령"]}) ${row["용역구분명"]} 이력 확인`;
        tr.append(
          el("td", "", row["기관명"]),
          el("td", "", row["용역구분명"]),
          el("td", "", `${row["수종명"]} (${row["묘령"]})`),
          el("td", "is-numeric", `${(sqm / 10000).toFixed(2)}ha (${formatNumber(sqm)}㎡)`),
          el("td", "is-numeric", `${formatNumber(row["추진본수"])}본`),
          el("td", "", why),
        );
        tb.append(tr);
      }
      tbl.append(th, tb);
      tw.append(tbl);
      spPanel.append(tw);
    }
    root.append(spPanel);

    // Real Projects History Table (Explicitly unjoined)
    const prPanel = el("article", "ledger-card table-panel");
    const prHead = el("header", "panel-header");
    const prLeft = el("div");
    prLeft.append(
      el("h3", "panel-title", "실제 원자료 참고 조회 ② · 사유림 산림사업 정보 (기준일 2021-10-21)"),
      el("p", "panel-subtitle", "2013~2017년 사업 이력 중 지자체명이 일치하는 별도 자료입니다 (사업수종 데이터와 조인되지 않으며 최신 사업 공고가 아닙니다)."),
    );
    prHead.append(prLeft, makeTag(`${formatNumber(matchedProjects.length)}건 매칭`, "secondary"));
    prPanel.append(prHead);

    if (matchedProjects.length === 0) {
      const emp = el("div", "empty-state");
      emp.append(
        el("p", "empty-state-title", "선택한 지자체 키워드에 해당하는 2013~2017년 산림사업 이력이 없습니다."),
        el("p", "empty-state-desc", "원자료에 발주기관명이 누락된 행(291건)이 있거나 기관 표기가 다를 수 있습니다."),
      );
      prPanel.append(emp);
    } else {
      const tw = el("div", "table-wrap");
      const tbl = el("table");
      const th = el("thead");
      const thr = el("tr");
      for (const col of ["사업년도", "사업명", "발주기관명", "설계업체명", "감리업체명"]) {
        thr.append(el("th", "", col));
      }
      th.append(thr);
      const tb = el("tbody");
      for (const row of matchedProjects.slice(0, 10)) {
        const tr = el("tr");
        tr.append(
          el("td", "mono", row["사업년도"] || "정보 없음"),
          el("td", "", row["사업명"] || "정보 없음"),
          el("td", "", row["발주기관명"] || "정보 없음"),
          el("td", "", row["설계업체명"] || "정보 없음"),
          el("td", "", row["감리업체명"] || "정보 없음"),
        );
        tb.append(tr);
      }
      tbl.append(th, tb);
      tw.append(tbl);
      prPanel.append(tw);
    }
    root.append(prPanel);
  }

  return { render };
}

/* ============================================================================
 * SCREEN 2: PROGRAM APPLICATION GUIDE
 * ============================================================================ */
export function createGuideScreen(root) {
  const guideState = {
    category: "all",
    region: "",
    year: "",
  };

  async function render() {
    root.replaceChildren();

    const banner = el("section", "source-banner");
    const main = el("div", "source-main");
    const line = el("div", "source-line");
    line.append(
      el("strong", "", "화면 2 · 산림사업 상세 신청 가이드"),
      makeTag("원자료 통계 + 공식 포털 안내 + 지침 API 미연결 명시", "secondary"),
    );
    main.append(
      line,
      el(
        "p",
        "source-caution",
        "원자료에서 확인된 산림사업 유형과 용역 단계 분포를 조회하고 공식 신청 포털을 안내합니다. 신청 기간·자격 요건·구비서류·지자체 연락처는 현재 공식 데이터에 포함되지 않아 추정 값을 표시하지 않습니다.",
      ),
    );
    banner.append(main);
    root.append(banner);

    const statusHolder = el("div");
    root.append(statusHolder);

    if (datasetStates.projects.status === "idle" || datasetStates.species.status === "idle") {
      renderStatusCard(statusHolder, {
        title: "데이터 불러오는 중",
        message: "산림사업 정보 및 사업수종 정보를 불러오고 있습니다...",
      });
      try {
        await loadBothDatasets();
        render();
        return;
      } catch (err) {
        statusHolder.replaceChildren();
        renderStatusCard(statusHolder, {
          title: "데이터 로드 오류",
          message: `원자료 CSV를 불러오지 못했습니다: ${err.message}`,
          isError: true,
          onRetry: () => {
            datasetStates.projects.status = "idle";
            datasetStates.species.status = "idle";
            render();
          },
        });
        return;
      }
    }

    if (datasetStates.projects.status === "error" || datasetStates.species.status === "error") {
      const errMsg = datasetStates.projects.error || datasetStates.species.error;
      renderStatusCard(statusHolder, {
        title: "데이터 로드 오류",
        message: `원자료 CSV를 불러오지 못했습니다: ${errMsg}`,
        isError: true,
        onRetry: () => {
          datasetStates.projects.status = "idle";
          datasetStates.species.status = "idle";
          render();
        },
      });
      return;
    }

    const projects = datasetStates.projects.records;
    const species = datasetStates.species.records;
    const years = sortOptions(new Set(projects.map((r) => r["사업년도"]).filter(Boolean)), "descNumeric");
    const agencies = sortOptions(new Set(projects.map((r) => r["발주기관명"]).filter(Boolean)), "ko");

    // Category Chips + Filters
    const filterCard = el("section", "ledger-card form-panel");
    const chipRow = el("div", "preset-row");
    chipRow.append(el("span", "field-label", "원자료 사업명 기반 유형:"));
    for (const cat of PROGRAM_KEYWORDS) {
      const btn = el("button", "preset-chip", cat.label);
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(guideState.category === cat.id));
      btn.addEventListener("click", () => {
        guideState.category = cat.id;
        render();
      });
      chipRow.append(btn);
    }
    filterCard.append(chipRow);

    const grid = el("div", "filter-grid");
    grid.style.marginTop = "12px";

    const yearWrap = el("label", "filter-field filter-field-select");
    yearWrap.htmlFor = "guide-year";
    yearWrap.append(el("span", "field-label", "산림사업 이력 연도 (2013~2017)"));
    const yearSel = el("select", "field-control");
    yearSel.id = "guide-year";
    yearSel.add(new Option("전체 연도", ""));
    for (const y of years) yearSel.add(new Option(`${y}년`, y));
    yearSel.value = guideState.year;
    yearSel.addEventListener("change", () => {
      guideState.year = yearSel.value;
      render();
    });
    yearWrap.append(yearSel);

    const regWrap = el("label", "filter-field filter-field-search");
    regWrap.htmlFor = "guide-region";
    regWrap.append(el("span", "field-label", "발주기관명 (원자료 기준)"));
    const regSel = el("select", "field-control");
    regSel.id = "guide-region";
    regSel.add(new Option("전체 발주기관", ""));
    for (const ag of agencies) regSel.add(new Option(ag, ag));
    regSel.add(new Option("미수록 지자체 테스트 (없음)", "__NONE__"));
    regSel.value = guideState.region;
    regSel.addEventListener("change", () => {
      guideState.region = regSel.value;
      render();
    });
    regWrap.append(regSel);

    const actWrap = el("div", "filter-actions");
    const resetBtn = el("button", "btn btn-secondary", "조건 초기화");
    resetBtn.id = "guide-reset";
    resetBtn.type = "button";
    resetBtn.addEventListener("click", () => {
      guideState.category = "all";
      guideState.region = "";
      guideState.year = "";
      render();
    });
    actWrap.append(resetBtn);

    grid.append(regWrap, yearWrap, actWrap);
    filterCard.append(grid);
    root.append(filterCard);

    const filteredProjects = projects.filter((r) => {
      if (guideState.region === "__NONE__") return false;
      const okCat = matchesProgramCategory(r["사업명"], guideState.category);
      const okYear = !guideState.year || r["사업년도"] === guideState.year;
      const okRegion = !guideState.region || r["발주기관명"] === guideState.region;
      return okCat && okYear && okRegion;
    });

    // Verified CSV counts + Service Stages
    const stageCounts = new Map();
    for (const r of species) {
      const s = r["용역구분명"] || "정보 없음";
      stageCounts.set(s, (stageCounts.get(s) ?? 0) + 1);
    }

    const kpiGrid = el("section", "kpi-grid");
    const addKpi = (title, value, unit, sub) => {
      const c = el("article", "ledger-card kpi-card");
      const h = el("header", "kpi-header");
      h.append(el("h3", "kpi-title", title), makeTag("원자료 기준", "secondary"));
      const vr = el("div", "kpi-value-row");
      vr.append(el("p", "kpi-value tabular-nums", value), el("span", "kpi-unit", unit));
      c.append(h, vr, el("div", "kpi-footer", sub));
      kpiGrid.append(c);
    };

    addKpi(
      "선택 유형 과거 산림사업 이력 (2021-10-21)",
      formatNumber(filteredProjects.length),
      "건",
      `${PROGRAM_KEYWORDS.find((c) => c.id === guideState.category)?.label} · 2013~2017년 원자료`,
    );
    addKpi(
      "사업수종 자료 내 확인된 용역 단계 (2025-08-21)",
      formatNumber(species.length),
      "건",
      `실시설계 ${formatNumber(stageCounts.get("실시설계") ?? 0)}건 · 시공 ${formatNumber(stageCounts.get("시공") ?? 0)}건 · 감리 ${formatNumber(stageCounts.get("감리") ?? 0)}건`,
    );
    addKpi(
      "당해연도 신청 기간 · 자격 · 구비서류 API",
      DATA_UNAVAILABLE_LABEL,
      "",
      "보조금24 · 지자체 공고 데이터 미확보로 확정 조건 미제공",
    );
    root.append(kpiGrid);

    // Explicit Unavailable Guideline Modules (4 cards)
    const missingGrid = el("section", "scope-grid");
    missingGrid.style.gridTemplateColumns = "repeat(2, minmax(0, 1fr))";
    missingGrid.append(
      renderUnavailableCallout(
        "신청 자격 요건 (최소 면적 · 임령 · 임업경영체)",
        "현재 CSV에는 연도별·사업별 최소 신청 면적(ha), 임령 제한, 임업경영체 필수 여부에 관한 법정 지침 데이터가 없습니다.",
        [OFFICIAL_PORTALS[2], OFFICIAL_PORTALS[3], OFFICIAL_PORTALS[4]],
      ),
      renderUnavailableCallout(
        "지자체별 신청 접수 기간 및 공고 일정",
        "지자체 예산 배정 및 춘기·추기 접수 기간은 매년 시·군·구청별로 다르며, 관련 행정 공고 API가 연결되어 있지 않습니다.",
        [OFFICIAL_PORTALS[3], OFFICIAL_PORTALS[2]],
      ),
      renderUnavailableCallout(
        "필수 구비서류 및 지자체 서식",
        "지자체·사업 유형별 최신 신청서, 산림사업 실행 동의서, 공동소유 위임장 요건이 데이터화되어 있지 않습니다.",
        [OFFICIAL_PORTALS[3], OFFICIAL_PORTALS[4]],
      ),
      renderUnavailableCallout(
        "지자체 담당 부서 및 연락처",
        "원자료에는 발주기관명(예: 순창군청, 합천군청 등)만 포함되며 담당 부서명과 전화번호는 제공되지 않습니다.",
        [OFFICIAL_PORTALS[2]],
      ),
    );
    root.append(missingGrid);

    // Observed Sample Programs + Official Source Links Table
    const split = el("section", "workspace-split");

    const portalCard = el("article", "ledger-card chart-panel");
    const ph = el("header", "panel-header");
    const phLeft = el("div");
    phLeft.append(
      el("h3", "panel-title", "공식 출처 및 신청 확인 포털"),
      el("p", "panel-subtitle", "자격 요건·공고·서류 확인을 위한 정부 공식 링크"),
    );
    ph.append(phLeft, makeTag("검증된 출처", "secondary"));
    portalCard.append(ph);

    const portalList = el("ul", "portal-list");
    for (const p of OFFICIAL_PORTALS) {
      const li = el("li", "portal-item");
      const a = el("a", "source-link", p.name);
      a.href = p.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      li.append(a, el("p", "portal-note", p.note));
      portalList.append(li);
    }
    portalCard.append(portalList);

    const progCard = el("article", "ledger-card table-panel");
    const prh = el("header", "panel-header");
    const prhLeft = el("div");
    prhLeft.append(
      el("h3", "panel-title", "원자료에서 확인된 산림사업 사례 및 발주기관"),
      el("p", "panel-subtitle", "기준일 2021-10-21 원자료 기준 (지자체 연락처·신청기간은 데이터 미제공)"),
    );
    prh.append(prhLeft, makeTag(`${formatNumber(filteredProjects.length)}건`, "secondary"));
    progCard.append(prh);

    if (filteredProjects.length === 0) {
      const emp = el("div", "empty-state");
      emp.id = "guide-empty-state";
      emp.append(
        el("p", "empty-state-title", "선택한 유형·연도·발주기관 조건에 해당하는 원자료가 없습니다."),
        el("p", "empty-state-desc", "조건 초기화를 눌러 전체 사업 유형을 다시 확인하세요."),
      );
      progCard.append(emp);
    } else {
      const tw = el("div", "table-wrap");
      const tbl = el("table");
      const th = el("thead");
      const thr = el("tr");
      for (const col of ["발주기관명", "사업년도", "원자료 사업명", "신청기간 · 연락처"]) {
        thr.append(el("th", "", col));
      }
      th.append(thr);
      const tb = el("tbody");
      for (const row of filteredProjects.slice(0, 15)) {
        const tr = el("tr");
        tr.append(
          el("td", "", row["발주기관명"] || "정보 없음"),
          el("td", "mono", row["사업년도"] || "정보 없음"),
          el("td", "", row["사업명"] || "정보 없음"),
        );
        const tdUnavail = el("td");
        tdUnavail.append(makeTag(`${DATA_UNAVAILABLE_LABEL} (지침·행정 API 필요)`, "muted"));
        tr.append(tdUnavail);
        tb.append(tr);
      }
      tbl.append(th, tb);
      tw.append(tbl);
      progCard.append(tw);
    }

    split.append(portalCard, progCard);
    root.append(split);
  }

  return { render };
}

/* ============================================================================
 * SCREEN 3: REGIONAL / SPECIES SUBSIDY COMPARISON
 * ============================================================================ */
export function createCompareScreen(root) {
  const cmpState = {
    regionA: "전북특별자치도 장수군",
    regionB: "경상남도 합천군",
    species: "",
    year: "",
    areaHa: "3",
  };

  async function render() {
    root.replaceChildren();

    const banner = el("section", "source-banner");
    const main = el("div", "source-main");
    const line = el("div", "source-line");
    line.append(
      el("strong", "", "화면 3 · 지역 및 수종별 지원금 비교"),
      makeTag("지원 단가 API 미연결 · 원자료 실행 규모 비교 제공", "secondary"),
    );
    main.append(
      line,
      el(
        "p",
        "source-caution",
        `보조 단가·국고/지방비 분담률·자격 요건은 ${DATA_UNAVAILABLE_LABEL}입니다. 산림사업 자료는 2013~2017년 사업년도 기록이고 사업수종 자료는 2025-08-21 기준 스냅샷(레코드별 사업년도 없음)입니다. 두 자료는 연도별 또는 사업별로 연결된 비교가 아닙니다.`,
      ),
    );
    banner.append(main);
    root.append(banner);

    const statusHolder = el("div");
    root.append(statusHolder);

    if (datasetStates.species.status === "idle" || datasetStates.projects.status === "idle") {
      renderStatusCard(statusHolder, {
        title: "데이터 불러오는 중",
        message: "사업수종 정보 및 산림사업 정보를 불러오고 있습니다...",
      });
      try {
        await loadBothDatasets();
        render();
        return;
      } catch (err) {
        statusHolder.replaceChildren();
        renderStatusCard(statusHolder, {
          title: "데이터 로드 오류",
          message: `원자료 CSV를 불러오지 못했습니다: ${err.message}`,
          isError: true,
          onRetry: () => {
            datasetStates.species.status = "idle";
            datasetStates.projects.status = "idle";
            render();
          },
        });
        return;
      }
    }

    if (datasetStates.species.status === "error" || datasetStates.projects.status === "error") {
      const errMsg = datasetStates.species.error || datasetStates.projects.error;
      renderStatusCard(statusHolder, {
        title: "데이터 로드 오류",
        message: `원자료 CSV를 불러오지 못했습니다: ${errMsg}`,
        isError: true,
        onRetry: () => {
          datasetStates.species.status = "idle";
          datasetStates.projects.status = "idle";
          render();
        },
      });
      return;
    }

    const speciesRecords = datasetStates.species.records;
    const projectRecords = datasetStates.projects.records;
    const linkage = analyzeDatasetLinkage(projectRecords, speciesRecords);
    const projectYears = sortOptions(
      new Set(projectRecords.map((record) => record["사업년도"]).filter(Boolean)),
      "descNumeric",
    );
    const spAgencies = sortOptions(new Set(speciesRecords.map((r) => r["기관명"]).filter(Boolean)), "ko");
    const extraProjectAgencies = ["보성군청", "고흥군청"];
    const allRegionChoices = [...spAgencies, ...extraProjectAgencies.filter((x) => !spAgencies.includes(x))];
    const spNames = sortOptions(new Set(speciesRecords.map((r) => r["수종명"]).filter(Boolean)), "ko");

    // Comparison Controls
    const ctrlCard = el("section", "ledger-card form-panel");
    const grid = el("div", "input-grid");

    const addSelect = (id, label, options, value, onChange) => {
      const wrap = el("label", "filter-field");
      wrap.htmlFor = id;
      wrap.append(el("span", "field-label", label));
      const sel = el("select", "field-control");
      sel.id = id;
      for (const o of options) {
        const val = typeof o === "string" ? o : o.value;
        const txt = typeof o === "string" ? o : o.label;
        sel.add(new Option(txt, val));
      }
      sel.value = value;
      sel.addEventListener("change", () => onChange(sel.value));
      wrap.append(sel);
      grid.append(wrap);
    };

    addSelect(
      "cmp-region-a",
      "비교 지역 A",
      allRegionChoices.map((r) => ({
        value: r,
        label: spAgencies.includes(r) ? r : `${r} (사업수종 미수록 · 산림사업만 수록)`,
      })),
      cmpState.regionA,
      (v) => {
        cmpState.regionA = v;
        render();
      },
    );
    addSelect(
      "cmp-region-b",
      "비교 지역 B",
      allRegionChoices.map((r) => ({
        value: r,
        label: spAgencies.includes(r) ? r : `${r} (사업수종 미수록 · 산림사업만 수록)`,
      })),
      cmpState.regionB,
      (v) => {
        cmpState.regionB = v;
        render();
      },
    );
    addSelect(
      "cmp-species",
      "비교 수종",
      [{ value: "", label: "전체 수종" }, ...spNames.map((s) => ({ value: s, label: s }))],
      cmpState.species,
      (v) => {
        cmpState.species = v;
        render();
      },
    );
    addSelect(
      "cmp-year",
      "산림사업 이력 연도",
      [
        { value: "", label: "전체 사업년도 (2013~2017)" },
        ...projectYears.map((year) => ({
          value: year,
          label: `${year}년 (산림사업 원자료)`,
        })),
      ],
      cmpState.year,
      (v) => {
        cmpState.year = v;
        render();
      },
    );
    addSelect(
      "cmp-area",
      "비교 기준 면적 (ha)",
      [
        { value: "1", label: "1 ha (10,000㎡)" },
        { value: "3", label: "3 ha (30,000㎡)" },
        { value: "5", label: "5 ha (50,000㎡)" },
        { value: "10", label: "10 ha (100,000㎡)" },
      ],
      cmpState.areaHa,
      (v) => {
        cmpState.areaHa = v;
        render();
      },
    );

    ctrlCard.append(grid);
    const acts = el("div", "form-actions-row");
    const runBtn = el("button", "btn btn-primary", "지원금 · 원자료 비교 실행");
    runBtn.id = "btn-cmp-run";
    runBtn.type = "button";
    runBtn.addEventListener("click", render);

    const resetBtn = el("button", "btn btn-secondary", "초기화");
    resetBtn.id = "btn-cmp-reset";
    resetBtn.type = "button";
    resetBtn.addEventListener("click", () => {
      Object.assign(cmpState, {
        regionA: "전북특별자치도 장수군",
        regionB: "경상남도 합천군",
        species: "",
        year: "",
        areaHa: "3",
      });
      render();
    });
    acts.append(runBtn, resetBtn);
    ctrlCard.append(acts);
    root.append(ctrlCard);

    // Keep source scopes separate; agency-name similarity is not a verified join key.
    const disclaimers = [
      "사업수종 자료는 기준일 2025-08-21 스냅샷이며 레코드별 사업년도가 없습니다. 선택한 산림사업 연도와 동일 연도 비교가 아닙니다.",
      "산림사업 이력 행은 발주기관명 또는 사업명에서 지자체명을 찾는 키워드 매칭입니다. 공식 지역키가 아니며 사업수종 행과 연결되지 않습니다.",
    ];
    if (cmpState.regionA === cmpState.regionB) {
      disclaimers.push("비교 지역 A와 B가 같아 사업수종 원자료는 중복 합산하지 않고 한 번만 포함합니다.");
    }
    if (!spAgencies.includes(cmpState.regionA)) {
      disclaimers.push(`지역 A(${cmpState.regionA})는 사업수종 CSV(11개 기관)에 수록되지 않았습니다.`);
    }
    if (!spAgencies.includes(cmpState.regionB)) {
      disclaimers.push(`지역 B(${cmpState.regionB})는 사업수종 CSV(11개 기관)에 수록되지 않았습니다.`);
    }
    disclaimers.push(API_STATUS.subsidyApi.reason);

    root.append(
      renderUnavailableCallout(
        "지역 · 수종별 보조 단가 및 재원 비율 (데이터 미제공)",
        disclaimers.join(" "),
        [OFFICIAL_PORTALS[3], OFFICIAL_PORTALS[2]],
      ),
    );

    const linkageCard = el("section", "ledger-card form-panel");
    linkageCard.id = "dataset-linkage-analysis";
    const linkageHeader = el("header", "panel-header");
    const linkageHeading = el("div");
    linkageHeading.append(
      el("h3", "panel-title", "두 자료의 사업번호 연결성 분석"),
      el(
        "p",
        "panel-subtitle",
        "두 CSV의 사업번호 후보를 대조했으나 공통 값이 없습니다. 공식 연결키 관계도 확인되지 않아 자료를 사업 단위로 결합하지 않습니다.",
      ),
    );
    linkageHeader.append(linkageHeading, makeTag("연결키 미검증 · 사업별 조인 불가", "accent"));
    linkageCard.append(linkageHeader);

    const linkageMetrics = el("section", "kpi-grid");
    const addLinkageMetric = (title, value, unit, note) => {
      const card = el("article", "ledger-card kpi-card");
      const header = el("header", "kpi-header");
      header.append(el("h4", "kpi-title", title));
      const valueRow = el("div", "kpi-value-row");
      valueRow.append(
        el("p", "kpi-value tabular-nums", formatNumber(value)),
        el("span", "kpi-unit", unit),
      );
      card.append(header, valueRow, el("div", "kpi-footer", note));
      linkageMetrics.append(card);
    };
    addLinkageMetric(
      "산림사업 번호 고유값",
      linkage.projectUniqueIds,
      "개",
      `사업 CSV ${formatNumber(projectRecords.length)}행 기준 · 사유림산림사업번호`,
    );
    addLinkageMetric(
      "사업수종 번호 고유값",
      linkage.speciesUniqueIds,
      "개",
      `수종 CSV ${formatNumber(speciesRecords.length)}행 기준 · 사유림사업번호`,
    );
    addLinkageMetric(
      "공통 후보 번호 (조인 미검증)",
      linkage.sharedIds,
      "개",
      `산림사업 ${formatNumber(linkage.matchedProjectRows)}행 · 사업수종 ${formatNumber(linkage.matchedSpeciesRows)}행`,
    );
    linkageCard.append(linkageMetrics);
    linkageCard.append(
      el(
        "p",
        "source-caution",
        "현재는 각 CSV를 독립적으로 분석합니다. 공통 번호가 향후 발견되더라도 공식 연결키 관계가 확인되기 전까지 사업 단위 조인이나 추천 결과로 간주하지 않습니다.",
      ),
    );
    root.append(linkageCard);

    // Compute real CSV metrics for Region A and Region B
    const summarizeRegion = (regionName) => {
      const spRows = speciesRecords.filter(
        (record) =>
          record["기관명"] === regionName &&
          (!cmpState.species || record["수종명"] === cmpState.species),
      );

      const kw = extractMunicipalityKeyword(regionName);
      const prRows = filterProjectsByYear(projectRecords, cmpState.year).filter((record) =>
        kw
          ? (record["발주기관명"] ?? "").includes(kw) ||
            (record["사업명"] ?? "").includes(kw)
          : false,
      );
      const speciesSummary = summarizeSpeciesRecords(spRows);
      const areaHa =
        speciesSummary.plannedAreaSqm === null ? null : speciesSummary.plannedAreaSqm / 10000;
      const progressPerHa =
        areaHa !== null && areaHa > 0 && speciesSummary.progressCount !== null
          ? Math.round(speciesSummary.progressCount / areaHa)
          : null;

      return { regionName, spRows, prRows, ...speciesSummary, areaHa, progressPerHa };
    };

    const sumA = summarizeRegion(cmpState.regionA);
    const sumB = summarizeRegion(cmpState.regionB);

    // 3-Column KPI Row
    const kpiGrid = el("section", "kpi-grid");
    const addKpi = (title, value, unit, sub, accent = false) => {
      const c = el("article", "ledger-card kpi-card");
      const h = el("header", "kpi-header");
      h.append(
        el("h3", "kpi-title", title),
        makeTag(accent ? DATA_UNAVAILABLE_LABEL : "원자료 비교", accent ? "accent" : "secondary"),
      );
      const vr = el("div", "kpi-value-row");
      vr.append(el("p", "kpi-value tabular-nums", value), el("span", "kpi-unit", unit));
      c.append(h, vr, el("div", "kpi-footer", sub));
      kpiGrid.append(c);
    };

    addKpi(
      `지역 A 예상 지원금 (${cmpState.areaHa}ha 기준)`,
      DATA_UNAVAILABLE_LABEL,
      "",
      `${sumA.regionName} · 사업수종 원자료 ${formatNumber(sumA.sourceRows)}행 (${sumA.areaHa === null ? DATA_UNAVAILABLE_LABEL : `${sumA.areaHa.toFixed(2)}ha`}) · 산림사업 키워드 매칭 ${formatNumber(sumA.prRows.length)}행`,
      true,
    );
    addKpi(
      `지역 B 예상 지원금 (${cmpState.areaHa}ha 기준)`,
      DATA_UNAVAILABLE_LABEL,
      "",
      `${sumB.regionName} · 사업수종 원자료 ${formatNumber(sumB.sourceRows)}행 (${sumB.areaHa === null ? DATA_UNAVAILABLE_LABEL : `${sumB.areaHa.toFixed(2)}ha`}) · 산림사업 키워드 매칭 ${formatNumber(sumB.prRows.length)}행`,
      true,
    );
    const ratioAvailable = sumA.progressPerHa !== null && sumB.progressPerHa !== null;
    addKpi(
      "원자료 추진본수 / 계획면적 (참고 비율)",
      ratioAvailable
        ? `${formatNumber(sumA.progressPerHa)} / ${formatNumber(sumB.progressPerHa)}`
        : DATA_UNAVAILABLE_LABEL,
      "본/ha",
      ratioAvailable
        ? `${sumA.regionName} vs ${sumB.regionName} · 공식 식재밀도 또는 완료 실적이 아닌 원자료 단순 환산값`
        : "필요한 원자료가 없어 비율을 계산하지 않았습니다.",
      !ratioAvailable,
    );
    root.append(kpiGrid);

    // 4:8 Split: Real Species Comparison Bars + Comparison Ledger Table
    const split = el("section", "workspace-split");

    const chartCard = el("article", "ledger-card chart-panel");
    const ch = el("header", "panel-header");
    const chLeft = el("div");
    chLeft.append(
      el("h3", "panel-title", "수종별 원자료 계획면적 분포"),
      el("p", "panel-subtitle", "비교 지역 A·B 합산 사업수종 원자료 기준 (지원금 아님)"),
    );
    ch.append(chLeft, makeTag("실데이터 면적", "secondary"));
    chartCard.append(ch);

    const combinedSp =
      cmpState.regionA === cmpState.regionB
        ? sumA.spRows
        : [...sumA.spRows, ...sumB.spRows];
    const grouped = aggregateSpeciesRecords(combinedSp);
    const spAgg = new Map();
    for (const r of combinedSp) {
      const k = r["수종명"];
      const prev = spAgg.get(k) ?? { sqm: 0, trees: 0, count: 0, incomplete: false };
      if (
        r["계획면적(제곱미터)"] === null ||
        r["계획면적(제곱미터)"] === undefined ||
        String(r["계획면적(제곱미터)"]).trim() === "" ||
        r["추진본수"] === null ||
        r["추진본수"] === undefined ||
        String(r["추진본수"]).trim() === "" ||
        !Number.isFinite(Number(r["계획면적(제곱미터)"])) ||
        !Number.isFinite(Number(r["추진본수"]))
      ) {
        prev.incomplete = true;
      }
      prev.sqm += Number(r["계획면적(제곱미터)"]) || 0;
      prev.trees += Number(r["추진본수"]) || 0;
      prev.count += 1;
      spAgg.set(k, prev);
    }
    const topAgg = [...spAgg.entries()]
      .filter(([, stat]) => !stat.incomplete)
      .sort((a, b) => b[1].sqm - a[1].sqm)
      .slice(0, 6);
    const incompleteSpeciesCount = [...spAgg.values()].filter((stat) => stat.incomplete).length;
    const maxSqm = topAgg.length > 0 ? Math.max(...topAgg.map((x) => x[1].sqm), 1) : 1;

    const barsWrap = el("div", "breakdown-list");
    if (topAgg.length === 0) {
      barsWrap.append(
        el(
          "p",
          "panel-subtitle",
          combinedSp.length === 0
            ? "선택한 지역·수종 조건에 해당하는 사업수종 스냅샷 원자료가 없습니다."
            : "숫자 필드가 비어 있거나 유효하지 않아 분포를 표시할 수 없습니다.",
        ),
      );
    } else {
      topAgg.forEach(([spName, stat], idx) => {
        const item = el("div", "breakdown-item");
        const row = el("div", "breakdown-row");
        row.append(
          el("span", "", `${spName} (${stat.count}건)`),
          el("span", "mono tabular-nums", `${(stat.sqm / 10000).toFixed(2)}ha`),
        );
        const track = el("div", "bar-track");
        const fill = el("div", "bar-fill");
        fill.style.backgroundColor = CHART_COLORS[idx % CHART_COLORS.length];
        fill.style.width = `${Math.max(4, (stat.sqm / maxSqm) * 100).toFixed(1)}%`;
        track.append(fill);
        item.append(row, track);
        barsWrap.append(item);
      });
      if (incompleteSpeciesCount > 0) {
        barsWrap.append(
          el(
            "p",
            "panel-subtitle",
            `${incompleteSpeciesCount}개 수종은 수치 누락 또는 오류로 면적 분포에서 제외했습니다 (${DATA_UNAVAILABLE_LABEL}).`,
          ),
        );
      }
    }
    chartCard.append(barsWrap);

    // Table Panel
    const tblCard = el("article", "ledger-card table-panel");
    const thd = el("header", "panel-header");
    const thdLeft = el("div");
    thdLeft.append(
      el("h3", "panel-title", "지역 · 수종 집계표 (사업별 연결 아님)"),
      el(
        "p",
        "panel-subtitle",
        `기관명·수종명·용역구분명으로 묶은 그룹별 합계입니다. 선택 원자료 ${formatNumber(combinedSp.length)}행, 집계 그룹 ${formatNumber(grouped.length)}개; 단가·재원 비율은 ${DATA_UNAVAILABLE_LABEL}입니다.`,
      ),
    );
    thd.append(
      thdLeft,
      makeTag(
        `${formatNumber(combinedSp.length)}개 원자료 행 · ${formatNumber(grouped.length)}개 집계 그룹`,
        "secondary",
      ),
    );
    tblCard.append(thd);

    if (combinedSp.length === 0) {
      const emp = el("div", "empty-state");
      emp.id = "compare-empty-state";
      emp.append(
        el("p", "empty-state-title", "선택한 조건에 해당하는 사업수종 비교 데이터가 없습니다."),
        el(
          "p",
          "empty-state-desc",
          `산림사업 ${cmpState.year || "전체"}년도 이력과 사업수종 스냅샷은 연도별로 연결되지 않습니다. 사업수종은 기준일 2025-08-21 자료이며 레코드별 사업년도가 없습니다. 지역·수종 조건을 확인해 주세요.`,
        ),
      );
      tblCard.append(emp);
    } else {
      const tw = el("div", "table-wrap");
      const tbl = el("table");
      const th = el("thead");
      const thr = el("tr");
      for (const col of [
        "지자체 (기관명)",
        "수종 · 용역구분",
        "원자료 계획면적",
        "원자료 추진본수",
        "기준 단가 · 재원 비율",
        `예상 지원금 (${cmpState.areaHa}ha)`,
      ]) {
        thr.append(el("th", "", col));
      }
      th.append(thr);
      const tb = el("tbody");

      for (const item of grouped) {
        const tr = el("tr");
        const tdReg = el("td");
        tdReg.append(makeTag(item.region, item.region === cmpState.regionA ? "secondary" : "accent"));
        tr.append(
          tdReg,
          el("td", "", `${item.species} · ${item.service} (원자료 ${item.sourceRows}행)`),
          el(
            "td",
            "is-numeric",
            item.plannedAreaSqm === null
              ? DATA_UNAVAILABLE_LABEL
              : `${(item.plannedAreaSqm / 10000).toFixed(2)}ha (${formatNumber(item.plannedAreaSqm)}㎡)`,
          ),
          el(
            "td",
            "is-numeric",
            item.progressCount === null ? DATA_UNAVAILABLE_LABEL : `${formatNumber(item.progressCount)}본`,
          ),
        );
        const tdRate = el("td");
        tdRate.append(makeTag(DATA_UNAVAILABLE_LABEL, "muted"));
        const tdEst = el("td");
        tdEst.append(makeTag(DATA_UNAVAILABLE_LABEL, "muted"));
        tr.append(tdRate, tdEst);
        tb.append(tr);
      }

      tbl.append(th, tb);
      tw.append(tbl);
      tblCard.append(tw);
    }

    split.append(chartCard, tblCard);
    root.append(split);
  }

  return { render };
}
