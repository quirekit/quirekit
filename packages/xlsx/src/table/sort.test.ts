import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../index";

const sheetId = "sales";
const tablePath = "xl/tables/table1.xml";
const sheetPath = "xl/worksheets/sheet1.xml";
const range = parseWorkbookRange(sheetId, "A1:C6");
const body = parseWorkbookRange(sheetId, "A2:C5");
const keys = [{ column: "B", direction: "asc" }] as const;
const filterKeys = [{ column: "A", source: "font", color: "#A23050", position: "first" }] as const;
const seed: WorkbookSnapshot = { id: "sales", name: "Sales", version: 1, revision: 0, sheets: [{ id: sheetId, name: "Sales",
  cells: [["Item", "Net", "Group"], ["Beta", 50, "East"], ["Hidden", 200, "West"], ["Gamma", 75, "East"],
    ["Alpha", 125, "East"], ["Total", 450, ""]].flatMap((line, row) => line.map((value, column) => ({ row, column, input: { kind: "value", value } }))),
  formats: [{ row: 4, column: 0, format: { color: "#A23050" } }]
}], structuredTables: [{ id: "ledger", name: "Ledger", columns: ["Item", "Net", "Group"], range, header: true, totals: true, showFilter: true,
  filter: { range: parseWorkbookRange(sheetId, "A1:C5"), columns: [{ column: 2, rule: { kind: "values", values: ["East"], blanks: false } }], hiddenRows: [2] },
  sorts: { table: { range: body, keys, caseSensitive: true }, filter: { range: body, keys: filterKeys } } }] };

/** @param modify - XML transformation for a producer variation. @returns Bytes with the other package parts preserved. */
function tableFile(modify: (xml: string) => string): Uint8Array {
  const parts = unzipSync(createXlsx(seed));
  parts[tablePath] = strToU8(modify(strFromU8(parts[tablePath]!)));
  return zipSync(parts);
}

it("keeps direct WPS and nested font criteria as distinct native owners through a filter rewrite", async () => {
  const bytes = tableFile(xml => xml.replace('<autoFilter ref="A1:C5">', '<autoFilter ref="A1:C5"'
    + ' xmlns:et="http://www.wps.cn/officeDocument/2017/etCustomData" et:filterBottomFollowUsedRange="0">')
    .replace('<sortCondition ref="B2:B5"/>', '<sortCondition ref="B1"/>')
    .replace('<tableColumn id="2"', '<tableColumn id="12"'));
  const file = openXlsx("WPS table", bytes);
  expect(file.restrictions).toEqual([]);
  const table = file.snapshot.structuredTables![0]!;
  const id = table.range.sheetId;
  const data = parseWorkbookRange(id, "A2:C5");
  expect(table.sorts).toEqual({ table: { range: data, keys, caseSensitive: true }, filter: { range: data, keys: filterKeys } });
  expect(file.write(file.snapshot)).toEqual(bytes);
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  /** @param name - Native action. @param target - Exact command scope. @param params - Registry arguments. @returns Committed change. */
  async function run(name: string, target: typeof range, params: unknown) {
    return book.commit(book.prepare({ operationId: String(book.revision) + name, baseRevision: book.revision, commands: [{ name, target, params }] }).id);
  }
  try {
    const criteriaOnly = await run("sortRows", data, { keys, header: false });
    expect(criteriaOnly.changedCells).toBe(0);
    const metadata = unzipSync(file.write(book.snapshot()));
    expect(metadata[sheetPath]).toEqual(unzipSync(bytes)[sheetPath]);
    expect(strFromU8(metadata[tablePath]!)).toContain('<sortCondition ref="B2:B5"/>');
    await book.undo("undo-sort-metadata");
    expect(file.write(book.snapshot())).toEqual(bytes);

    await run("reapplyStructuredTableSort", data, { tableId: table.id, scope: "filter" });
    expect([...book.readInputCells(parseWorkbookRange(id, "B2:B6"))].map(({ input }) => input)).toEqual(
      [125, 200, 50, 75, 450].map(value => ({ kind: "value", value })));
    expect(book.filteredRows(id)).toEqual([2]);
    await run("clearStructuredTableFilter", parseWorkbookRange(id, "A1:C5"), { id: table.id });
    const output = file.write(book.snapshot());
    const xml = strFromU8(unzipSync(output)[tablePath]!);
    expect(xml).toMatch(/<autoFilter ref="A1:C5"><sortState ref="A2:C5"><sortCondition ref="A2:A5" sortBy="fontColor" dxfId="\d+"\/><\/sortState><\/autoFilter><sortState ref="A2:C5" caseSensitive="1"><sortCondition ref="B2:B5"\/><\/sortState><tableColumns/u);
    expect(xml).toContain('<tableColumn id="12" name="Net"/>');
    expect(xml).toContain('name="TableStyleMedium2"');
    const reopened = openXlsx("Sorted", output);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.structuredTables?.[0]?.sorts).toEqual(table.sorts);
    expect(reopened.snapshot.structuredTables?.[0]?.filter).toBeUndefined();
  } finally { await book.close(); }
});

it("preserves files with an unsupported native table condition or an out-of-body key", () => {
  for (const replace of ['ref="B2:B5" customList="100,,200"', 'ref="B6"']) {
    const bytes = tableFile(xml => xml.replace('ref="B2:B5"', replace));
    const file = openXlsx("Unmodeled table sort", bytes);
    expect(file.restrictions).toContain("结构化表");
    expect(file.snapshot.structuredTables).toBeUndefined();
    expect(file.write(file.snapshot)).toEqual(bytes);
  }
});
