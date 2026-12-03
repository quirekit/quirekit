import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSession, type WorkbookSnapshot } from "../index";

const seed: WorkbookSnapshot = {
  id: "report", name: "Report", version: 1, revision: 0, sheets: [{ id: "sheet", name: "Sheet", cells: [
    { row: 1, column: 1, input: { kind: "value", value: "Quarterly report" } },
    { row: 1, column: 2, input: { kind: "value", value: 12 } },
    { row: 2, column: 1, input: { kind: "value", value: 3 } }
  ] }]
};

/** @param session - Active workbook. @param name - Workbook command. @param a1 - Target rectangle.
 * @param params - Command options. @returns Pending candidate at the current revision. */
function prepare(session: WorkbookSession, name: string, a1: string, params: unknown) {
  return session.prepare({ operationId: name + session.revision, baseRevision: session.revision,
    commands: [{ name, params, target: parseWorkbookRange("sheet", a1) }] });
}

it("publishes a confirmed merge, value clearing and centering as one reversible edit", async () => {
  const session = await openWorkbook(seed);
  try {
    const range = parseWorkbookRange("sheet", "B2:C2");
    expect(() => prepare(session, "mergeCells", "B2:C2", { center: true })).toThrow(/non-anchor/u);
    const preview = prepare(session, "mergeCells", "B2:C2", { center: true, clearCovered: true });
    expect(preview.mergeChanges).toEqual([{ sheetId: "sheet", added: [range], removed: [] }]);
    const edit = await session.commit(preview.id);
    expect(edit.changedCells).toBe(2);
    expect(session.mergedRanges("sheet", parseWorkbookRange("sheet", "C2"))).toEqual([range]);
    expect(session.readCell({ sheetId: "sheet", row: 1, column: 2 }).input).toBeNull();
    expect(session.readFormat({ sheetId: "sheet", row: 1, column: 1 }).horizontal).toBe("center");
    expect(() => prepare(session, "setCells", "C2", { cells: [[{ kind: "value", value: 20 }]] })).toThrow(/merged cell/u);
    expect(() => prepare(session, "mergeCells", "C2:D3", { clearCovered: true })).toThrow(/overlap/u);

    await session.undo("restore-merge");
    expect(session.mergedRanges("sheet")).toEqual([]);
    expect(session.readCell({ sheetId: "sheet", row: 1, column: 2 }).input).toEqual({ kind: "value", value: 12 });
    await session.redo("redo-merge");
    expect(session.mergedRanges("sheet")).toEqual([range]);
    await session.commit(prepare(session, "unmergeCells", "C2", { fill: true }).id);
    expect(session.mergedRanges("sheet")).toEqual([]);
    expect(session.readCell({ sheetId: "sheet", row: 1, column: 2 }).input).toEqual({ kind: "value", value: "Quarterly report" });
  } finally { await session.close(); }
});

it("checks full merge scopes on a split and preserves exact geometry through structural history", async () => {
  let allow = true;
  const session = await openWorkbook(seed, { authorizeWrite: ranges => allow || ranges.every(range => range.startColumn >= 2) });
  try {
    await session.commit(prepare(session, "mergeCells", "B2:D3", { mode: "rows", clearCovered: true }).id);
    const initial = ["B2:D2", "B3:D3"].map(range => parseWorkbookRange("sheet", range));
    expect(session.mergedRanges("sheet")).toEqual(initial);
    allow = false;
    expect(() => prepare(session, "unmergeCells", "C2", {})).toThrow(/permission/u);
    allow = true;
    await session.commit(prepare(session, "insertColumns", "C1", {}).id);
    const widened = ["B2:E2", "B3:E3"].map(range => parseWorkbookRange("sheet", range));
    expect(session.snapshot().sheets[0]!.merges).toEqual(widened);
    await session.undo("restore-columns");
    expect(session.mergedRanges("sheet")).toEqual(initial);
    const copy = "00000000-0000-4000-8000-000000000031";
    await session.commit(prepare(session, "duplicateWorksheet", "A1", { newSheetId: copy, name: "Copy" }).id);
    expect(session.mergedRanges(copy)).toEqual(initial.map(range => ({ ...range, sheetId: copy })));
  } finally { await session.close(); }
});
