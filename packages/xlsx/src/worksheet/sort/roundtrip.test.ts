import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../../index";

const path = "xl/worksheets/sheet1.xml";
const id = "orders";
const filter = parseWorkbookRange(id, "A1:C5");
const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "orders", name: "Order ledger", sheets: [{
  id, name: "Orders", autoFilter: { range: filter, columns: [{ column: 2, rule: { kind: "values", values: ["North", "East"], blanks: false } }], hiddenRows: [2] },
  cells: [
    ["Order", "Amount", "Region", "", "Beta", "Alpha", "Gamma"],
    ["Alpha", 50, "North", "", 3, 1, 1], ["Beta", 70, "West", "", 60, 40, 70],
    ["Gamma", 90, "North"], ["Delta", 120, "East"]
  ].flatMap((line, row) => line.map((value, column) => ({ row, column, input: { kind: "value" as const, value } })))
}] };

/** @param workbook - Fixture input. @param edit - Producer's physical XML representation. @returns Package with original non-sheet entries. */
function changeSheet(workbook: Uint8Array, edit: (xml: string) => string): Uint8Array {
  const parts = unzipSync(workbook);
  parts[path] = strToU8(edit(strFromU8(parts[path]!)));
  return zipSync(parts);
}

it("reads both native owners, reapplies just the saved filter sort, and writes relocated conditions", async () => {
  const original = changeSheet(createXlsx(seed), xml => xml.replace("</autoFilter>",
    '<sortState ref="A2:C5"><sortCondition ref="B2"/></sortState></autoFilter>'
    + '<sortState ref="E1:G3" columnSort="true" caseSensitive="1" sortMethod="stroke"><sortCondition ref="E2" customList="3,1"/>'
    + '<sortCondition ref="E3:G3" descending="1"/></sortState>'));
  const file = openXlsx("Orders", original);
  expect(file.restrictions).toEqual([]);
  const { id: sheetId, sorts } = file.snapshot.sheets[0]!;
  const body = parseWorkbookRange(sheetId, "A2:C5");
  const criteria = { range: body, keys: [{ column: "B", direction: "asc" }] };
  expect(sorts).toEqual({ filter: criteria, worksheet: { axis: "column", range: parseWorkbookRange(sheetId, "E1:G3"), caseSensitive: true, sortMethod: "stroke",
    keys: [{ row: 2, direction: "asc", customList: ["3", "1"] }, { row: 3, direction: "desc" }] } });
  expect(file.write(file.snapshot)).toEqual(original);
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance, sortRestrictions: file.sortRestrictions,
    axisRestrictions: file.axisRestrictions });
  /** @param name - Native command. @param range - A1 target. @param params - Registry payload. @returns Published operation. */
  async function edit(name: string, range: string, params: unknown) {
    const change = book.prepare({ operationId: String(book.revision) + name, baseRevision: book.revision,
      commands: [{ name, target: parseWorkbookRange(sheetId, range), params }] });
    return book.commit(change.id);
  }
  /** @returns Values in physical row order, including the hidden row. */
  function amounts() {
    return [...book.readInputCells(parseWorkbookRange(sheetId, "B2:B5"))].map(cell => cell.input);
  }
  try {
    const keys = [...criteria.keys, { column: "C", direction: "desc" }];
    const change = await edit("sortRows", "A2:C5", { header: false, scope: "filter", keys });
    expect(change).toMatchObject({ changedCells: 0, sortChanges: [{ after: { filter: { keys } } }] });
    const updated = openXlsx("Criteria only", file.write(book.snapshot()));
    expect(updated.snapshot.sheets[0]?.cells).toEqual(file.snapshot.sheets[0]?.cells);
    expect(updated.snapshot.sheets[0]?.sorts).toEqual({ ...sorts, filter: { range: body, keys } });
    await book.undo("undo-criteria");
    expect(file.write(book.snapshot())).toEqual(original);

    await edit("setCells", "B5", { value: 35 });
    await edit("reapplyWorksheetFilter", "A1:C5", {});
    expect(amounts()).toEqual([50, 70, 90, 35].map(value => ({ kind: "value", value })));
    await edit("reapplyWorksheetSort", "A2:C5", { scope: "filter" });
    expect(amounts()).toEqual([35, 70, 50, 90].map(value => ({ kind: "value", value })));
    expect(book.filteredRows(sheetId)).toEqual([2]);
    await edit("insertColumns", "B1", { position: "before" });
    const relocated = book.snapshot().sheets[0]!.sorts;
    expect(relocated?.filter).toEqual({ range: parseWorkbookRange(sheetId, "A2:D5"), keys: [{ column: "C", direction: "asc" }] });
    expect(relocated?.worksheet?.range).toEqual(parseWorkbookRange(sheetId, "F1:H3"));
    await book.undo("undo-insertion");
    expect(book.snapshot().sheets[0]?.sorts).toEqual(sorts);
    await book.redo("redo-insertion");
    const bytes = file.write(book.snapshot());
    const xml = strFromU8(unzipSync(bytes)[path]!);
    expect(xml).toContain('<sortState ref="A2:D5"><sortCondition ref="C2:C5"/></sortState></autoFilter><sortState ref="F1:H3"');
    expect(xml).toContain('sortMethod="stroke"><sortCondition ref="F2:H2" customList="3,1"/>');
    expect(xml).toContain('<sortCondition ref="F3:H3" descending="1"/>');
    const saved = openXlsx("Reopened", bytes);
    expect(saved.restrictions).toEqual([]);
    expect(saved.snapshot.sheets[0]?.sorts).toEqual(relocated);
    expect(saved.snapshot.sheets[0]?.autoFilter?.hiddenRows).toEqual([2]);
    await edit("duplicateWorksheet", "A1", { name: "Copy" });
    const copy = book.snapshot().sheets[1]!;
    expect(copy.sorts?.filter?.range).toEqual(parseWorkbookRange(copy.id, "A2:D5"));
    expect(copy.sorts?.worksheet?.range).toEqual(parseWorkbookRange(copy.id, "F1:H3"));
    await book.undo("undo-copy");
    expect(book.snapshot().sheets).toHaveLength(1);
  } finally { await book.close(); }
});

it("canonicalizes the WPS font-color heading reference and keeps unrelated native sort criteria intact", async () => {
  const sheet = seed.sheets[0]!;
  const criteria = { range: parseWorkbookRange(id, "A2:C5"), keys: [{ column: "A", source: "font", color: "#D73434", position: "last" }] } as const;
  const authored = createXlsx({ ...seed, sheets: [{ ...sheet, sorts: { filter: criteria } }] });
  const wps = changeSheet(authored, xml => xml.replace('<autoFilter ref="A1:C5">', '<autoFilter ref="A1:C5"'
    + ' xmlns:et="http://www.wps.cn/officeDocument/2017/etCustomData" et:filterBottomFollowUsedRange="0">')
    .replace('ref="A2:A5" sortBy="fontColor"', 'ref="A1" sortBy="fontColor"'));
  const source = openXlsx("WPS", wps);
  expect(source.restrictions).toEqual([]);
  expect(source.snapshot.sheets[0]?.sorts?.filter).toMatchObject({ keys: criteria.keys });
  expect(source.write(source.snapshot)).toEqual(wps);

  const unknown = changeSheet(authored, xml => xml.replace("</worksheet>",
    '<sortState ref="E1:G3" columnSort="1"><sortCondition ref="E2" customList="B,,A"/></sortState></worksheet>'));
  const file = openXlsx("Preserved", unknown);
  expect(file.snapshot.sheets[0]?.sorts?.worksheet).toBeUndefined();
  const { id: sheetId } = file.snapshot.sheets[0]!;
  expect(file.sortRestrictions?.get(sheetId)).toContain("原生排序状态");
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    await book.commit(book.prepare({ operationId: "preserve-custom-order", baseRevision: 0,
      commands: [{ name: "setCells", target: parseWorkbookRange(sheetId, "I1"), params: { value: "Notes" } }] }).id);
    const saved = file.write(book.snapshot());
    expect(strFromU8(unzipSync(saved)[path]!)).toContain('<sortCondition ref="E2" customList="B,,A"/>');
  } finally { await book.close(); }
});
