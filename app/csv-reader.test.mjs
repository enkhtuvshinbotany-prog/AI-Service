import assert from "node:assert/strict";
import test from "node:test";

import { decodeCsv, parseCsv } from "./csv-reader.mjs";

test("decodes CP949 Korean bytes through the euc-kr decoder label", () => {
  const bytes = Uint8Array.from([0xc7, 0xd1, 0xb1, 0xdb]);
  assert.equal(decodeCsv(bytes), "한글");
});

test("decodes UTF-8 CSV bytes with a BOM", () => {
  const bytes = new TextEncoder().encode("\uFEFF한글");
  assert.equal(decodeCsv(bytes), "한글");
});

test("parses quoted commas, escaped quotes, and embedded newlines", () => {
  const parsed = parseCsv('name,note\r\n"Oak, pine","says ""hello""\nagain"\r\n');
  assert.deepEqual(parsed.headers, ["name", "note"]);
  assert.deepEqual(parsed.records, [["Oak, pine", 'says "hello"\nagain']]);
});

test("preserves empty fields for explicit missing-value handling", () => {
  const parsed = parseCsv("a,b,c\n1,,3\n");
  assert.deepEqual(parsed.records, [["1", "", "3"]]);
});

test("rejects malformed rows and unclosed quotes", () => {
  assert.throws(() => parseCsv("a,b\n1\n"), /열 수가 헤더와 다릅니다/);
  assert.throws(() => parseCsv('a,b\n"1,2\n'), /닫히지 않은 따옴표/);
});
