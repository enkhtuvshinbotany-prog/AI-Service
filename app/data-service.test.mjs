import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { decodeCsv, parseCsv } from "./csv-reader.mjs";
import {
  aggregateSpeciesRecords,
  analyzeDatasetLinkage,
  filterProjectsByYear,
  summarizeSpeciesRecords,
} from "./data-service.mjs";

async function readDataset(filename) {
  const bytes = await readFile(new URL(`../data/${filename}`, import.meta.url));
  const { headers, records } = parseCsv(decodeCsv(bytes));
  return records.map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, values[index]])),
  );
}

test("reports shared IDs and matching source rows without joining unrelated records", () => {
  const projects = [
    { "사유림산림사업번호": "project-1" },
    { "사유림산림사업번호": "shared" },
    { "사유림산림사업번호": "shared" },
    { "사유림산림사업번호": "" },
  ];
  const species = [
    { "사유림사업번호": "shared" },
    { "사유림사업번호": "shared" },
    { "사유림사업번호": "species-1" },
    { "사유림사업번호": "" },
  ];

  assert.deepEqual(analyzeDatasetLinkage(projects, species), {
    projectUniqueIds: 2,
    speciesUniqueIds: 2,
    sharedIds: 1,
    matchedProjectRows: 2,
    matchedSpeciesRows: 2,
  });
});

test("reports zero linkage when candidate ID sets do not overlap", () => {
  assert.deepEqual(
    analyzeDatasetLinkage(
      [{ "사유림산림사업번호": "project-1" }],
      [{ "사유림사업번호": "species-1" }],
    ),
    {
      projectUniqueIds: 1,
      speciesUniqueIds: 1,
      sharedIds: 0,
      matchedProjectRows: 0,
      matchedSpeciesRows: 0,
    },
  );
});

test("filters project rows by exact business year without an unsupported-year fallback", () => {
  const projects = [
    { 사업년도: "2013" },
    { 사업년도: "2017" },
    { 사업년도: "2025" },
  ];

  assert.equal(filterProjectsByYear(projects).length, 3);
  assert.deepEqual(filterProjectsByYear(projects, "2017"), [{ 사업년도: "2017" }]);
  assert.deepEqual(filterProjectsByYear(projects, "2025"), [{ 사업년도: "2025" }]);
  assert.deepEqual(filterProjectsByYear(projects, "2026"), []);
});

test("aggregates source rows by agency, species, and service without treating missing values as zero", () => {
  const records = [
    {
      기관명: "지역 A",
      수종명: "편백",
      용역구분명: "실시설계",
      "계획면적(제곱미터)": "10000",
      추진본수: "100",
    },
    {
      기관명: "지역 A",
      수종명: "편백",
      용역구분명: "실시설계",
      "계획면적(제곱미터)": "20000",
      추진본수: "200",
    },
    {
      기관명: "지역 B",
      수종명: "편백",
      용역구분명: "실시설계",
      "계획면적(제곱미터)": "",
      추진본수: "0",
    },
  ];

  assert.deepEqual(aggregateSpeciesRecords(records), [
    {
      region: "지역 A",
      species: "편백",
      service: "실시설계",
      sourceRows: 2,
      plannedAreaSqm: 30000,
      progressCount: 300,
    },
    {
      region: "지역 B",
      species: "편백",
      service: "실시설계",
      sourceRows: 1,
      plannedAreaSqm: null,
      progressCount: 0,
    },
  ]);
  assert.deepEqual(summarizeSpeciesRecords([]), {
    sourceRows: 0,
    plannedAreaSqm: null,
    progressCount: null,
  });
});

test("reconciles dashboard row and group figures with the original CSV snapshots", async () => {
  const [projects, species] = await Promise.all([
    readDataset("02_산림청_사유림산림사업정보_20211021_2.csv"),
    readDataset("01_산림청_사유림업무지원_사업수종_20250821_2.csv"),
  ]);

  assert.equal(projects.length, 11554);
  assert.equal(species.length, 859);

  const projectYearCounts = new Map(
    ["2013", "2014", "2015", "2016", "2017"].map((year) => [
      year,
      filterProjectsByYear(projects, year).length,
    ]),
  );
  assert.deepEqual([...projectYearCounts], [
    ["2013", 121],
    ["2014", 1526],
    ["2015", 2915],
    ["2016", 3345],
    ["2017", 3647],
  ]);
  assert.equal(filterProjectsByYear(projects, "2025").length, 0);
  assert.equal(filterProjectsByYear(projects, "2026").length, 0);

  const reviewedAgencies = new Set(["경기도 화성시", "경상남도 합천군"]);
  const reviewedRows = species.filter((record) => reviewedAgencies.has(record["기관명"]));
  const reviewedGroups = aggregateSpeciesRecords(reviewedRows);
  assert.equal(reviewedRows.length, 39);
  assert.equal(reviewedGroups.length, 6);
  assert.equal(reviewedGroups.reduce((total, group) => total + group.sourceRows, 0), 39);
  assert.deepEqual(summarizeSpeciesRecords(reviewedRows), {
    sourceRows: 39,
    plannedAreaSqm: 696000,
    progressCount: 181160,
  });

  const expectedGroups = [
    ["경기도 화성시", "백합나무", "실시설계", 4, 50000, 15000],
    ["경기도 화성시", "헛개나무", "실시설계", 7, 60000, 18010],
    ["경기도 화성시", "편백", "실시설계", 9, 40000, 12000],
    ["경기도 화성시", "화백", "실시설계", 4, 50000, 15000],
    ["경상남도 합천군", "편백", "실시설계", 3, 255000, 76500],
    ["경상남도 합천군", "침엽수", "실시설계", 12, 241000, 44650],
  ];
  for (const [region, speciesName, service, rows, areaSqm, progressCount] of expectedGroups) {
    const group = reviewedGroups.find(
      (item) =>
        item.region === region &&
        item.species === speciesName &&
        item.service === service,
    );
    assert.ok(group, `Missing aggregate group: ${region} / ${speciesName} / ${service}`);
    assert.deepEqual(
      [group.sourceRows, group.plannedAreaSqm, group.progressCount],
      [rows, areaSqm, progressCount],
    );
  }

  const initialAgencies = new Set(["전북특별자치도 장수군", "경상남도 합천군"]);
  const initialRows = species.filter((record) => initialAgencies.has(record["기관명"]));
  const initialGroups = aggregateSpeciesRecords(initialRows);
  assert.equal(initialRows.length, 630);
  assert.equal(initialGroups.reduce((total, group) => total + group.sourceRows, 0), 630);

  assert.deepEqual(analyzeDatasetLinkage(projects, species), {
    projectUniqueIds: 1042,
    speciesUniqueIds: 57,
    sharedIds: 0,
    matchedProjectRows: 0,
    matchedSpeciesRows: 0,
  });
});
