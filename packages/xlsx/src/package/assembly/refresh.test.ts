import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const workbookPart = "xl/workbook.xml";
const neighbor = '<ext uri="{B58B0392-4F1F-4190-BB64-5DF3571DCE5F}">'
  + '<calcFeatures xmlns="http://schemas.microsoft.com/office/spreadsheetml/2018/calcfeatures">'
  + '<feature name="microsoft.com:Single"/></calcFeatures></ext>';

/** @param enabled - Initial refresh policy for the first result.
 * @returns A saved workbook with two independent merge settings and an unrelated extension. */
function ledger(enabled: boolean): Uint8Array {
  const sources = [{ sheetId: "north", range: "A1" }, { sheetId: "south", range: "A1" }];
  const snapshot: WorkbookSnapshot = {
    id: "sales", version: 1, name: "Sales", revision: 0,
    sheets: [
      { id: "north", name: "North", cells: [{ row: 0, column: 0, input: { kind: "value", value: 7 } }] },
      { id: "south", name: "South", cells: [{ row: 0, column: 0, input: { kind: "value", value: 5 } }] },
      ...["Monthly", "Archive"].map(id => ({ id, name: id, cells: [
        { row: 0, column: 0, input: { kind: "value" as const, value: 7 } },
        { row: 1, column: 0, input: { kind: "value" as const, value: 5 } }
      ] })),
      { id: "totals", name: "Totals", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=SUM(Monthly!A1:A2)" } }] }
    ],
    tableMergeRecipes: [
      { output: parseWorkbookRange("Monthly", "A1:A2"), options: { sources, headers: 0, autoRefresh: enabled } },
      { output: parseWorkbookRange("Archive", "A1:A2"), options: { sources, headers: 0, autoRefresh: false } }
    ]
  };
  const parts = unzipSync(createXlsx(snapshot, { result: () => ({ status: "value", value: 12 }) }));
  parts[workbookPart] = strToU8(strFromU8(parts[workbookPart]!).replace("</extLst>", neighbor + "</extLst>"));
  return zipSync(parts);
}

it.each([true, false])("persists a standalone auto-refresh change to %s without rewriting the worksheets", async enabled => {
  const original = ledger(!enabled);
  const file = openXlsx("Sales", original);
  expect(file.restrictions).toEqual([]);
  const [monthly, archive] = file.snapshot.tableMergeRecipes!;
  const session = await openWorkbook(file.snapshot, { appearance: file.appearance });
  let saved: Uint8Array;
  try {
    const target = parseWorkbookRange(monthly!.output.sheetId, "A1");
    const candidate = session.prepare({ operationId: "toggle", baseRevision: 0,
      commands: [{ name: "setMergeAutoRefresh", target, params: { enabled } }] });
    const receipt = await session.commit(candidate.id);
    expect(receipt.mergeAutoRefreshChanges).toEqual([{ sheetId: target.sheetId, before: !enabled, after: enabled }]);
    expect(receipt.changedCells).toBe(0);
    saved = file.write(session.snapshot());
    const expected = session.snapshot().tableMergeRecipes;
    expect(openXlsx("Sales", saved).snapshot.tableMergeRecipes).toEqual(expected);
    await session.undo("undo");
    expect(file.write(session.snapshot())).toEqual(original);
    await session.redo("redo");
    expect(openXlsx("Sales", file.write(session.snapshot())).snapshot.tableMergeRecipes).toEqual(expected);
  } finally { await session.close(); }

  const source = unzipSync(original), result = unzipSync(saved);
  expect(strFromU8(result[workbookPart]!)).toContain(neighbor);
  expect(result[workbookPart]).not.toEqual(source[workbookPart]);
  delete result[workbookPart];
  delete source[workbookPart];
  expect(result).toEqual(source);

  // An edit after reopening must use the saved policy, and only the intended report may follow it.
  const next = openXlsx("Sales", saved);
  expect(next.snapshot.tableMergeRecipes?.[1]).toEqual(archive);
  const resumed = await openWorkbook(next.snapshot, { appearance: next.appearance });
  try {
    const target = parseWorkbookRange(monthly!.options.sources[0]!.sheetId, "A1");
    const edit = resumed.prepare({ operationId: "source", baseRevision: 0,
      commands: [{ name: "setCells", target, params: { value: 19 } }] });
    await resumed.commit(edit.id);
    const final = openXlsx("Sales", next.write(resumed.snapshot())).snapshot;
    expect(final.sheets.find(s => s.id === monthly!.output.sheetId)?.cells[0]?.input).toEqual({ kind: "value", value: enabled ? 19 : 7 });
    expect(final.sheets.find(s => s.id === archive!.output.sheetId)?.cells[0]?.input).toEqual({ kind: "value", value: 7 });
  } finally { await resumed.close(); }
});
