import { type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const saved = { status: "value", value: "Pending Collection" } as const;
const formula = '=_wpsfn.WPSAI.TRANSLATE(I2,"英语")';
const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "external-cache", name: "Orders", sheets: [{ id: "orders", name: "Orders", cells: [
  { row: 1, column: 6, input: { kind: "formula", formula } },
  { row: 1, column: 7, input: { kind: "formula", formula: '="_wpsfn.WPSAI.TRANSLATE(I2)"' } },
  { row: 1, column: 8, input: { kind: "value", value: "待回款" } },
  { row: 2, column: 6, input: { kind: "formula", formula } }
] }] };

it("loads the WPS formula scalar independently of automatic calculation and saves its original expression and value", () => {
  const path = "xl/worksheets/sheet1.xml";
  const parts = unzipSync(createXlsx(seed, { result: () => saved }));
  const sheetXml = strFromU8(parts[path]!);
  expect(sheetXml).toContain(`<c r="G2"><f>${formula.slice(1)}</f></c>`);
  parts[path] = strToU8(sheetXml.replace(`<c r="G2"><f>${formula.slice(1)}</f></c>`,
    `<c r="G2" t="str"><f>${formula.slice(1)}</f><v>Pending Collection</v></c>`));
  const original = zipSync(parts);
  const file = openXlsx("Orders", original);
  expect(file.restrictions).toEqual([]);
  expect(file.snapshot.formulaResults).toBeUndefined();
  const sheet = file.snapshot.sheets[0]!;
  expect(sheet.cells[0]!.input).toEqual({ kind: "formula", formula, externalResult: saved });
  expect(sheet.cells[1]!.input).not.toHaveProperty("externalResult");
  expect(sheet.cells[3]!.input).not.toHaveProperty("externalResult");
  expect(file.write(file.snapshot)).toEqual(original);

  const output = file.write({ ...file.snapshot, revision: 1, sheets: [{ ...sheet,
    cells: [...sheet.cells, { row: 3, column: 0, input: { kind: "value", value: 42 } }]
  }] }, { result: () => ({ status: "error", code: "#NAME?" }) });
  const xml = strFromU8(unzipSync(output)[path]!);
  expect(xml).toContain(`<c r="G2" t="str"><f>${formula.slice(1)}</f><v>Pending Collection</v></c>`);
  expect(openXlsx("Reopened", output).snapshot.sheets[0]!.cells[0]!.input).toEqual(sheet.cells[0]!.input);
  expect(xml).toContain(`<c r="G3"><f>${formula.slice(1)}</f></c>`);
});
