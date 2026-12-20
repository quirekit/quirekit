import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx } from "../create";
import { spreadNs, relationshipNs } from "../opc/xml";
import { openXlsxView } from "./read";

const sheet = "xl/worksheets/sheet1.xml";
/** @param rows - Native data rows. @returns A two-sheet source with a nonstandard part name and a hidden sheet. */
function source(rows: string) {
  const parts = unzipSync(createXlsx({ version: 1, revision: 0, id: "ledger", name: "Ledger", sheets: [
    { id: "orders", name: "订单", cells: [] }, { id: "hidden", name: "隐藏", visibility: "hidden", cells: [] }
  ] }));
  delete parts[sheet];
  parts["xl/worksheets/details.xml"] = strToU8(`<worksheet xmlns="${spreadNs}"><dimension ref="A1:A1"/><sheetData>${rows}</sheetData></worksheet>`);
  const rel = "xl/_rels/workbook.xml.rels";
  parts[rel] = strToU8(strFromU8(parts[rel]!).replace("sheet1.xml", "details.xml").replace("</Relationships>",
    `<Relationship Id="sst" Type="${relationshipNs}/sharedStrings" Target="strings.xml"/></Relationships>`));
  parts["xl/strings.xml"] = strToU8(`<sst xmlns="${spreadNs}"><si><r><t>00</t></r><r><t>07</t></r><rPh><t>ignored</t></rPh></si></sst>`);
  return parts;
}

/** @param parts - Native members. @returns A ZIP Blob with independent ownership. */
function file(parts: Record<string, Uint8Array>) {
  return new Blob([new Uint8Array(zipSync(parts))]);
}

/** @param rows - Visible rows that exercise native table indexes. @returns A table with an unrelated archive between its header and tail. */
function sharedSource(rows: string) {
  const parts = source(rows);
  parts["xl/strings.xml"] = strToU8(`<sst xmlns="${spreadNs}"><si><t>金额</t></si>
    ${"<si><t>unreferenced archive text</t></si>".repeat(60000)}
    <si><r><t>00</t></r><r><t>_x0037_</t></r><rPh><t>ignore</t></rPh></si><si/></sst>`);
  return parts;
}

it("keeps a small dashboard in preview when shared text alone requires scanning", async () => {
  const view = await openXlsxView(file(sharedSource('<row><c t="s"><v>0</v></c></row>')));
  expect(view.needsScan).toBe(true);
  expect(view.largeSharedStrings).toBe(true);
  expect(view.sheets[0]?.otherSheetsNeedScan).toBe(false);
});

it("charges only selected shared strings and previews the header before the remaining text", async () => {
  const rows = '<row><c t="s"><v>0</v></c></row>' + '<row><c><v>2</v></c></row>'.repeat(2000)
    + '<row><c t="s"><v>60001</v></c><c t="s"><v>60001</v></c><c t="s"><v>60002</v></c></row>';
  const view = await openXlsxView(file(sharedSource(rows)));
  let last = 0, total = 0;
  const previews: unknown[] = [];
  const data = await view.scan(view.initialSheetId, { memoryBytes: 512 * 1024, progress(state) {
    expect(state.bytes).toBeGreaterThanOrEqual(last);
    last = state.bytes; total = state.total;
    if (state.preview) {
      expect(state.bytes).toBeLessThan(state.total / 2);
      previews.push(state.preview[0]?.result);
    }
  } });
  expect(last).toBe(total);
  expect(previews).toEqual([{ status: "value", value: "金额" }]);
  expect(data.indexedBytes).toBeLessThan(315000);
  expect(data.read({ ...data.range!, startRow: 2001 }).map(c => c.result)).toEqual(
    ["007", "007", ""].map(value => ({ status: "value", value })));
  expect(data.summary(0)).toMatchObject({ count: 2000, sum: 4000, other: 2 });
  expect(data.groupSummary?.({ column: 0, by: 1, skipFirstRow: true })).toMatchObject({
    rows: 2001, sum: 4000, groups: [{ key: null, rows: 2000, sum: 4000 }, { key: "007", rows: 1, other: 1 }]
  });
});

it("groups hidden rows by saved values and requires resolved grouping keys", async () => {
  const rows = '<row r="4"><c t="s"><v>0</v></c><c><f>1+2</f><v>3</v></c></row>'
    + '<row hidden="1" r="8"><c t="s"><v>0</v></c><c><f>10*2</f><v>20</v></c></row>'
    + '<row r="9"><c t="b"><v>0</v></c><c><f>SUM(B4:B8)</f></c></row>';
  const view = await openXlsxView(file(source(rows)));
  const data = await view.scan(view.initialSheetId);
  expect(data.groupSummary?.({ column: 1, by: 0 })).toMatchObject({
    rows: 3, count: 2, missing: 1, sum: null, groups: [
      { key: "0007", firstRow: 3, rows: 2, sum: 23 }, { key: false, firstRow: 8, rows: 1, sum: null, missing: 1 }
    ]
  });
  expect(() => data.groupSummary?.({ column: 0, by: 1 })).toThrow(/重算/u);
  expect(data.summary(1)).toMatchObject({ count: 2, missing: 1, sum: null });
});

it("never previews unresolved text and checks the remaining table after cancellation or invalid references", async () => {
  const parts = sharedSource('<row><c t="s"><v>60001</v></c></row>'.repeat(60));
  const view = await openXlsxView(file(parts));
  const controller = new AbortController();
  await expect(view.scan(view.initialSheetId, { memoryBytes: 524288, signal: controller.signal, progress(state) {
    if (state.part === "sharedStrings" && state.rows === 60 && state.bytes < state.total) controller.abort();
  } })).rejects.toMatchObject({ name: "AbortError" });
  const first: unknown[] = [];
  const data = await view.scan(view.initialSheetId, { memoryBytes: 524288, progress(state) {
    if (state.preview) first.push(state.preview[0]?.result);
  } });
  expect(first).toEqual([{ status: "value", value: "007" }]);
  expect(data.summary(0).other).toBe(60);
  const missing = await openXlsxView(file(sharedSource('<row><c t="s"><v>60003</v></c></row>')));
  await expect(missing.scan(missing.initialSheetId)).rejects.toThrow(/共享字符串索引/u);
  const corrupt = sharedSource('<row><c><v>1</v></c></row>'.repeat(60));
  corrupt["xl/strings.xml"] = strToU8(strFromU8(corrupt["xl/strings.xml"]!).replace("</sst>", "<si></sst>"));
  const bad = await openXlsxView(file(corrupt));
  await expect(bad.scan(bad.initialSheetId)).rejects.toThrow();
});

it("resumes a UTF-8 rich run split across the preview boundary and validates unused entries", async () => {
  const parts = source('<row><c t="s"><v>0</v></c><c t="inlineStr"><is><t>行内</t></is></c></row>');
  const start = `<sst xmlns="${spreadNs}"><si><r><t>`;
  const text = "x".repeat(8191 - start.length) + "金额";
  parts["xl/strings.xml"] = strToU8(start + text + "</t></r><r><t>合计</t></r></si></sst>");
  const view = await openXlsxView(file(parts));
  const result = await view.scan(view.initialSheetId);
  expect(result.read(result.range!).map(c => c.result)).toEqual([
    { status: "value", value: text + "合计" }, { status: "value", value: "行内" }
  ]);
  parts["xl/strings.xml"] = strToU8(start + text + "</t></r></si><si><t>" + "y".repeat(262145) + "</t></si></sst>");
  const over = await openXlsxView(file(parts));
  await expect(over.scan(over.initialSheetId)).rejects.toThrow(/文本过长/u);
});

it("checks the CRC even when the selected sheet needs no shared strings", async () => {
  const bytes = Buffer.from(zipSync(sharedSource('<row><c><v>42</v></c></row>')));
  const path = "xl/strings.xml";
  bytes.writeUInt32LE(1, bytes.indexOf(path) - 30 + 14);
  bytes.writeUInt32LE(1, bytes.lastIndexOf(path) - 46 + 16);
  const view = await openXlsxView(new Blob([new Uint8Array(bytes)]));
  await expect(view.scan(view.initialSheetId)).rejects.toThrow(/校验/u);
});

it("holds automatic opening when another worksheet needs its own scan, even if hidden", async () => {
  const parts = source('<row><c><v>3</v></c></row>');
  const small = await openXlsxView(file(parts));
  expect(small.sheets[0]?.otherSheetsNeedScan).toBe(false);
  parts["xl/worksheets/sheet2.xml"] = strToU8(`<worksheet xmlns="${spreadNs}"><sheetData>${" ".repeat(2 * 1024 * 1024)}</sheetData></worksheet>`);
  const view = await openXlsxView(file(parts));
  expect(view.needsScan).toBe(true);
  expect(view.sheets).toMatchObject([{ name: "订单", otherSheetsNeedScan: true }]);
  const summary = await view.scan(view.initialSheetId);
  expect(summary.summary(0).sum).toBe(3);
  expect(summary.exceedsEditBudget).toBe(false);
});

it("follows relationships, indexes real sparse extents and separates complete aggregates from missing caches", async () => {
  const parts = source(`<row><c t="s"><v>0</v></c><c t="inlineStr"><is><t>金额</t></is></c></row>
    <row r="3"><c r="B3"><v>21.5</v></c><c><f>2+2</f><v/></c><c t="b"><v>1</v></c></row>
    <row r="100001"><c r="B100001"><f>1+1</f><v>2</v></c><c><v>5</v></c></row>`);
  const view = await openXlsxView(file(parts));
  expect(view.sheets.map(item => item.name)).toEqual(["订单"]);
  const data = await view.scan(view.initialSheetId);
  expect(data.range).toMatchObject({ startRow: 0, endRow: 100000, startColumn: 0, endColumn: 3 });
  expect(data.cells).toBe(7);
  expect(data.summary(1)).toMatchObject({ count: 2, sum: 23.5, missing: 0, other: 1 });
  expect(data.summary(2)).toMatchObject({ count: 1, sum: null, missing: 1 });
  expect(data.read({ ...data.range!, endRow: 2 }).map(cell => cell.result)).toEqual([
    { status: "value", value: "0007" }, { status: "value", value: "金额" }, { status: "value", value: 21.5 },
    { status: "unavailable" }, { status: "value", value: true }
  ]);
  expect(() => data.read(data.range!)).toThrow(/范围/u);
  await expect(view.scan("hidden")).rejects.toThrow(/工作表/u);
});

it("cancels before publishing a result, enforces memory and never accesses the full file or unrelated media", async () => {
  const parts = source('<row><c><v>42</v></c></row>');
  parts["xl/media/image.bin"] = new Uint8Array(2 ** 20);
  const blob = new Blob([new Uint8Array(zipSync(parts, { level: 0 }))]);
  const slice = blob.slice.bind(blob);
  blob.arrayBuffer = () => { throw Error("full copy"); };
  blob.slice = (from, to) => {
    expect(to! - from!).toBeLessThanOrEqual(66_000);
    return slice(from, to);
  };
  const view = await openXlsxView(blob);
  await expect(view.scan(view.initialSheetId, { signal: AbortSignal.abort() })).rejects.toMatchObject({ name: "AbortError" });
  await expect(view.scan(view.initialSheetId, { memoryBytes: 1024 })).rejects.toThrow(/内存/u);
  expect((await view.scan(view.initialSheetId)).summary(0).sum).toBe(42);
});

it.each(["../entry", "/absolute", "__proto__", "a\\b"])("rejects unsafe directory paths before reading sheets (%s)", async path => {
  const parts = source("");
  const bytes = Buffer.from(zipSync({ ...parts, ["x".repeat(path.length)]: strToU8("bad") }));
  bytes.write(path, bytes.lastIndexOf("x".repeat(path.length)));
  await expect(openXlsxView(new Blob([new Uint8Array(bytes)]))).rejects.toThrow(/路径/u);
});

it.each(['<row><c t="s"><v>7</v></c></row>', '<row r="2"><c r="A3"/></row>', '<row><c/><c r="A1"/></row>',
  '<row><c t="n"><v>not a number</v></c></row>', '<row><c><v>1</v><v>2</v></c></row>'])("rejects invalid cells %s", async row => {
  const view = await openXlsxView(file(source(row)));
  await expect(view.scan(view.initialSheetId)).rejects.toThrow();
});

it.each(["checksum", "size", "name", "duplicate"])("rejects a damaged %s without publishing a complete index", async fault => {
  const parts = source('<row><c><v>42</v></c></row>');
  const path = "xl/worksheets/details.xml";
  const bytes = Buffer.from(zipSync({ ...parts, ["x".repeat(path.length)]: new Uint8Array() }));
  const local = bytes.indexOf(path) - 30, entry = bytes.lastIndexOf(path) - 46;
  if (fault === "checksum" || fault === "size") {
    const change = fault === "checksum" ? 0 : 8;
    bytes.writeUInt32LE(1, local + 14 + change);
    bytes.writeUInt32LE(1, entry + 16 + change);
  } else if (fault === "duplicate") bytes.write(path, bytes.lastIndexOf("x".repeat(path.length)));
  else bytes.write("z", local + 30);
  await expect((async () => {
    const view = await openXlsxView(new Blob([new Uint8Array(bytes)]));
    return view.scan(view.initialSheetId);
  })()).rejects.toThrow(/校验|路径/u);
});

it("does not reuse a prior scan's blocks after cancellation and preserves the last Excel address", async () => {
  const fileBlob = file(source('<row><c><v>1</v></c></row><row r="1048576"><c r="XFD1048576"><v>5</v></c></row>'));
  const view = await openXlsxView(fileBlob);
  const controller = new AbortController();
  await expect(view.scan(view.initialSheetId, { signal: controller.signal, progress: () => controller.abort() })).rejects.toMatchObject({ name: "AbortError" });
  const result = await view.scan(view.initialSheetId);
  expect(result.read({ ...result.range!, startRow: 1048575, startColumn: 16383 })).toEqual([
    { row: 1048575, column: 16383, result: { status: "value", value: 5 } }]);
});

it("keeps literal leading zeros, formula strings and error values independent of numeric aggregates", async () => {
  const view = await openXlsxView(file(source(`<row><c t="inlineStr"><is><r><t>00</t></r><r><t>05</t></r></is></c>
    <c t="str"><f>"=2"</f><v>=2</v></c><c t="e"><f>1/0</f><v>#DIV/0!</v></c></row>
    <row><c r="C2"><v>42</v></c></row>`)));
  const data = await view.scan(view.initialSheetId);
  expect(data.summary(2)).toMatchObject({ sum: null, count: 1, errors: 1 });
  expect(data.read(data.range!).map(cell => cell.result)).toEqual([
    { status: "value", value: "0005" }, { status: "value", value: "=2" }, { status: "error", code: "#DIV/0!" },
    { status: "value", value: 42 }
  ]);
});

it("flags saved errors with value metadata without treating them as a confirmed image or a number", async () => {
  const view = await openXlsxView(file(source('<row><c t="e" vm="1"><v>#VALUE!</v></c><c t="e"><v>#DIV/0!</v></c></row>')));
  const data = await view.scan(view.initialSheetId);
  expect(data.metadataErrors).toBe(1);
  expect(data.summary(0)).toMatchObject({ count: 0, errors: 1, sum: null });
  expect(data.read(data.range!)[0]!.result).toEqual({ status: "error", code: "#VALUE!" });
});

it("uses source calendars and number formats without counting inline numbers as amounts", async () => {
  const bytes = createXlsx({ version: 1, revision: 0, id: "source", name: "Book", dateSystem: "1904",
    sheets: [{ id: "data", name: "Sheet", cells: [{ row: 0, column: 0, input: { kind: "value", value: 0.5 } },
      { row: 1, column: 0, input: { kind: "value", value: "012" } }],
      formats: [{ row: 0, column: 0, format: { numberFormat: "yyyy-mm-dd" } }] }] });
  const view = await openXlsxView(new Blob([new Uint8Array(bytes)]));
  expect(view.dateSystem).toBe("1904");
  const data = await view.scan(view.initialSheetId);
  expect(data.summary(0)).toMatchObject({ sum: 0.5, count: 1, other: 1 });
  expect(data.read(data.range!)[0]?.numberFormat).toBe("yyyy-mm-dd");
});

it("publishes a partial page independently of full aggregates and handles sparse block boundaries", async () => {
  const rows = Array.from({ length: 16420 }, (_, i) => `<row><c><v>${i}</v></c></row>`).join("");
  const view = await openXlsxView(file(source(rows)));
  const preview: number[] = [];
  const sheet = await view.scan(view.initialSheetId, { progress(state) {
    if (state.preview) preview.push(state.preview.length);
  } });
  expect(preview).toEqual([48]);
  expect(sheet.read({ ...sheet.range!, startRow: 16383, endRow: 16384 }).map(cell => cell.result))
    .toEqual([{ status: "value", value: 16383 }, { status: "value", value: 16384 }]);
  expect(sheet.summary(0)).toMatchObject({ count: 16420, sum: 16420 * 16419 / 2 });
});

it("rejects sources over the view limit before reading any bytes", async () => {
  const over = { size: 256 * 1024 ** 2 + 1, slice: () => { throw Error("unexpected read"); } } as unknown as Blob;
  await expect(openXlsxView(over)).rejects.toThrow(/256 MiB/u);
});

/** @param styles - Children of the native style sheet. @param rows - Numeric rows testing style priority.
 * @returns A workbook with an inherited column format and a nonstandard style part name. */
function formattedSource(styles: string, rows: string) {
  const parts = source(rows);
  const rel = "xl/_rels/workbook.xml.rels", sheet = "xl/worksheets/details.xml";
  parts[rel] = strToU8(strFromU8(parts[rel]!).replace("</Relationships>",
    `<Relationship Id="fmt" Type="${relationshipNs}/styles" Target="formats.xml"/></Relationships>`));
  parts[sheet] = strToU8(strFromU8(parts[sheet]!).replace("<sheetData>", '<cols><col min="1" max="3" style="2"/></cols><sheetData>'));
  parts["xl/formats.xml"] = strToU8(`<styleSheet xmlns="${spreadNs}">${styles}</styleSheet>`);
  return openXlsxView(file(parts));
}

it("resolves explicit zero, disabled row formats and named bases in both preview and extraction", async () => {
  const styles = `<numFmts><numFmt numFmtId="164" formatCode="#,##0.000"/></numFmts>
    <cellStyleXfs><xf numFmtId="0"/><xf numFmtId="164"/></cellStyleXfs>
    <cellXfs><xf/><xf numFmtId="14"/><xf xfId="1" numFmtId="9" applyNumberFormat="false"/>
      <xf xfId="1" numFmtId="9" applyNumberFormat="1"/></cellXfs>`;
  const view = await formattedSource(styles, `<row><c><v>1</v></c><c s="0"><v>2</v></c></row>
    <row s="0" customFormat="1"><c><v>3</v></c></row>
    <row s="1" customFormat="0"><c><v>4</v></c></row>
    <row s="1"><c><v>5</v></c><c s="3"><v>6</v></c></row>`);
  const preview: (string | undefined)[] = [];
  const data = await view.scan(view.initialSheetId, { progress(state) {
    if (state.preview) preview.push(...state.preview.map(cell => cell.numberFormat));
  } });
  const expected = ["#,##0.000", "General", "General", "#,##0.000", "mm-dd-yy", "0%"];
  expect(preview).toEqual(expected);
  expect(data.read(data.range!).map(cell => cell.numberFormat)).toEqual(expected);
  expect(data.summary(0)).toMatchObject({ count: 4, sum: 13 });
});

it("retains only distinct used formats, independent of high native indexes or unselected codes", async () => {
  const styles = '<numFmts><numFmt numFmtId="164" formatCode="' + 'x'.repeat(50000) + '"/></numFmts>'
    + '<cellXfs><xf/><xf numFmtId="4"/>' + '<xf numFmtId="164"/>'.repeat(999) + '<xf numFmtId="4"/></cellXfs>';
  const view = await formattedSource(styles, '<row><c s="1"><v>1</v></c><c s="1001"><v>2</v></c></row>');
  const data = await view.scan(view.initialSheetId, { memoryBytes: 330000 });
  expect(data.indexedBytes).toBe(16384 * 19 + 2 * 192 + 64 + 2 * "#,##0.00".length);
  expect(data.read(data.range!).map(cell => cell.numberFormat)).toEqual(["#,##0.00", "#,##0.00"]);
  const other = await formattedSource(styles, '<row><c><v>3</v></c></row>');
  await expect(other.scan(other.initialSheetId, { memoryBytes: 330000 })).rejects.toThrow(/内存/u);
});

it("keeps the style metadata limit and rejects bad style references before returning totals", async () => {
  const rows = '<row><c s="3"><v>1</v></c></row>';
  for (const [styles, error] of [
    ['<cellXfs><xf/></cellXfs>', /样式索引/u],
    ['<cellXfs>' + '<xf/>'.repeat(65536) + '</cellXfs>', /样式过多/u],
    [' '.repeat(2097152), /样式过大/u]
  ] as const) {
    const view = await formattedSource(styles, rows);
    await expect(view.scan(view.initialSheetId)).rejects.toThrow(error);
  }
});
