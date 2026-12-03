import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../index";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSnapshot } from "@quirekit/workbook";

const range = parseWorkbookRange("data", "A1:B4");
const table = { id: "orders", name: "Revenue", range, columns: ["Product", "Net"], header: true, totals: false, showFilter: true } as const;
const seed: WorkbookSnapshot = { id: "totals", name: "Native totals", version: 1, revision: 0, structuredTables: [table], sheets: [{
  id: "data", name: "Data", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "Product" } },
    { row: 0, column: 1, input: { kind: "value", value: "Net" } },
    { row: 1, column: 1, input: { kind: "value", value: 7 } },
    { row: 2, column: 1, input: { kind: "value", value: 12 } },
    { row: 3, column: 1, input: { kind: "value", value: 8 } },
    { row: 4, column: 1, input: { kind: "value", value: 99 } }
  ]
}] };

it("saves native visible totals and restores regular formulas and labels after reopening a hidden row", async () => {
  const saved = createXlsx(seed);
  const file = openXlsx("Totals", saved);
  const definition = file.snapshot.structuredTables![0]!;
  const { id, range: target } = definition;
  const { sheetId } = target;
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance, cellShiftRestrictions: file.cellShiftRestrictions });
  /** @param operationId - Test edit. @param commands - Atomic operation(s). @returns Applied revision. */
  const apply = (operationId: string, ...commands: WorkbookCommandCall[]) => book.commit(book.prepare({
    operationId, baseRevision: book.revision, commands
  }).id);
  try {
    expect(file.restrictions).toEqual([]);
    expect(file.cellShiftRestrictions.get(sheetId)).toBeUndefined();
    await apply("show", { name: "setStructuredTableTotals", target, params: { id, visible: true,
      columns: [{ column: "B", aggregation: "sum" }] } },
      { name: "setCells", target: parseWorkbookRange(sheetId, "A5"), params: { value: "合计" } });
    const visible = file.write(book.snapshot());
    const layout = strFromU8(unzipSync(visible)["xl/tables/table1.xml"]!);
    expect(layout).toMatch(/ref="A1:B5"/u);
    expect(layout).toContain('totalsRowCount="1"');
    expect(layout).toContain('totalsRowFunction="sum"');
    expect(layout).toContain('totalsRowLabel="合计"');
    expect(layout).toContain('<autoFilter ref="A1:B4"');
    expect(openXlsx("Totals", visible).snapshot.sheets[0]?.cells).toEqual(expect.arrayContaining([
      { row: 4, column: 1, input: { kind: "formula", formula: "=SUBTOTAL(109,[Net])" } },
      { row: 5, column: 1, input: { kind: "value", value: 99 } }
    ]));
    await apply("custom", { name: "setCells", target: parseWorkbookRange(sheetId, "B5"), params: { formula: "=SUM([Net])*2" } });
    await apply("hide", { name: "setStructuredTableTotals", target, params: { id, visible: false } });
    const hidden = file.write(book.snapshot());
    const serialized = strFromU8(unzipSync(hidden)["xl/tables/table1.xml"]!);
    expect(serialized).toContain('totalsRowFunction="custom"');
    expect(serialized).toContain("<totalsRowFormula>SUM([Net])*2</totalsRowFormula>");
    expect(serialized).not.toContain('totalsRowCount="1"');
    const reopened = openXlsx("Totals", hidden);
    expect(reopened.restrictions).toEqual([]);
    const remaining = reopened.snapshot.structuredTables![0]!;
    expect(remaining.hiddenTotals).toEqual([
      { column: 0, input: { kind: "label", text: "合计" } },
      { column: 1, input: { kind: "formula", formula: "=SUM([Net])*2" } }
    ]);
    const next = await openWorkbook(reopened.snapshot, { appearance: reopened.appearance, cellShiftRestrictions: reopened.cellShiftRestrictions });
    try {
      await next.commit(next.prepare({ operationId: "restore-after-rename", baseRevision: next.revision, commands: [
        { name: "setCells", target: parseWorkbookRange(remaining.range.sheetId, "B1"), params: { value: "Net [USD]" } },
        { name: "setStructuredTableTotals", target: remaining.range, params: { id: remaining.id, visible: true } }
      ] }).id);
      expect(next.readCell({ sheetId: remaining.range.sheetId, row: 4, column: 1 }).input).toMatchObject({ formula: "=SUM([[Net '[USD']]])*2" });
      expect(next.readCell({ sheetId: remaining.range.sheetId, row: 5, column: 1 }).input).toMatchObject({ value: 99 });
      expect(openXlsx("Totals", reopened.write(next.snapshot())).snapshot.structuredTables?.[0]?.totals).toBe(true);
    } finally { await next.close(); }
    await book.undo("undo-hide");
    expect(book.readCell({ sheetId, row: 4, column: 1 }).input).toMatchObject({ formula: "=SUM([Net])*2" });
    await book.undo("undo-custom");
    await book.undo("undo-show");
    expect(file.write(book.snapshot())).toEqual(saved);
  } finally { await book.close(); }
});
