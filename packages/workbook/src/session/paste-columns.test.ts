import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "../index";

const sheetId = "ledger";
const seed: WorkbookSnapshot = { id: "ledger", version: 1, name: "Ledger", revision: 0, sheets: [{
  id: sheetId, name: "Ledger", cells: [{ row: 1, column: 1, input: { kind: "value", value: "private" } }]
}] };
const target = parseWorkbookRange(sheetId, "A1:C3");
const cells = [[1, 2], [3, 4]].map(row => row.map(value => ({ kind: "value", value })));

it("checks both axes at prepare and commit, skipping protected holes in the same transaction", async () => {
  let revoked = false;
  const book = await openWorkbook(seed, { authorizeWrite: scopes => scopes.every(range =>
    range.startRow === range.endRow && range.startColumn === range.endColumn && range.startColumn !== 1 && range.startRow !== 1
    && (!revoked || range.endColumn < 2)) });
  const commands = [{ name: "pasteCells", target, params: { cells, rowOffsets: [0, 2], columnOffsets: [0, 2],
    formats: { styles: [{ bold: true }], indexes: [[null, null], [null, 0]] } } }];
  try {
    const proposal = book.prepare({ commands, baseRevision: 0, operationId: "proposal" });
    expect(proposal.changedCells).toBe(4);
    revoked = true;
    await expect(book.commit(proposal.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.revision).toBe(0);
    revoked = false;
    await book.commit(book.prepare({ commands, baseRevision: 0, operationId: "retry" }).id);
    expect(book.readRange(target).cells.map(({ input }) => input?.kind === "value" ? input.value : null))
      .toEqual([1, null, 2, null, "private", null, 3, null, 4]);
    expect(book.readFormat({ sheetId, row: 2, column: 2 }).bold).toBe(true);
    await book.undo("undo-paste");
    expect(book.readCell({ sheetId, row: 2, column: 2 }).input).toBeNull();
    await book.redo("redo-paste");
    expect(book.readCell({ sheetId, row: 2, column: 2 }).input).toMatchObject({ value: 4 });
  } finally { await book.close(); }
});

it("counts the sparse matrix, validates all offsets and cannot append a table across skipped columns", async () => {
  const book = await openWorkbook(seed);
  try {
    /** @param columns - Untrusted positions. @param expandTable - Appending hidden gaps would change unrelated rows.
     * @returns Candidate for two separated rows and columns. */
    const prepare = (columns: number[], expandTable = false) => book.prepare({ operationId: "test-" + columns.join("-") + expandTable,
      baseRevision: 0, commands: [{ name: "pasteCells", target: parseWorkbookRange(sheetId, "A1:XFD10000"),
        params: { rowOffsets: [0, 9999], columnOffsets: columns, cells, expandTable } }] });
    for (const columns of [[], [0], [0, 0], [1, 0], [-1, 1], [0, 16384]]) expect(() => prepare(columns)).toThrow();
    expect(() => prepare([0, 16383], true)).toThrow();
    expect(() => book.prepare({ operationId: "outside", baseRevision: 0, commands: [{ name: "pasteCells", target,
      params: { cells, rowOffsets: [0, 2], columnOffsets: [0, 3] } }] })).toThrow();
    const candidate = prepare([0, 16383]);
    expect(candidate.changedCells).toBe(4);
    await book.commit(candidate.id);
    expect(book.readCell({ sheetId, row: 9999, column: 16383 }).input).toMatchObject({ value: 4 });
  } finally { await book.close(); }
});
