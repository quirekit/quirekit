import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const id = "tasks";
const range = parseWorkbookRange(id, "A2:A1048576");
const source: WorkbookSnapshot = { version: 1, revision: 0, id, name: "Tasks", sheets: [{
  id, name: "Tasks", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "Progress" } },
    { row: 1, column: 0, input: { kind: "value", value: 0.35 } },
    { row: 2, column: 0, input: { kind: "formula", formula: "=A2*2" } },
    { row: 3, column: 0, input: { kind: "value", value: "Keep this text" } }
  ], formats: [{ row: 1, column: 0, format: { bold: true, numberFormat: "0.00" } }],
  validations: [{ range, definition: { type: "progress", color: "#54AFDB" } }],
  conditionalFormats: [{ id: "highlight", ranges: [parseWorkbookRange(id, "B2:B4")], predicate: { kind: "duplicate" },
    style: { background: "#FFF000" }, stopIfTrue: false }]
}] };
const path = "xl/worksheets/sheet1.xml";

it("writes a sparse native progress range and removes only its associated native rules", async () => {
  const bytes = createXlsx(source, { result: () => ({ status: "value", value: 0.7 }) });
  const parts = unzipSync(bytes), xml = strFromU8(parts[path]!);
  expect(xml).toContain('sqref="A2:A1048576"');
  expect(xml).toContain('<formula>ISNUMBER(A2)</formula>');
  expect(xml).toContain('<dataBar minLength="0" maxLength="100" showValue="1"><cfvo type="num" val="0"/><cfvo type="num" val="1"/>');
  expect(xml).toContain('<color rgb="FF54AFDB"/>');
  expect(xml).toContain('<formula1>0</formula1><formula2>1</formula2>');
  expect(xml.match(/<c /gu)).toHaveLength(4);
  expect(strFromU8(parts["xl/styles.xml"]!)).toContain('<numFmt numFmtId="9" formatCode="0%"/>');

  const file = openXlsx("Tasks", bytes);
  const owner = file.snapshot.sheets[0]!.id;
  expect(file.restrictions).toEqual([]);
  expect(file.snapshot.sheets[0]?.validations).toMatchObject([{ range: { ...range, sheetId: owner }, definition: { type: "progress", color: "#54AFDB" } }]);
  expect(file.snapshot.sheets[0]?.conditionalFormats).toMatchObject([{ predicate: { kind: "duplicate" } }]);
  expect(file.snapshot.sheets[0]?.cells.map(({ input }) => input)).toEqual(source.sheets[0]?.cells.map(({ input }) => input));
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const candidate = workbook.prepare({ operationId: "remove-progress", baseRevision: workbook.revision, commands: [
      { name: "clearDataValidation", target: parseWorkbookRange(owner, "A2:A1048576"), params: {} }
    ] });
    await workbook.commit(candidate.id);
    const saved = file.write(workbook.snapshot());
    const result = strFromU8(unzipSync(saved)[path]!);
    expect(result).not.toMatch(/dataBar|ISNUMBER|dataValidations/u);
    expect(result).toContain('type="duplicateValues"');
    expect(openXlsx("Tasks", saved).restrictions).toEqual([]);
    expect(workbook.readFormat({ sheetId: owner, row: 1, column: 0 })).toMatchObject({ bold: true, numberFormat: "0.00" });
    await workbook.undo("restore-progress");
    expect(file.write(workbook.snapshot())).toEqual(bytes);
  } finally { await workbook.close(); }
});

it("retains an original conditional format whose progress components differ", () => {
  const parts = unzipSync(createXlsx(source));
  parts[path] = strToU8(strFromU8(parts[path]!).replace("ISNUMBER(A2)", "A2&gt;=2"));
  const bytes = zipSync(parts);
  const file = openXlsx("Unmatched native conditions", bytes);
  expect(file.restrictions).toContain("条件格式包含暂未支持的规则或样式");
  expect(file.snapshot.sheets[0]?.validations?.[0]?.definition.type).toBe("decimal");
  expect(file.write(file.snapshot)).toEqual(bytes);
});
