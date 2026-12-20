import type { WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

it("accepts direct language calls, preserving the type of an error-shaped string without trusting other names", () => {
  const formulas = [
    '=_xlfn.TRANSLATE(A1,,"de")',
    '=DETECTLANGUAGE(A1)',
    '=TRANSLATE(A1,"en","de")',
    '=TRANSLATE(A1:A3,"en","de")',
    '=TRANSLATE(A1&"!", "en", "de")',
    '=TRANSLATE(INDIRECT("A1"),"en","de")',
    '=DETECTLANGUAGE(A2)',
    '=DETECTLANGUAGE(A3)',
    '=DETECTLANGUAGE(A1, "extra")',
    '=UnknownFunction(A1)',
    '=UPPER(A1)',
    '=TRANSLATE(A1,"en","fr")&"!"',
    '=TRANSLATE(A1,"en","es")'
  ];
  const book: WorkbookSnapshot = { id: "source", version: 1, name: "Status", revision: 0, sheets: [
    { id: "data", name: "Status", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "Invoice" } },
      { row: 1, column: 0, input: { kind: "value", value: 12 } },
      { row: 2, column: 0, input: { kind: "formula", formula: "=A1" } },
      ...formulas.map((formula, row) => ({ row, column: 1, input: { kind: "formula", formula } as const }))
    ] }
  ] };
  const bytes = createXlsx(book, { result: ({ row }) => row === 1 ? { status: "error", code: "#VALUE!" }
    : row === 2 ? { status: "value", value: 0 } : row === 12 ? { status: "unavailable" }
      : { status: "value", value: "#N/A" } });
  const { snapshot } = openXlsx("Invoice", bytes, { shareCellInputs: true });
  const cells = snapshot.sheets[0]!.cells.filter(cell => cell.column === 1);
  expect(cells).toHaveLength(formulas.length);
  for (const { input, row } of cells) {
    expect(input).not.toHaveProperty("externalResult");
    if (row > 1) expect(input).not.toHaveProperty("savedCalculation");
    else {
      const result = input.kind === "formula" && input.savedCalculation?.result;
      expect(result).toEqual(row ? { status: "error", code: "#VALUE!" } : { status: "value", value: "#N/A" });
      expect(Object.isFrozen(result)).toBe(true);
    }
  }
});
