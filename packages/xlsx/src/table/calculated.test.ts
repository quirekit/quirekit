import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../index";
import { compileXlsxSharedReferences } from "../worksheet/formula/shared/references";

const tablePath = "xl/tables/table1.xml";
const fixture = readFileSync(new URL("../../test/fixtures/calculated-structured-table.xlsx", import.meta.url));

it("round-trips scalar calculated columns, their first-row formulas and existing exceptions", async () => {
  const file = openXlsx("Calculated columns", fixture);
  expect(file.restrictions).toEqual([]);
  const table = file.snapshot.structuredTables![0]!;
  expect(table.calculatedColumns).toEqual([
    { column: 2, formula: "=[[#This Row],[Amount]]*2" },
    { column: 3, formula: "=B2*$H$1+Rates!$B$1" }
  ]);
  const { sheetId } = table.range;
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance, calculation: async () => ({
    apply: async () => {}, close() {}, read: () => ({ status: "unavailable" }),
    /** @param formula - A1 expression. @param rows - Row offset. @param columns - Column offset.
     * @returns Shifted references using the XLSX shared formula reader. */
    translate(formula, rows, columns) { return compileXlsxSharedReferences(formula)(rows, columns); }
  }) });
  /** @param operationId - Local edit identity. @param command - Normal workbook input. @returns Applied edit. */
  const apply = (operationId: string, command: WorkbookCommandCall) => book.commit(book.prepare({
    operationId, baseRevision: book.revision, commands: [command]
  }).id);
  try {
    await apply("update-amount", { name: "setCells", target: parseWorkbookRange(sheetId, "B2"), params: { value: 15 } });
    expect(unzipSync(file.write(book.snapshot()))[tablePath]).toEqual(unzipSync(fixture)[tablePath]);
    await apply("rename-amount", { name: "setCells", target: parseWorkbookRange(sheetId, "B1"), params: { value: "Net [USD]" } });
    await apply("record", { name: "setCells", target: parseWorkbookRange(sheetId, "B5"), params: { value: 7, expandTable: true } });
    const snapshot = book.snapshot();
    const bytes = file.write(snapshot);
    const xml = strFromU8(unzipSync(bytes)[tablePath]!);
    expect(xml).toContain('<autoFilter ref="A1:D5"');
    expect(xml).toContain("<calculatedColumnFormula>[[#This Row],[Net '[USD']]]*2</calculatedColumnFormula>");
    expect(xml).toContain("<calculatedColumnFormula>B2*$H$1+Rates!$B$1</calculatedColumnFormula>");
    for (const reopened of [openXlsx("After entry", bytes), openXlsx("New package", createXlsx(snapshot))]) {
      expect(reopened.restrictions).toEqual([]);
      expect(reopened.snapshot.structuredTables?.[0]?.calculatedColumns).toEqual(snapshot.structuredTables?.[0]?.calculatedColumns);
      expect(reopened.snapshot.sheets[0]?.cells).toEqual(expect.arrayContaining([
        { row: 2, column: 2, input: { kind: "value", value: 99 } },
        { row: 4, column: 2, input: { kind: "formula", formula: "=[[#This Row],[Net '[USD']]]*2" } },
        { row: 4, column: 3, input: { kind: "formula", formula: "=B5*$H$1+Rates!$B$1" } }
      ]));
    }
    const updatedFormula = "=[@[Net '[USD']]]*3";
    await apply("column-rules", { name: "setStructuredTableCalculatedColumns", target: parseWorkbookRange(sheetId, "C1"), params: { id: table.id,
      columns: [{ column: "C", formula: updatedFormula }, { column: "D", formula: null }] } });
    const edited = file.write(book.snapshot());
    const editedXml = strFromU8(unzipSync(edited)[tablePath]!);
    expect(editedXml).toContain("<calculatedColumnFormula>[@[Net '[USD']]]*3</calculatedColumnFormula>");
    expect(editedXml).not.toContain("<calculatedColumnFormula>B2*$H$1+Rates!$B$1</calculatedColumnFormula>");
    const reopened = openXlsx("Updated rules", edited);
    expect(reopened.snapshot.structuredTables?.[0]?.calculatedColumns).toEqual([{ column: 2, formula: updatedFormula }]);
    expect(reopened.snapshot.sheets[0]?.cells).toEqual(expect.arrayContaining([
      { row: 1, column: 2, input: { kind: "formula", formula: updatedFormula } },
      { row: 2, column: 2, input: { kind: "value", value: 99 } },
      { row: 4, column: 3, input: { kind: "formula", formula: "=B5*$H$1+Rates!$B$1" } }
    ]));
    for (const key of ["column-rules", "record", "heading", "amount"]) await book.undo(`undo-${key}`);
    expect(file.write(book.snapshot())).toEqual(new Uint8Array(fixture));
  } finally { await book.close(); }
});

it("keeps array calculated columns in the retained original file", () => {
  const parts = unzipSync(fixture);
  parts[tablePath] = strToU8(strFromU8(parts[tablePath]!).replace("<calculatedColumnFormula>", '<calculatedColumnFormula array="1">'));
  const bytes = zipSync(parts);
  const file = openXlsx("Array declaration", bytes);
  expect(file.restrictions).toContain("结构化表");
  expect(file.write(file.snapshot)).toEqual(bytes);
});
