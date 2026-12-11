import assert from "node:assert/strict";
import test from "node:test";

import { analyzeDatasetLinkage } from "./data-service.mjs";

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
