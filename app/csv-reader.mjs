export function decodeCsv(bytes) {
  if (!(bytes instanceof ArrayBuffer) && !ArrayBuffer.isView(bytes)) {
    throw new TypeError("CSV 입력은 바이트 데이터여야 합니다.");
  }

  const byteView =
    bytes instanceof ArrayBuffer
      ? new Uint8Array(bytes)
      : new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const hasUtf8Bom =
    byteView[0] === 0xef && byteView[1] === 0xbb && byteView[2] === 0xbf;

  try {
    const encoding = hasUtf8Bom ? "utf-8" : "euc-kr";
    return new TextDecoder(encoding, { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
  } catch (error) {
    throw new Error("CSV를 UTF-8 BOM 또는 CP949 인코딩으로 읽을 수 없습니다.", {
      cause: error,
    });
  }
}

export function parseCsv(text) {
  if (typeof text !== "string") {
    throw new TypeError("CSV 내용은 문자열이어야 합니다.");
  }

  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"') {
      if (field.length !== 0) {
        throw new Error(`CSV ${rows.length + 1}행에 잘못된 따옴표가 있습니다.`);
      }
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      if (character === "\r" && text[index + 1] === "\n") {
        index += 1;
      }
    } else {
      field += character;
    }
  }

  if (quoted) {
    throw new Error("CSV에 닫히지 않은 따옴표가 있습니다.");
  }

  if (field.length > 0 || row.length > 0 || rows.length === 0) {
    row.push(field);
    rows.push(row);
  }

  const [rawHeaders, ...records] = rows;
  const headers = rawHeaders.map((header, index) =>
    index === 0 ? header.replace(/^\uFEFF/, "") : header,
  );

  if (headers.length === 0 || headers.some((header) => header.length === 0)) {
    throw new Error("CSV 헤더가 비어 있습니다.");
  }
  if (new Set(headers).size !== headers.length) {
    throw new Error("CSV 헤더에 중복된 필드명이 있습니다.");
  }

  records.forEach((record, index) => {
    if (record.length !== headers.length) {
      throw new Error(
        `CSV ${index + 2}행의 열 수가 헤더와 다릅니다 (${record.length}/${headers.length}).`,
      );
    }
  });

  return { headers, records };
}
