import { describe, expect, it, vi } from "vitest";
import { Type } from "typebox";
import { defineWorkbookCommand, openWorkbook, parseWorkbookRange, workbookColumns, workbookRows,
  type WorkbookCalculation, type WorkbookCalculationSource, type WorkbookEdit, type WorkbookRevisionEvent, type WorkbookSnapshot } from "../index";

const point = { sheetId: "orders", row: 0, column: 0 };
const range = parseWorkbookRange("orders", "A1");
const opening: WorkbookSnapshot = {
  version: 1, revision: 7, id: "orders", name: "Orders", sheets: [
    { id: "orders", name: "Orders", cells: [{ row: 0, column: 0, input: { kind: "value", value: "0007" } }] },
    { id: "summary", name: "Summary", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=Orders!B1" } }] }
  ]
};

/**
 * @param id - Logical operation.
 * @param value - Text to assign.
 * @param revision - Base revision.
 * @returns Single-cell edit through the same command used for rectangular paste.
 */
function setCell(id: string, value: string, revision = 7): WorkbookEdit {
  return { operationId: id, baseRevision: revision, commands: [
    { name: "setCells", target: range, params: { cells: [[{ kind: "value", value }]] } }
  ] };
}

describe("workbook transaction authority", () => {
  it("writes a single value or formula without changing spreadsheet input types or cell formats", async () => {
    let writeAllowed = true;
    const workbook = await openWorkbook({
      ...opening, sheets: opening.sheets.map(sheet => sheet.id === point.sheetId ? {
        ...sheet, formats: [{ row: point.row, column: point.column, format: { background: "#F5B942" } }]
      } : sheet)
    }, { authorizeWrite: () => writeAllowed });
    const initial = workbook.snapshot();
    /** @param name - Test cell address. @returns Exact range on the edited sheet. */
    const at = (name: string) => parseWorkbookRange(point.sheetId, name);
    try {
      const commands = [
        { name: "setCells", target: range, params: { value: null } },
        { name: "setCells", target: at("B1"), params: { value: "0008" } },
        { name: "setCells", target: at("C1"), params: { value: "=B1" } },
        { name: "setCells", target: at("D1"), params: { value: false } },
        { name: "setCells", target: at("E1"), params: { value: "" } },
        { name: "setCells", target: at("F1"), params: { formula: "=Orders!B1" } }
      ];
      const preview = workbook.prepare({ operationId: "direct-input", baseRevision: 7, commands });
      expect(workbook.snapshot()).toEqual(initial);
      writeAllowed = false;
      await expect(workbook.commit(preview.id)).rejects.toMatchObject({ code: "permission-denied" });
      expect(workbook.snapshot()).toEqual(initial);
      writeAllowed = true;
      const accepted = workbook.prepare({ operationId: "direct-input-retry", baseRevision: 7, commands });
      await expect(workbook.commit(accepted.id)).resolves.toMatchObject({ changedCells: 6, revision: 8 });
      expect(workbook.readCell(point).input).toBeNull();
      expect(workbook.readFormat(point).background).toBe("#F5B942");
      expect([1, 2, 3, 4, 5].map(column => workbook.readCell({ ...point, column }).input)).toEqual([
        { kind: "value", value: "0008" }, { kind: "value", value: "=B1" }, { kind: "value", value: false },
        { kind: "value", value: "" }, { kind: "formula", formula: "=Orders!B1" }
      ]);
      await workbook.undo("undo-direct");
      expect(workbook.snapshot().sheets).toEqual(initial.sheets);

      expect(() => workbook.prepare({ operationId: "invalid-direct-range", baseRevision: workbook.revision, commands: [
        commands[0]!, { name: "setCells", target: at("B1:C1"), params: { value: 250 } }
      ] })).toThrow(expect.objectContaining({ code: "invalid-input" }));
      expect(() => workbook.prepare({ operationId: "mixed-direct-input", baseRevision: workbook.revision, commands: [
        { name: "setCells", target: range, params: { value: 250, formula: "=B1" } }
      ] })).toThrow(expect.objectContaining({ code: "invalid-input" }));
      expect(() => workbook.prepare({ operationId: "mixed-cell-matrix", baseRevision: workbook.revision, commands: [
        { name: "setCells", target: range, params: { value: 250, cells: [[null]] } }
      ] })).toThrow(expect.objectContaining({ code: "invalid-input" }));
      expect(workbook.snapshot().sheets).toEqual(initial.sheets);
    } finally { await workbook.close(); }
  });

  it("keeps detached checkpoint cells in numeric order after opening unsorted inputs", async () => {
    const cells = [
      { row: 10, column: 1, input: { kind: "value", value: "later row" } },
      { row: 2, column: 11, input: { kind: "formula", formula: "=B3+1" } },
      { row: 2, column: 1, input: { kind: "value", value: 1 } }
    ] as const;
    const workbook = await openWorkbook({ ...opening, sheets: [{ ...opening.sheets[0]!, cells }, opening.sheets[1]!] });
    try {
      const ordered = [cells[2], cells[1], cells[0]];
      const first = workbook.snapshot();
      expect(first.sheets[0]!.cells).toEqual(ordered);
      const patch = workbook.prepare({ operationId: "clear-first", baseRevision: workbook.revision, commands: [
        { name: "setCells", target: parseWorkbookRange("orders", "B3"), params: { value: null } }
      ] });
      await workbook.commit(patch.id);
      expect(workbook.snapshot().sheets[0]!.cells).toEqual(ordered.slice(1));
      expect(first.sheets[0]!.cells).toEqual(ordered);
      await workbook.undo("restore-first");
      expect(workbook.snapshot().sheets[0]!.cells).toEqual(ordered);
    } finally { await workbook.close(); }
  });

  it("reads sparse worksheet inputs and layout from one published revision", async () => {
    const workbook = await openWorkbook({ ...opening, sheets: opening.sheets.map(sheet => sheet.id === point.sheetId ? {
      ...sheet, cells: [...sheet.cells, { row: workbookRows - 1, column: workbookColumns - 1, input: { kind: "value", value: "last" } }],
      formats: [{ row: 1, column: 1, format: { bold: true } }],
      merges: [parseWorkbookRange("orders", "C1:D1")]
    } : sheet) });
    const visit = vi.fn();
    try {
      const display = workbook.readPresentation!();
      expect(display.sheets[0]).toMatchObject({ id: "orders", formats: [{ row: 1, column: 1, format: { bold: true } }],
        merges: [parseWorkbookRange("orders", "C1:D1")] });
      expect(display.sheets[0]).not.toHaveProperty("cells");
      display.visitInputs("orders", visit);
      expect(visit.mock.calls).toEqual([
        [0, 0, { kind: "value", value: "0007" }, undefined],
        [workbookRows - 1, workbookColumns - 1, { kind: "value", value: "last" }, undefined]
      ]);
      display.visitInputs("summary", visit);
      expect(visit).toHaveBeenLastCalledWith(0, 0, { kind: "formula", formula: "=Orders!B1" }, { status: "unavailable" });
      await workbook.commit(workbook.prepare(setCell("replace-visible-input", "0008")).id);
      expect(() => display.visitInputs("orders", visit)).toThrow(expect.objectContaining({ code: "stale-revision" }));
      const current = workbook.readPresentation!();
      current.visitInputs("orders", visit);
      expect(visit).toHaveBeenCalledWith(0, 0, { kind: "value", value: "0008" }, undefined);
      await workbook.close();
      expect(() => current.visitInputs("orders", visit)).toThrow(expect.objectContaining({ code: "closed" }));
    } finally { await workbook.close(); }
  });

  it("uses prior draft writes, publishes one receipt and keeps the patch reversible", async () => {
    const append = defineWorkbookCommand({
      description: "Append text to the selected cell.",
      params: Type.Object({ text: Type.String() }, { additionalProperties: false }),
      run({ target, get, set }, { text }) {
        const prior = get(target.startRow, target.startColumn);
        set(target.startRow, target.startColumn, { kind: "value", value: String(prior?.kind === "value" ? prior.value : "") + text });
      }
    });
    const workbook = await openWorkbook(opening, { commands: { append } });
    const committedReceipt = vi.fn();
    const events = vi.fn((event: WorkbookRevisionEvent) => {
      committedReceipt(workbook.getReceipt(event.receipt.operationId));
    });
    workbook.subscribe(events);
    const first = setCell("set-and-append", "0008");
    const edit = { ...first, commands: [...first.commands, { name: "append", target: range, params: { text: "-paid" } }] };
    const candidate = workbook.prepare(edit);
    expect(workbook.prepare(edit)).toBe(candidate);
    expect(() => workbook.prepare(setCell(first.operationId, "other"))).toThrow(expect.objectContaining({ code: "operation-conflict" }));
    expect(workbook.readCell(point).result).toEqual({ status: "value", value: "0007" });
    expect(candidate.sample[0]?.after).toEqual({ kind: "value", value: "0008-paid" });

    const receipt = await workbook.commit(candidate.id);
    expect(receipt).toMatchObject({ revision: 8, changedCells: 1 });
    expect(await workbook.commit(candidate.id)).toBe(receipt);
    expect(events).toHaveBeenCalledTimes(1);
    expect(committedReceipt).toHaveBeenCalledWith(receipt);
    expect(workbook.readCell(point).result).toEqual({ status: "value", value: "0008-paid" });
    await workbook.undo("undo");
    expect(workbook.readCell(point).result).toEqual({ status: "value", value: "0007" });
    await workbook.redo("redo");
    const reopened = await openWorkbook(workbook.snapshot());
    expect(reopened.revision).toBe(10);
    expect(reopened.readCell(point).input).toEqual({ kind: "value", value: "0008-paid" });
    await reopened.close();
    await workbook.close();
  });

  it("checks guarded history in publication order and preserves completed operation identities", async () => {
    const book = await openWorkbook(opening);
    try {
      const proposal = book.prepare(setCell("amount", "0010"));
      const published = book.commit(proposal.id);
      const stale = book.undo("too-early", 7);
      expect((await published).revision).toBe(8);
      expect(await stale).toBeNull();
      expect(book.readCell(point).input).toMatchObject({ value: "0010" });
      const undo = await book.undo("confirmed-undo", 8);
      expect(undo?.revision).toBe(9);
      expect(await book.undo("confirmed-undo", 8)).toEqual(undo);
      expect(await book.redo("stale-redo", 8)).toBeNull();
      expect(book.history()).toEqual({ undo: false, redo: true });
      const redo = await book.redo("confirmed-redo", 9);
      expect(redo?.revision).toBe(10);
      expect(await book.redo("confirmed-redo", 9)).toEqual(redo);
      expect(book.readCell(point).input).toMatchObject({ value: "0010" });
    } finally { await book.close(); }
  });

  it("rejects invalid later commands atomically and never applies a stale preview", async () => {
    const workbook = await openWorkbook(opening);
    const edit = setCell("invalid", "would change");
    expect(() => workbook.prepare({ ...edit, commands: [
      ...edit.commands, { name: "setCells", target: range, params: { cells: [[null, null]] } }
    ] })).toThrow(expect.objectContaining({ code: "invalid-input" }));
    expect(workbook.snapshot()).toEqual(opening);
    const stale = workbook.prepare(setCell("stale", "stale"));
    const current = workbook.prepare(setCell("current", "valid"));
    await workbook.commit(current.id);
    await expect(workbook.commit(stale.id)).rejects.toMatchObject({ code: "stale-revision" });
    expect(workbook.getReceipt("stale")).toBeUndefined();
    expect(workbook.cancel(stale.id)).toBe(true);
    const noop = workbook.prepare(setCell("no-op", "valid", 8));
    expect(await workbook.commit(noop.id)).toMatchObject({ changedCells: 0, revision: 8 });
    expect(await workbook.undo("undo-current")).toMatchObject({ changedCells: 1, revision: 9 });
    expect(workbook.readCell(point).input).toEqual({ kind: "value", value: "0007" });
    await workbook.close();
  });

  it("opens an opted-in calculator on canonical sparse inputs and recovers from the current checkpoint", async () => {
    const ordered = [opening.sheets[0]!.cells[0]!, { row: 10, column: 1, input: { kind: "value", value: 0 } }] as const;
    const seed: WorkbookSnapshot = { ...opening, sheets: [
      { ...opening.sheets[0]!, cells: [{ ...ordered[1], input: { kind: "value", value: -0 } }, ordered[0]] },
      opening.sheets[1]!
    ] };
    const visit = vi.fn();
    const engine: WorkbookCalculation = {
      apply: vi.fn(), read: () => ({ status: "unavailable" }), translate: formula => formula, close: vi.fn()
    };
    const recover = vi.fn(async (_snapshot: WorkbookSnapshot) => engine);
    const openFromInputs = vi.fn(async (source: WorkbookCalculationSource) => {
      expect(source.sheets[0]).not.toHaveProperty("cells");
      source.visitInputs(point.sheetId, visit);
      return engine;
    });
    const workbook = await openWorkbook(seed, { calculation: Object.assign(recover, { openFromInputs }) });
    try {
      expect(recover).not.toHaveBeenCalled();
      expect(visit.mock.calls).toEqual(expect.arrayContaining(ordered.map(({ row, column, input }) => [row, column, input])));
      const source = openFromInputs.mock.calls[0]![0];
      expect(() => source.visitInputs(point.sheetId, visit)).toThrow(expect.objectContaining({ code: "stale-revision" }));

      await workbook.commit(workbook.prepare(setCell("canonical-opening", "confirmed")).id);
      vi.mocked(engine.apply).mockRejectedValueOnce(new Error("engine failed after staging"));
      const edit = workbook.prepare(setCell("canonical-retry", "rejected", 8));
      await expect(workbook.commit(edit.id)).rejects.toMatchObject({ code: "calculation-failed" });
      expect(openFromInputs).toHaveBeenCalledTimes(1);
      expect(recover).toHaveBeenCalledWith({ ...opening, revision: 8, sheets: [
        { ...opening.sheets[0], cells: [{ ...ordered[0], input: { kind: "value", value: "confirmed" } }, ordered[1]] },
        opening.sheets[1]
      ] }, undefined);
    } finally { await workbook.close(); }
  });

  it("recovers a partially advanced engine if a write fails or authorization is revoked while calculating", async () => {
    let generation = 0;
    let allowed = true;
    const updated = vi.fn();
    const stop = vi.fn().mockImplementationOnce(() => { throw new Error("Failed to dispose the damaged engine"); });
    const workbook = await openWorkbook(opening, {
      calculation: async baseline => {
        expect(baseline).toEqual(opening);
        const current = ++generation;
        return {
          async apply() {
            updated();
            if (current === 1) throw new Error("engine failed after staging");
            allowed = false;
          },
          read: () => ({ status: "value", value: current }),
          translate: formula => formula,
          close: stop
        };
      }
    });
    const observe = vi.fn();
    workbook.subscribe(observe);
    const edit = workbook.prepare(setCell("atomic", "pending"));
    await expect(workbook.commit(edit.id)).rejects.toMatchObject({ code: "calculation-failed" });
    const summary = { sheetId: "summary", row: 0, column: 0 };
    expect(workbook.readCell(summary).result).toEqual({ status: "value", value: 2 });
    await expect(workbook.commit(edit.id, { authorize: () => allowed })).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.readCell(summary).result).toEqual({ status: "value", value: 3 });
    expect(workbook.snapshot()).toEqual(opening);
    expect(workbook.getReceipt("atomic")).toBeUndefined();
    expect(await workbook.undo("empty")).toBeNull();
    expect(observe).not.toHaveBeenCalled();
    expect(updated).toHaveBeenCalledTimes(2);
    expect(stop).toHaveBeenCalledTimes(2);
    await workbook.close();
  });
});
