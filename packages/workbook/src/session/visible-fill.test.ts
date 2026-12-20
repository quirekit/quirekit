import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookRange, type WorkbookSnapshot } from "../index";

const id = "ledger";
/** @param label - A1 coordinates in the source ledger. @returns Physical cell range. */
const area = (label: string) => parseWorkbookRange(id, label);
const seed: WorkbookSnapshot = {
  id: "filtered-fill", name: "Ledger", version: 1, revision: 0,
  sheets: [{ id, name: "Ledger", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 2 } },
    { row: 1, column: 0, input: { kind: "value", value: 700 } },
    { row: 2, column: 0, input: { kind: "value", value: 5 } },
    { row: 3, column: 0, input: { kind: "value", value: "hidden" } },
    { row: 0, column: 2, input: { kind: "formula", formula: "=$A1*2" } },
    { row: 4, column: 1, input: { kind: "value", value: "keep" } }
  ], dimensions: { rows: [{ first: 1, last: 1, hidden: true }, { first: 3, last: 3, hidden: true }],
    columns: [{ first: 1, last: 1, hidden: true }] },
  formats: [{ row: 0, column: 0, format: { bold: true } }, { row: 4, column: 0, format: { italic: true } }],
  hyperlinks: [{ row: 0, column: 0, hyperlink: { target: { kind: "external", href: "https://example.org/" } } }] }]
};

it("authorizes only visible destinations, shifts formulas by physical rows and retains one undo across fill choices", async () => {
  const translate = vi.fn((_formula: string, rows: number, _columns: number) => "=$A" + (rows + 1) + "*2");
  let permitted = true;
  const authorizeWrite = vi.fn((scopes: readonly WorkbookRange[]) => permitted && scopes.every(scope =>
    scope.startColumn === scope.endColumn && scope.startColumn !== 1 && [2, 4, 6].includes(scope.startRow) && scope.endRow === scope.startRow));
  const book = await openWorkbook(seed, { authorizeWrite, calculation: async () => ({
    async apply() {}, read: () => ({ status: "unavailable" }), translate, close() {}
  }) });
  const target = area("A1:C7");
  /** @returns All physical inputs, styles and links including the gaps. */
  const snapshot = () => book.readRange(target, { includeFormat: true }).cells.map(({ input, row, column, format }) =>
    ({ input, format, link: book.readHyperlink({ sheetId: id, row, column }) }));
  const before = snapshot();
  try {
    const params = { direction: "down", sourceLength: 1, mode: "copy", overwrite: true, visibleOnly: true, skipRowOffsets: [5] };
    const drag = book.prepare({ operationId: "copy", baseRevision: 0, commands: [{ name: "fillCells", target, params }] });
    await book.commit(drag.id);
    params.skipRowOffsets[0] = 2;
    expect(authorizeWrite).toHaveBeenLastCalledWith(["A3", "C3", "A5", "C5", "A7", "C7"].map(area));
    expect(translate.mock.calls).toEqual([2, 4, 6].map(offset => ["=$A1*2", offset, 0]));
    const filled = snapshot();
    for (const [index, original] of before.entries()) {
      if ([6, 12, 18].includes(index)) expect(filled[index]).toMatchObject({ ...before[0], format: { bold: true } });
      else if ([8, 14, 20].includes(index)) expect(filled[index]!.input).toEqual({ kind: "formula", formula: "=$A" + (Math.floor(index / 3) + 1) + "*2" });
      else expect(filled[index]).toEqual(original);
    }
    await expect(book.changeFillMode({ operationId: "examples", previousOperationId: "copy", baseRevision: 1, mode: "examples", reference: target }))
      .rejects.toThrow(/连续可见/u);
    expect(snapshot()).toEqual(filled);
    await book.changeFillMode({ operationId: "series", previousOperationId: "copy", baseRevision: 1, mode: "series" });
    const series = snapshot();
    expect([6, 12, 18].map(i => series[i]!.input)).toEqual([3, 4, 5].map(value => ({ kind: "value", value })));
    permitted = false;
    await expect(book.undo("blocked")).rejects.toMatchObject({ code: "permission-denied" });
    permitted = true;
    await book.undo("undo");
    expect(snapshot()).toEqual(before);
    await book.redo("redo");
    expect(snapshot()).toEqual(series);
  } finally { await book.close(); }
});

it("uses visible samples in both directions and skips gaps when stepping backwards", async () => {
  const book = await openWorkbook(seed);
  try {
    /** @param range - Combined sample and result range. @param direction - Edge containing the samples.
     * @param sourceLength - Physical depth of the sample. */
    async function fill(range: string, direction: string, sourceLength: number): Promise<void> {
      const params = { direction, sourceLength, mode: "series", visibleOnly: true, overwrite: true };
      await book.commit(book.prepare({ operationId: direction, baseRevision: book.revision,
        commands: [{ name: "fillCells", target: area(range), params }] }).id);
    }
    await fill("A1:A7", "down", 3);
    await fill("A5:F5", "right", 1);
    await fill("A5:F5", "left", 2);
    await fill("A1:A7", "up", 2);
    /** @param range - Line after extending. @returns Primitive values along the line. */
    const values = (range: string) => book.readRange(area(range)).cells.map(({ input }) => input?.kind === "value" && input.value);
    expect(values("A1:A7")).toEqual([2, 700, 5, "hidden", 8, 11, 14]);
    expect(values("A5:F5")).toEqual([8, "keep", 9, 10, 11, 12]);
  } finally { await book.close(); }
});

it("rejects invalid visibility masks, missing samples and empty destinations without weakening ordinary fills", async () => {
  const book = await openWorkbook(seed);
  try {
    /** @param range - Entire selected rectangle. @param extra - Visibility options to check. @returns A proposed copy. */
    const prepare = (range: string, extra: object) => book.prepare({ operationId: range, baseRevision: 0, commands: [{
      name: "fillCells", target: area(range), params: { direction: "down", sourceLength: 1, mode: "copy", overwrite: true, ...extra }
    }] });
    expect(() => prepare("A1:A5", {})).toThrow(/隐藏/u);
    for (const skipRowOffsets of [[0, 0], [4, 2], [5], [-1], [1.5]]) {
      expect(() => prepare("A1:A5", { visibleOnly: true, skipRowOffsets })).toThrow();
    }
    expect(() => prepare("A1:A5", { skipRowOffsets: [2] })).toThrow();
    for (const range of ["A2:A5", "A1:A2", "B1:B5"]) expect(() => prepare(range, { visibleOnly: true })).toThrow(/可见/u);
    expect(book.revision).toBe(0);
  } finally { await book.close(); }
});
