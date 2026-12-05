import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookAppearance, type WorkbookSnapshot } from "../index";

const seed: WorkbookSnapshot = {
  version: 1, revision: 0, id: "styles", name: "报表",
  sheets: [{ id: "report", name: "报表", cells: [{ row: 0, column: 0, input: { kind: "value", value: 0.36 } }] }]
};

it("edits indentation with inherited alignment, reports mixed levels, and clears it when centering", async () => {
  const source: WorkbookAppearance = {
    styles: [{}, { horizontal: "right", indent: 1 }, { horizontal: "left", indent: 2 }],
    sheets: new Map([["report", { rows: new Map(), columns: [{ first: 1, last: 1, style: 1 }],
      cellStyles: { 0: { 2: 2 } }, merges: [], showGridlines: true }]])
  };
  const target = parseWorkbookRange("report", "A1:C1");
  const workbook = await openWorkbook(seed, { appearance: source });
  try {
    expect(workbook.readAlignment(target).indent).toBe("mixed");
    expect(() => workbook.prepare({ operationId: "incompatible-indent", baseRevision: 0,
      commands: [{ name: "setCellFormat", target, params: { horizontal: "center", indent: 3 } }] })).toThrow(/positive indentation/u);
    const candidate = workbook.prepare({ operationId: "indent", baseRevision: 0,
      commands: [{ name: "setCellFormat", target, params: { indent: 3 } }] });
    await workbook.commit(candidate.id);
    expect(workbook.readAlignment(target)).toEqual({ horizontal: "mixed", vertical: "bottom", indent: 3 });
    const formats = () => [0, 1, 2].map(column => workbook.readFormat({ sheetId: "report", row: 0, column }));
    expect(formats().map(format => format.horizontal)).toEqual(["left", "right", "left"]);
    expect(workbook.readCell({ sheetId: "report", row: 0, column: 0 }).input).toEqual({ kind: "value", value: 0.36 });
    const centered = workbook.prepare({ operationId: "center", baseRevision: workbook.revision,
      commands: [{ name: "setCellFormat", target, params: { horizontal: "center" } }] });
    await workbook.commit(centered.id);
    expect(formats().map(format => format.indent)).toEqual([0, 0, 0]);
    await workbook.undo("undo-center");
    expect(workbook.readAlignment(target).indent).toBe(3);
    await workbook.undo("undo-indent");
    expect(formats().map(format => format.indent)).toEqual([undefined, 1, 2]);
    await workbook.redo("redo-indent");
    expect(workbook.readAlignment(target).indent).toBe(3);
  } finally { await workbook.close(); }
});

it("steps each visible number format in one edit, preserving formulas, presentation families and merged anchors", async () => {
  const target = parseWorkbookRange("report", "A1:G2");
  /** @param text - A1 reference in the fixture. @returns Its canonical rectangle. */
  const range = (text: string) => parseWorkbookRange("report", text);
  const authorizeWrite = vi.fn((scopes: readonly typeof target[]) => scopes.every(scope => scope.endRow === 0));
  const apply = vi.fn(async () => {});
  const workbook = await openWorkbook({
    ...seed, sheets: [{
      id: "report", name: "报表", cells: [
        { row: 0, column: 0, input: { kind: "value", value: 0.36 } },
        { row: 0, column: 1, input: { kind: "formula", formula: "=A1" } },
        { row: 0, column: 2, input: { kind: "value", value: 45000 } },
        { row: 0, column: 3, input: { kind: "value", value: "编号" } },
        { row: 0, column: 4, input: { kind: "value", value: 1.23e-10 } },
        { row: 0, column: 5, input: { kind: "value", value: 2300.5 } },
        { row: 1, column: 0, input: { kind: "value", value: 123.45 } }
      ],
      formats: [
        { row: 0, column: 1, format: { numberFormat: '0.0%;[Red](0.00%);"-";@' } },
        { row: 0, column: 2, format: { numberFormat: 'yyyy-mm-dd' } },
        { row: 0, column: 3, format: { numberFormat: '@' } },
        { row: 0, column: 5, format: { numberFormat: '"¥"#,##0.0', color: "#147963" } }
      ],
      autoFilter: { range: target, columns: [{ column: 0, rule: { kind: "custom", join: "all",
        conditions: [{ operator: "ne", value: "123.45" }] } }], hiddenRows: [1] },
      merges: [range("F1:G1")]
    }]
  }, { authorizeWrite, calculation: async () => ({
    apply, read: () => ({ status: "value", value: 0.36 }), translate: formula => formula, close() {}
  }) });
  try {
    const before = workbook.snapshot();
    const reviewed = workbook.prepare({ operationId: "raise-precision", baseRevision: 0,
      commands: [{ name: "adjustDecimalPlaces", target, params: { delta: 1 } }] });
    expect(reviewed.changedCells).toBe(4);
    expect(authorizeWrite).toHaveBeenLastCalledWith([range("A1:B1"), range("E1:F1")]);
    await workbook.commit(reviewed.id);
    const cells = workbook.readRange(range("A1:G1"), { includeFormat: true }).cells;
    expect(cells.map(cell => cell.format?.numberFormat)).toEqual([
      "0.000", '0.00%;[Red](0.000%);"-";@', "yyyy-mm-dd", "@", "0.000E+00", '"¥"#,##0.00', undefined
    ]);
    expect(cells[1]?.input).toEqual({ kind: "formula", formula: "=A1" });
    expect(cells[5]?.format?.color).toBe("#147963");
    expect(apply).not.toHaveBeenCalled();
    await workbook.undo("undo-precision");
    expect(workbook.snapshot().sheets).toEqual(before.sheets);
    await workbook.redo("redo-precision");
    expect(workbook.readFormat({ sheetId: "report", row: 0, column: 1 }).numberFormat).toBe('0.00%;[Red](0.000%);"-";@');
  } finally { await workbook.close(); }
});

it("formats the visible rows of a preset as one authorized edit without recalculating inputs", async () => {
  const target = parseWorkbookRange("report", "A1:C4");
  const apply = vi.fn(async () => {});
  const authorizeWrite = vi.fn((ranges: readonly typeof target[]) => ranges.every(range => range.endRow < 1 || range.startRow > 1));
  const workbook = await openWorkbook({
    ...seed, sheets: [{
      ...seed.sheets[0]!,
      autoFilter: { range: target, columns: [{ column: 0, rule: { kind: "custom", join: "all", conditions: [{ operator: "ne", value: "Hidden" }] } }], hiddenRows: [1] },
      cells: [...seed.sheets[0]!.cells, { row: 1, column: 0, input: { kind: "value", value: "Hidden" } },
        { row: 2, column: 2, input: { kind: "formula", formula: "=A1" } }],
      formats: [{ row: 2, column: 2, format: { numberFormat: "0.00%", horizontal: "center" } }]
    }]
  }, { authorizeWrite, calculation: async () => ({
    apply, read: () => ({ status: "unavailable" }), translate: formula => formula, close() {}
  }) });
  const command = { name: "applyTableStyle", target, params: { preset: "ocean", firstColumn: true, bandedColumns: true } };
  try {
    const before = workbook.snapshot();
    const preview = workbook.prepare({ operationId: "style-table", baseRevision: 0, commands: [command] });
    expect(preview.changedCells).toBe(9);
    expect(authorizeWrite).toHaveBeenLastCalledWith([parseWorkbookRange("report", "A1:C1"), parseWorkbookRange("report", "A3:C4")]);
    await workbook.commit(preview.id);
    expect(apply).not.toHaveBeenCalled();
    const { cells } = workbook.readRange(target, { includeFormat: true });
    expect(cells[0]?.format).toMatchObject({ bold: true, color: "#FFFFFF", background: "#245781" });
    expect(cells[3]?.format).toEqual({});
    expect(cells[6]?.format).toMatchObject({ bold: true, background: "#E6F0FA" });
    expect(cells[7]?.format?.background).toBe("#F0F6FC");
    expect(cells[8]).toMatchObject({ input: { formula: "=A1" }, format: { numberFormat: "0.00%", horizontal: "center" } });
    expect(workbook.prepare({ operationId: "same-style", baseRevision: 1, commands: [command] }).changedCells).toBe(0);
    await workbook.undo("undo-table-style");
    expect(workbook.snapshot().sheets).toEqual(before.sheets);
    await workbook.redo("redo-table-style");
    expect(workbook.readFormat({ sheetId: "report", row: 0, column: 0 }).background).toBe("#245781");
  } finally { await workbook.close(); }
});

it("applies styles to values and empty cells without recalculation, then undoes them in one revision", async () => {
  const applied = vi.fn(async () => {});
  const workbook = await openWorkbook(seed, {
    calculation: async () => ({
      apply: applied, read: () => ({ status: "unavailable" }), translate: formula => formula, close() {}
    })
  });
  const target = parseWorkbookRange("report", "A1:B1");
  try {
    const preview = workbook.prepare({ operationId: "format", baseRevision: 0, commands: [
      { name: "setCellFormat", target, params: { bold: true, background: "#DDFFEE", numberFormat: "0.00%" } }
    ] });
    expect(preview.changedCells).toBe(2);
    expect(workbook.readFormat({ sheetId: "report", row: 0, column: 1 })).toEqual({});
    await workbook.commit(preview.id);
    expect(applied).not.toHaveBeenCalled();
    expect(workbook.readRange(target, { includeFormat: true }).cells).toMatchObject([
      { result: { value: 0.36 }, format: { numberFormat: "0.00%" } },
      { input: null, format: { background: "#DDFFEE", bold: true } }
    ]);
    expect(workbook.snapshot().sheets[0]?.formats).toHaveLength(2);
    await workbook.undo("undo-format");
    expect(workbook.snapshot().sheets[0]?.formats).toBeUndefined();
    await workbook.redo("redo-format");
    const reopened = await openWorkbook(workbook.snapshot());
    expect(reopened.readFormat({ sheetId: "report", row: 0, column: 1 })).toMatchObject({ bold: true });
    await reopened.close();
  } finally { await workbook.close(); }
});

it("combines input and format changes at one address with permission and stale revision checks", async () => {
  let allowed = true;
  const workbook = await openWorkbook(seed, { authorizeWrite: () => allowed });
  const target = parseWorkbookRange("report", "A1");
  try {
    const candidate = workbook.prepare({ operationId: "edit-both", baseRevision: 0, commands: [
      { name: "setCellFormat", target, params: { horizontal: "center" } },
      { name: "setCells", target, params: { cells: [[{ kind: "value", value: 12 }]] } }
    ] });
    expect(candidate.sample).toMatchObject([{ before: { value: 0.36 }, after: { value: 12 },
      format: { before: null, after: { horizontal: "center" } } }]);
    allowed = false;
    await expect(workbook.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(0);
    allowed = true;
    await workbook.commit(candidate.id);
    await workbook.undo("undo-both");
    expect(workbook.readRange(target, { includeFormat: true }).cells).toMatchObject([{ format: {}, input: { value: 0.36 } }]);
    expect(() => workbook.prepare({ operationId: "stale-format", baseRevision: 0, commands: [
      { name: "setCellFormat", target, params: { bold: true } }
    ] })).toThrow();
  } finally { await workbook.close(); }
});

it("reads selection alignment across inherited, explicit, and reset styles without expanding blank cells", async () => {
  const sheetId = "report";
  /** @param address - A1 selection. @returns Its workbook range. */
  const range = (address: string) => parseWorkbookRange(sheetId, address);
  const appearance: WorkbookAppearance = {
    styles: [{}, { horizontal: "right", vertical: "top" }, { horizontal: "left", vertical: "center" }],
    sheets: new Map([[sheetId, {
      showGridlines: true, rows: new Map([[1, { style: 1 }]]),
      columns: [{ first: 0, last: 1, style: 1 }, { first: 1, last: 1 }],
      cellStyles: { 0: { 3: 1 }, 2: { 0: 2 } }, merges: [range("D1:E1")]
    }]])
  };
  const workbook = await openWorkbook(seed, { appearance });
  try {
    expect(workbook.readAlignment(range("A1:A2"))).toEqual({ horizontal: "right", vertical: "top", indent: 0 });
    expect(workbook.readAlignment(range("B1:C1"))).toEqual({ horizontal: "general", vertical: "bottom", indent: 0 });
    expect(workbook.readAlignment(range("A2:C2"))).toEqual({ horizontal: "right", vertical: "top", indent: 0 });
    expect(workbook.readAlignment(range("D1:E1"))).toEqual({ horizontal: "right", vertical: "top", indent: 0 });
    expect(workbook.readAlignment(range("A1:A3"))).toEqual({ horizontal: "mixed", vertical: "mixed", indent: 0 });
    expect(workbook.readAlignment(range("B4:XFD1048576"))).toEqual({ horizontal: "general", vertical: "bottom", indent: 0 });
    expect(workbook.readAlignment(range("A1:XFD1048576"))).toEqual({ horizontal: "mixed", vertical: "mixed", indent: 0 });

    const edit = workbook.prepare({ operationId: "align-selection", baseRevision: 0, commands: [
      { name: "setCellFormat", target: range("A1:A3"), params: { horizontal: null } },
      { name: "setCellFormat", target: range("C4:G22"), params: { horizontal: "center", vertical: "top" } }
    ] });
    expect(workbook.readAlignment(range("A1:A3"))).toEqual({ horizontal: "mixed", vertical: "mixed", indent: 0 });
    await workbook.commit(edit.id);
    expect(workbook.readAlignment(range("A1:A3"))).toEqual({ horizontal: "general", vertical: "mixed", indent: 0 });
    expect(workbook.readAlignment(range("D7:F19"))).toEqual({ horizontal: "center", vertical: "top", indent: 0 });
    expect(workbook.readAlignment(range("C4:H22"))).toEqual({ horizontal: "mixed", vertical: "mixed", indent: 0 });
    await workbook.undo("undo-alignment");
    expect(workbook.readAlignment(range("A1:A3"))).toEqual({ horizontal: "mixed", vertical: "mixed", indent: 0 });
    await workbook.redo("redo-alignment");
    expect(workbook.readAlignment(range("A1:A3"))).toEqual({ horizontal: "general", vertical: "mixed", indent: 0 });

    const splice = workbook.prepare({ operationId: "move-alignment", baseRevision: workbook.revision, commands: [
      { name: "insertRows", target: range("A3"), params: {} }
    ] });
    await workbook.commit(splice.id);
    expect(workbook.readAlignment(range("A3:A4"))).toEqual({ horizontal: "mixed", vertical: "mixed", indent: 0 });
    expect(workbook.readAlignment(range("C22:G23"))).toEqual({ horizontal: "center", vertical: "top", indent: 0 });
  } finally { await workbook.close(); }
});

it("reads the same visible rows targeted by formatting and refreshes when the active filter changes", async () => {
  const target = parseWorkbookRange("report", "A1:B4");
  const input: WorkbookSnapshot = { ...seed, sheets: [{ ...seed.sheets[0]!, cells: [
    { row: 0, column: 0, input: { kind: "value", value: "状态" } },
    { row: 1, column: 0, input: { kind: "value", value: "保留" } },
    { row: 2, column: 0, input: { kind: "value", value: "隐藏" } },
    { row: 3, column: 0, input: { kind: "value", value: "保留" } }
  ], formats: [{ row: 2, column: 1, format: { horizontal: "center", vertical: "top" } }] }] };
  const workbook = await openWorkbook(input);
  try {
    expect(workbook.readAlignment(target)).toEqual({ horizontal: "mixed", vertical: "mixed", indent: 0 });
    const filter = workbook.prepare({ operationId: "hide-mixed", baseRevision: 0, commands: [{
      name: "setWorksheetFilter", target, params: { columns: [{ column: "A", rule: {
        kind: "custom", join: "all", conditions: [{ operator: "eq", value: "保留" }]
      } }] }
    }] });
    await workbook.commit(filter.id);
    expect(workbook.readAlignment(target)).toEqual({ horizontal: "general", vertical: "bottom", indent: 0 });
    expect(workbook.readAlignment(parseWorkbookRange("report", "B3"))).toEqual({ horizontal: "mixed", vertical: "mixed", indent: "mixed" });
    await workbook.undo("show-mixed");
    expect(workbook.readAlignment(target)).toEqual({ horizontal: "mixed", vertical: "mixed", indent: 0 });
  } finally { await workbook.close(); }
});
