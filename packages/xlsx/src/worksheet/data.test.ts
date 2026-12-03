import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, workbookDateSerial, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it, vi } from "vitest";
import { createXlsx, openXlsx } from "../index";

const sheetPath = "xl/worksheets/sheet1.xml";
const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "ledger", name: "Ledger", sheets: [
  { id: "orders", name: "Orders", cells: [
    ["Order", "Amount", "Region"], ["0007", 20, "South"], ["0008", 1, "East"], ["0009", 5, "East"], ["0010", 20, "North"], ["0011", 40, "South"]
  ].flatMap((values, row) => values.map((value, column) => ({ row, column, input: { kind: "value" as const, value } }))),
  formats: [{ row: 1, column: 1, format: { background: "#DDEBDD" } }, { row: 1, column: 3, format: { bold: true } }] }
] };

/** @param autoFilter - Optional producer XML for the worksheet's filter. @returns Native OOXML fixture with row height and manual hiding. */
function nativeWorkbook(autoFilter = ""): Uint8Array {
  const parts = unzipSync(createXlsx(seed));
  parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!)
    .replace('<row r="2">', '<row r="2" ht="34" customHeight="1">')
    .replace('<row r="3">', '<row r="3" hidden="1">')
    .replace("</worksheet>", autoFilter + "</worksheet>"));
  return zipSync(parts);
}

it("moves native styled cells, keeps row properties, and round-trips filter-specific hiding independently of manually hidden rows", async () => {
  const file = openXlsx("Orders", nativeWorkbook());
  const id = file.snapshot.sheets[0]!.id;
  const target = parseWorkbookRange(id, "A1:D6");
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance, sortRestrictions: file.sortRestrictions });
  try {
    const edit = workbook.prepare({ operationId: "order-and-filter", baseRevision: 0, commands: [
      { name: "sortRows", target, params: { header: true, keys: [{ column: "B", direction: "asc" }] } },
      { name: "setWorksheetFilter", target, params: { columns: [{ column: "C", rule: { kind: "values", values: ["South"], blanks: false } }] } },
      { name: "setCells", target: parseWorkbookRange(id, "C2"), params: { cells: [[{ kind: "value", value: "South" }]] } }
    ] });
    await workbook.commit(edit.id);
    const exported = file.write(workbook.snapshot());
    const data = unzipSync(exported);
    const native = strFromU8(data[sheetPath]!);
    expect(native).toContain('<autoFilter ref="A1:D6"><filterColumn colId="2"><filters><filter val="South"/>');
    expect(native).toMatch(/<row r="2" ht="34" customHeight="1" hidden="1">/u);
    expect(native).toContain('<qkf:visibility ref="A1:D6"');
    expect(strFromU8(data["xl/workbook.xml"]!)).toContain("'Orders'!$A$1:$D$6");

    const saved = openXlsx("Check", exported);
    expect(saved.restrictions).toEqual([]);
    expect(saved.snapshot.sheets[0]?.autoFilter?.hiddenRows).toEqual([1, 2, 4]);
    const layout = saved.appearance.sheets.get(id)!;
    expect(layout.rows.get(1)?.hidden).toBe(false);
    expect(layout.rows.get(2)?.hidden).toBe(true);
    expect(saved.appearance.styles[layout.cellStyles[3]![1]!]?.background).toBe("#DDEBDD");
    expect(saved.appearance.styles[layout.cellStyles[3]![3]!]?.bold).toBe(true);
    expect(saved.snapshot.sheets[0]?.cells.find(cell => cell.row === 1 && cell.column === 0)?.input).toMatchObject({ value: "0009" });

    const reopened = await openWorkbook(saved.snapshot, { appearance: saved.appearance });
    try {
      const reset = reopened.prepare({ operationId: "clear", baseRevision: 0, commands: [{ name: "clearWorksheetFilter", target, params: {} }] });
      await reopened.commit(reset.id);
      const cleared = openXlsx("Cleared", saved.write(reopened.snapshot()));
      expect(cleared.snapshot.sheets[0]?.autoFilter?.columns).toEqual([]);
      expect([...cleared.appearance.sheets.get(id)!.rows].filter(([, properties]) => properties.hidden).map(([row]) => row)).toEqual([2]);
    } finally { await reopened.close(); }
  } finally { await workbook.close(); }
});

it("uses only native XLSX fields when row ownership can be recovered", async () => {
  const file = openXlsx("Ordinary filter", nativeWorkbook());
  const { snapshot, appearance } = file;
  const id = snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(snapshot, { appearance });
  try {
    const target = parseWorkbookRange(id, "A1:C6");
    const review = workbook.prepare({ operationId: "show-east", baseRevision: 0, commands: [{
      name: "setWorksheetFilter", target, params: { columns: [{ column: "C", rule: { kind: "values", values: ["East"], blanks: false } }] }
    }] });
    await workbook.commit(review.id);
    const bytes = file.write(workbook.snapshot());
    expect(strFromU8(unzipSync(bytes)[sheetPath]!)).not.toContain("qkf:visibility");

    const reloaded = openXlsx("Round trip", bytes);
    expect(reloaded.restrictions).toEqual([]);
    expect(reloaded.snapshot.sheets[0]?.autoFilter?.hiddenRows).toEqual([1, 4, 5]);
    expect(reloaded.appearance.sheets.get(id)?.rows.get(2)?.hidden).toBe(true);
  } finally { await workbook.close(); }
});

it("keeps patterned and white cells distinct from no fill when sorting imported records", async () => {
  const sheet = seed.sheets[0]!;
  const parts = unzipSync(createXlsx({ ...seed, sheets: [{ ...sheet, formats: [
    ...sheet.formats!, { row: 4, column: 1, format: { background: "#FFFFFF" } }
  ] }] }));
  const stylePath = "xl/styles.xml";
  const stylesheet = strFromU8(parts[stylePath]!);
  const patterned = stylesheet.replace('<patternFill patternType="solid"><fgColor rgb="FFDDEBDD"',
    '<patternFill patternType="lightGrid"><fgColor rgb="FFDDEBDD"');
  expect(patterned).not.toBe(stylesheet);
  parts[stylePath] = strToU8(patterned);
  const source = openXlsx("Patterned fill", zipSync(parts));
  const id = source.snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(source.snapshot, { appearance: source.appearance });
  try {
    expect(workbook.sortColorChoices(parseWorkbookRange(id, "B2:B6"), "fill")).toEqual([{ color: null, count: 3 }, { color: "#FFFFFF", count: 1 }]);
    const target = parseWorkbookRange(id, "A1:B6");
    const candidate = workbook.prepare({ operationId: "no-fill-first", baseRevision: 0, commands: [
      { name: "sortRows", target, params: { header: true, keys: [{ column: "B", source: "fill", color: null, position: "first" }] } }
    ] });
    await workbook.commit(candidate.id);
    const output = source.write(workbook.snapshot());
    const reopened = openXlsx("Sorted", output);
    expect(reopened.snapshot.sheets[0]?.cells.filter(cell => cell.column === 0).map(({ input }) => input)).toEqual(
      ["Order", "0008", "0009", "0011", "0007", "0010"].map(value => ({ kind: "value", value })));
    expect(strFromU8(unzipSync(output)[stylePath]!)).toContain('<patternFill patternType="lightGrid">');
  } finally { await workbook.close(); }
});

it("accepts native numeric comparisons and preserves unsupported producer filters unchanged", () => {
  const understood = openXlsx("Known", nativeWorkbook('<autoFilter ref="A1:D6"><filterColumn colId="1">'
    + '<customFilters and="1"><customFilter operator="greaterThanOrEqual" val="5"/><customFilter operator="lessThan" val="30"/></customFilters>'
    + "</filterColumn></autoFilter>"));
  expect(understood.restrictions).toEqual([]);
  expect(understood.snapshot.sheets[0]?.autoFilter).toMatchObject({ hiddenRows: [2], columns: [
    { column: 1, rule: { kind: "custom", join: "all", conditions: [{ operator: "gte", value: "5" }, { operator: "lt", value: "30" }] } }
  ] });

  const bytes = nativeWorkbook('<autoFilter ref="A1:D6"><filterColumn colId="1"><dynamicFilter type="aboveAverage" val="20"/></filterColumn></autoFilter>');
  const unsupported = openXlsx("Unknown", bytes);
  expect(unsupported.restrictions.join()).toMatch(/暂未支持的列条件/u);
  expect(unsupported.write(unsupported.snapshot)).toEqual(bytes);
});

it("round-trips a WPS following range and the earlier applied mask after an append", async () => {
  const bytes = nativeWorkbook('<autoFilter ref="A1:C6" xmlns:etc="http://www.wps.cn/officeDocument/2017/etCustomData"'
    + ' etc:filterBottomFollowUsedRange="1"><filterColumn colId="2"><customFilters><customFilter val="South"/>'
    + '</customFilters></filterColumn><extLst/></autoFilter>');
  const file = openXlsx("Following", bytes);
  const sheet = file.snapshot.sheets[0]!;
  expect(file.restrictions).toEqual([]);
  expect(sheet.autoFilter).toMatchObject({ followUsedRows: true, hiddenRows: [2] });
  expect(file.write(file.snapshot)).toEqual(bytes);
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const target = parseWorkbookRange(sheet.id, "C11");
    await book.commit(book.prepare({ operationId: "extend-filter-range", baseRevision: 0,
      commands: [{ name: "setCells", target, params: { value: "West" } }] }).id);
    const output = file.write(book.snapshot());
    const xml = strFromU8(unzipSync(output)[sheetPath]!);
    expect(xml).toContain('<autoFilter ref="A1:C11"');
    expect(xml).toContain('etc:filterBottomFollowUsedRange="1"');
    expect(openXlsx("Reopened", output).snapshot.sheets[0]?.autoFilter).toEqual(book.autoFilter(sheet.id));
    expect(book.filteredRows(sheet.id)).toEqual([2]);
    await book.undo("revert-filter-range");
    expect(file.write(book.snapshot())).toEqual(bytes);
  } finally { await book.close(); }
});

it("preserves original row flags when a relative date criterion has no saved bounds", () => {
  const bytes = nativeWorkbook('<autoFilter ref="A1:D6"><filterColumn colId="1"><dynamicFilter type="lastMonth"/></filterColumn></autoFilter>');
  const file = openXlsx("Undated row flags", bytes);
  expect(file.restrictions.join()).toMatch(/缺少上次应用的区间/u);
  expect(file.snapshot.sheets[0]?.autoFilter).toMatchObject({ hiddenRows: [],
    columns: [{ column: 1, rule: { kind: "relativeDate", preset: "lastMonth" } }] });
  expect(file.write(file.snapshot)).toEqual(bytes);
});

it.each(["serial", "iso"])("recovers the saved date window in %s form and writes recalculated native bounds", async (encoding) => {
  const dateSystem: "1900" | "1904" = encoding === "serial" ? "1900" : "1904";
  const sunday = workbookDateSerial(2026, 11, 29, dateSystem);
  const rows = [["日期", "记录"], [sunday, "周日"], [sunday + 1.75, "午夜之前"], [sunday + 7, "下周"], [sunday + 2, "手工隐藏"]];
  const workbook = { ...seed, dateSystem, sheets: [{
    id: "orders", name: "Orders", cells: rows.flatMap((values, row) => values.map((value, column) => ({
      row, column, input: { kind: "value" as const, value }
    }))), formats: rows.slice(1).map((_, index) => ({ row: index + 1, column: 0, format: { numberFormat: "yyyy-mm-dd hh:mm" } }))
  }] };
  const parts = unzipSync(createXlsx(workbook));
  const bounds = encoding === "serial" ? `val="${sunday}" maxVal="${sunday + 7}"`
    : 'valIso="2026-11-29T00:00:00" maxValIso="2026-12-06T00:00:00Z"';
  parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!)
    .replace(/<row r="([45])">/gu, '<row r="$1" hidden="1">')
    .replace("</worksheet>", `<autoFilter ref="A1:B5"><filterColumn colId="0"><dynamicFilter type="thisWeek" ${bounds}/></filterColumn><extLst/></autoFilter></worksheet>`));
  const file = openXlsx("Relative dates", zipSync(parts));
  const sheetId = file.snapshot.sheets[0]!.id;
  const target = parseWorkbookRange(sheetId, "A1:B5");
  const rule = { kind: "relativeDate", preset: "thisWeek" };
  expect(file.restrictions).toEqual([]);
  expect(file.snapshot.sheets[0]?.autoFilter).toMatchObject({
    columns: [{ rule, dateWindow: { start: sunday, end: sunday + 7 } }], hiddenRows: [3]
  });
  expect(file.appearance.sheets.get(sheetId)?.rows.get(4)?.hidden).toBe(true);
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(new Date(2026, 11, 7, 12));
    expect(book.autoFilter(sheetId)?.hiddenRows).toEqual([3]);
    const draft = book.prepare({ operationId: "reapply-next-week", baseRevision: 0,
      commands: [{ name: "reapplyWorksheetFilter", target, params: {} }] });
    await book.commit(draft.id);
    expect(book.autoFilter(sheetId)).toMatchObject({ hiddenRows: [1, 2, 4],
      columns: [{ rule, dateWindow: { start: sunday + 7, end: sunday + 14 } }] });
    const output = file.write(book.snapshot());
    const xml = strFromU8(unzipSync(output)[sheetPath]!);
    expect(xml).toContain(`<dynamicFilter type="thisWeek" val="${sunday + 7}" maxVal="${sunday + 14}"/>`);
    const saved = openXlsx("Reapplied", output);
    expect(saved.snapshot.sheets[0]?.autoFilter).toEqual(book.autoFilter(sheetId));
    expect(saved.appearance.sheets.get(sheetId)?.rows.get(4)?.hidden).toBe(true);
  } finally { vi.useRealTimers(); await book.close(); }
});

it("reads and writes native calendar groups, numerical cutoffs and manual row ownership", async () => {
  const january = workbookDateSerial(2026, 1, 15, "1904");
  const initial = { ...seed, dateSystem: "1904" as const, sheets: [{ id: "orders", name: "订单", cells: [
    ["日期", "金额"], [january + 0.5, 80], [january, 80], [january + 31, 900], ["待定", 80], ["", 10], [january, 100]
  ].flatMap((values, row) => values.map((value, column) => ({ row, column, input: { kind: "value" as const, value } }))),
  formats: [1, 3, 6].map(row => ({ row, column: 0, format: { numberFormat: 'yyyy"年"m"月"d"日" h:mm' } })) }] };
  const parts = unzipSync(createXlsx(initial));
  parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!)
    .replace(/<row r="([3467])">/gu, '<row r="$1" hidden="1">')
    .replace("</worksheet>", '<autoFilter ref="A1:B7"><filterColumn colId="0"><filters blank="1" calendarType="gregorian">'
      + '<filter val="待定"/><dateGroupItem year="2026" month="1" dateTimeGrouping="month"/></filters></filterColumn>'
      + '<filterColumn colId="1"><top10 val="3"/></filterColumn></autoFilter></worksheet>'));
  const source = openXlsx("Calendar and rank", zipSync(parts));
  const id = source.snapshot.sheets[0]!.id;
  expect(source.restrictions).toEqual([]);
  expect(source.snapshot.sheets[0]?.autoFilter).toMatchObject({
    hiddenRows: [2, 3, 5], columns: [
      { column: 0, rule: { kind: "values", values: ["待定"], blanks: true, dates: ["2026-01"] } },
      { column: 1, rule: { kind: "rank", order: "top", unit: "items", count: 3 }, cutoff: 80 }
    ]
  });
  expect(source.appearance.sheets.get(id)?.rows.get(6)?.hidden).toBe(true);
  const workbook = await openWorkbook(source.snapshot, { appearance: source.appearance });
  try {
    const target = parseWorkbookRange(id, "A1:B7");
    const preview = workbook.prepare({ operationId: "smallest-with-date", baseRevision: workbook.revision, commands: [
      { name: "setWorksheetFilter", target, params: { columns: [
        { column: "A", rule: { kind: "values", values: ["待定"], blanks: true, dates: ["2026-01-15"] } },
        { column: "B", rule: { kind: "rank", order: "bottom", unit: "percent", count: 25 } }
      ] } }
    ] });
    await workbook.commit(preview.id);
    const exported = source.write(workbook.snapshot());
    const native = strFromU8(unzipSync(exported)[sheetPath]!);
    expect(native).toContain('<dateGroupItem year="2026" dateTimeGrouping="day" month="1" day="15"/>');
    expect(native).toContain('<top10 top="0" percent="1" val="25" filterVal="80"/>');
    const saved = openXlsx("Saved criteria", exported);
    expect(saved.restrictions).toEqual([]);
    expect(saved.snapshot.sheets[0]?.autoFilter).toEqual(workbook.autoFilter(id));
    expect(saved.snapshot.sheets[0]?.autoFilter?.hiddenRows).toEqual([2, 3, 6]);
    expect(saved.appearance.sheets.get(id)?.rows.get(6)?.hidden).toBe(true);
  } finally { await workbook.close(); }
});

it("restores color criteria from native differential styles and retains manual row ownership", async () => {
  const parts = unzipSync(createXlsx(seed));
  const stylesPath = "xl/styles.xml";
  parts[stylesPath] = strToU8(strFromU8(parts[stylesPath]!).replace("</styleSheet>",
    '<dxfs count="1"><dxf><fill><patternFill patternType="solid"><fgColor rgb="FFDDEBDD"/></patternFill></fill></dxf></dxfs></styleSheet>'));
  parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!)
    .replace(/<row r="([2356])">/gu, '<row r="$1" hidden="1">')
    .replace("</worksheet>", '<autoFilter ref="A1:C6"><filterColumn colId="1"><colorFilter dxfId="0"/></filterColumn></autoFilter></worksheet>'));
  const source = openXlsx("Color fixture", zipSync(parts));
  const id = source.snapshot.sheets[0]!.id;
  const range = parseWorkbookRange(id, "A1:C6");
  const column = { column: 1, rule: { kind: "color", source: "fill", color: "#DDEBDD" } };
  expect(source.restrictions).toEqual([]);
  expect(source.snapshot.sheets[0]?.autoFilter).toEqual({ range, columns: [column], hiddenRows: [2, 4, 5] });
  expect(source.appearance.sheets.get(id)?.rows.get(1)?.hidden).toBe(true);

  const workbook = await openWorkbook(source.snapshot, { appearance: source.appearance });
  try {
    const match = parseWorkbookRange(id, "B3");
    const painted = workbook.prepare({ baseRevision: 0, operationId: "recolor", commands: [{
      name: "setCellFormat", target: match, params: { background: "#DDEBDD" }
    }] });
    await workbook.commit(painted.id);
    const saved = openXlsx("Color result", source.write(workbook.snapshot()));
    expect(saved.restrictions).toEqual([]);
    expect(saved.snapshot.sheets[0]?.autoFilter).toEqual({ range, columns: [column], hiddenRows: [2, 4, 5] });
    expect(saved.appearance.sheets.get(id)?.rows.get(1)?.hidden).toBe(true);

    const filter = workbook.prepare({ baseRevision: workbook.revision, operationId: "new-colors", commands: [{
      name: "reapplyWorksheetFilter", target: range, params: {}
    }] });
    await workbook.commit(filter.id);
    expect(workbook.autoFilter(id)?.hiddenRows).toEqual([3, 4, 5]);
    const reapplied = openXlsx("Reapplied colors", source.write(workbook.snapshot()));
    expect(reapplied.snapshot.sheets[0]?.autoFilter).toEqual(workbook.autoFilter(id));
    expect(reapplied.appearance.sheets.get(id)?.rows.get(1)?.hidden).toBe(true);
  } finally { await workbook.close(); }
});

it("reads WPS font color criteria and preserves ambiguous native conditional row flags", async () => {
  const parts = unzipSync(createXlsx(seed));
  const stylesPath = "xl/styles.xml";
  parts[stylesPath] = strToU8(strFromU8(parts[stylesPath]!).replace("</styleSheet>",
    '<dxfs count="2"><dxf><fill><patternFill patternType="solid"><fgColor rgb="FFD73434"/><bgColor rgb="FFFFFFFF"/></patternFill></fill></dxf>'
    + '<dxf><font><color rgb="FFD73434"/></font></dxf></dxfs></styleSheet>'));
  parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!)
    .replace(/<row r="([345])">/gu, '<row r="$1" hidden="1">')
    .replace("</worksheet>", '<autoFilter ref="A1:C6" xmlns:et="http://www.wps.cn/officeDocument/2017/etCustomData" et:filterBottomFollowUsedRange="0">'
      + '<filterColumn colId="1"><colorFilter dxfId="0" cellColor="0"/></filterColumn><extLst/></autoFilter>'
      + '<conditionalFormatting sqref="B2:B6"><cfRule type="cellIs" dxfId="1" priority="1" operator="greaterThan"><formula>30</formula></cfRule></conditionalFormatting></worksheet>'));
  const bytes = zipSync(parts);
  const file = openXlsx("WPS conditional color", bytes);
  const { id, autoFilter } = file.snapshot.sheets[0]!;
  expect(autoFilter?.columns).toEqual([{ column: 1, rule: { kind: "color", source: "font", color: "#D73434" } }]);
  expect(file.restrictions).toEqual(["条件格式着色筛选需要原件保全"]);
  expect(file.write(file.snapshot)).toEqual(bytes);
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance, isEditable: () => false });
  try {
    expect(book.readDataColor({ sheetId: id, row: 5, column: 1 }, "font")).toBe("#D73434");
    expect(book.readDataColor({ sheetId: id, row: 1, column: 1 }, "font")).toBe("#000000");
    expect([2, 3, 4].every(row => book.isCellHidden({ sheetId: id, row, column: 1 }))).toBe(true);
    expect(book.isCellHidden({ sheetId: id, row: 1, column: 1 })).toBe(false);
  } finally { await book.close(); }
});
