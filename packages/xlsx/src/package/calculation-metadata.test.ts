import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../index";

const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "iterations", name: "Costs", sheets: [
  { id: "cost", name: "Cost", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=(A1+4)/2" } }] }
] };
const workbook = "xl/workbook.xml";
const worksheet = "xl/worksheets/sheet1.xml";

it.each(["0", "false"])("reads displayed precision %s and preserves the producer's other flags", precision => {
  const parts = unzipSync(createXlsx(seed));
  parts[workbook] = strToU8(strFromU8(parts[workbook]!).replace("<calcPr ",
    `<calcPr calcId="191029" fullPrecision="${precision}" concurrentCalc="0" `));
  const bytes = zipSync(parts);
  const source = openXlsx("Costs", bytes);
  expect(source.restrictions).toEqual([]);
  expect(source.snapshot.calculationSettings?.precisionAsDisplayed).toBe(true);
  expect(source.write(source.snapshot)).toEqual(bytes);

  const full = source.write({ ...source.snapshot, revision: 1, calculationSettings: undefined });
  const metadata = strFromU8(unzipSync(full)[workbook]!);
  expect(metadata).toContain('calcId="191029" fullPrecision="1" concurrentCalc="0"');
  expect(metadata).not.toContain("iterate=");
  expect(openXlsx("Costs", full).snapshot.calculationSettings).toBeUndefined();

  const created = createXlsx({ ...seed, calculationSettings: source.snapshot.calculationSettings });
  expect(strFromU8(unzipSync(created)[workbook]!)).toContain('fullPrecision="0"');
  expect(openXlsx("Costs", created).snapshot.calculationSettings?.precisionAsDisplayed).toBe(true);
});

it("keeps the valid precision flag when an unrelated iteration setting cannot be used", () => {
  const parts = unzipSync(createXlsx(seed));
  parts[workbook] = strToU8(strFromU8(parts[workbook]!).replace("<calcPr ",
    '<calcPr fullPrecision="false" iterateCount="0" '));
  const source = openXlsx("Costs", zipSync(parts));
  expect(source.snapshot.calculationSettings?.precisionAsDisplayed).toBe(true);
  expect(source.restrictions).toContain("迭代计算参数含暂未支持的值");
});

it("imports native iteration attributes and keeps unrelated calculation attributes and the new cache", () => {
  const parts = unzipSync(createXlsx(seed));
  parts[workbook] = strToU8(strFromU8(parts[workbook]!).replace("<calcPr ", '<calcPr calcId="191029" refMode="A1" iterate="true" iterateCount="25" iterateDelta="1e-5" '));
  const bytes = zipSync(parts);
  const source = openXlsx("Costs", bytes);
  expect(source.restrictions).toEqual([]);
  expect(source.snapshot.calculationSettings).toEqual({ iterativeCalculation: true, maxIterations: 25, maxChange: 0.00001 });
  expect(source.write(source.snapshot)).toEqual(bytes);

  const settings = { iterativeCalculation: false, maxIterations: 10, maxChange: 0.002 };
  const output = source.write({ ...source.snapshot, calculationSettings: settings }, { result: () => ({ status: "value", value: 0 }) });
  const saved = unzipSync(output);
  expect(strFromU8(saved[workbook]!)).toContain('calcId="191029" refMode="A1" iterate="0" iterateCount="10" iterateDelta="0.002"');
  expect(strFromU8(saved[worksheet]!)).toContain("<f>(A1+4)/2</f><v>0</v>");
  expect(openXlsx("Costs", output).snapshot.calculationSettings).toEqual(settings);
});

it.each(['iterate="1" iterateDelta="0"', 'iterate="1" iterateCount="32768"', 'iterate="true" iterateDelta="INF"'])(
  "retains the full source when iteration options are outside the calculation engine scope: %s", attributes => {
    const parts = unzipSync(createXlsx(seed));
    parts[workbook] = strToU8(strFromU8(parts[workbook]!).replace("<calcPr ", `<calcPr ${attributes} `));
    const bytes = zipSync(parts);
    const source = openXlsx("Costs", bytes);
    expect(source.restrictions).toContain("迭代计算参数含暂未支持的值");
    expect(source.original()).toEqual(bytes);
  });

it("writes a formula-result-only revision with native caches and honors its completed calculation on reopen", () => {
  const file = createXlsx(seed, { result: () => ({ status: "value", value: 0 }) });
  const source = openXlsx("Costs", file);
  expect(source.snapshot.formulaResults).toBeUndefined();
  const address = { sheetId: source.snapshot.sheets[0]!.id, row: 0, column: 0 };
  const output = source.write({ ...source.snapshot, revision: 1, formulaResults: [
    { ...address, result: { status: "value", value: 3.9990234375 } }
  ] });
  const parts = unzipSync(output);
  expect(strFromU8(parts[workbook]!)).toMatch(/<calcPr [^>]*fullCalcOnLoad="0"[^>]*calcCompleted="1"/u);
  expect(strFromU8(parts[worksheet]!)).toContain("<f>(A1+4)/2</f><v>3.9990234375</v>");
  const loaded = openXlsx("Costs", output);
  expect(loaded.snapshot.formulaResults).toMatchObject([{ row: 0, column: 0, result: { status: "value", value: 3.9990234375 } }]);
  expect(loaded.write(loaded.snapshot)).toEqual(output);

  parts[workbook] = strToU8(strFromU8(parts[workbook]!).replace('calcCompleted="1"', 'calcCompleted="1" forceFullCalc="1"'));
  expect(openXlsx("Costs", zipSync(parts)).snapshot.formulaResults).toBeUndefined();
});

it("reads native manual mode and preserves stale values, unavailable results and the original calculation flags", () => {
  const parts = unzipSync(createXlsx(seed, { result: () => ({ status: "value", value: 0 }) }));
  parts[workbook] = strToU8(strFromU8(parts[workbook]!).replace(
    '<calcPr fullCalcOnLoad="1"', '<calcPr calcMode="manual" calcOnSave="1" calcCompleted="0" fullCalcOnLoad="0"'));
  const bytes = zipSync(parts);
  const incoming = openXlsx("Costs", bytes);
  expect(incoming.restrictions).toEqual([]);
  expect(incoming.snapshot).toMatchObject({ calculationSettings: { mode: "manual", recalculateBeforeSave: true }, formulaPendingRevision: 0,
    formulaResults: [{ row: 0, column: 0, result: { status: "value", value: 0 } }] });
  expect(incoming.write(incoming.snapshot)).toEqual(bytes);

  const sheet = incoming.snapshot.sheets[0]!;
  const pending = incoming.write({ ...incoming.snapshot, revision: 1, formulaPendingRevision: 1,
    sheets: [{ ...sheet, cells: [...sheet.cells, { row: 1, column: 0, input: { kind: "formula", formula: "=A1+1" } }] }],
    formulaResults: [...incoming.snapshot.formulaResults!, { sheetId: sheet.id, row: 1, column: 0, result: { status: "unavailable" } }] });
  const saved = unzipSync(pending);
  expect(strFromU8(saved[workbook]!)).toContain('calcMode="manual" calcOnSave="1" calcCompleted="0" fullCalcOnLoad="0"');
  expect(strFromU8(saved[worksheet]!)).toContain("<f>A1+1</f>");
  const reopened = openXlsx("Costs", pending);
  expect(reopened.snapshot.calculationSettings?.recalculateBeforeSave).toBe(true);
  expect(reopened.snapshot.formulaPendingRevision).toBe(0);
  expect(reopened.snapshot.formulaResults?.map(entry => entry.result)).toEqual([{ status: "value", value: 0 }, { status: "unavailable" }]);

  const automatic = incoming.write({ ...incoming.snapshot, revision: 1, formulaPendingRevision: undefined, calculationSettings: undefined });
  const metadata = strFromU8(unzipSync(automatic)[workbook]!);
  expect(metadata).toContain('calcMode="auto"');
  expect(metadata).not.toContain("calcOnSave=");
  expect(openXlsx("Costs", automatic).snapshot.calculationSettings).toBeUndefined();
});

it.each([["", true], [' calcOnSave="true"', true], [' calcOnSave="0"', false], [' calcOnSave="false"', false]] as const)(
  "interprets native manual save calculation properties %s and preserves unchanged bytes", (attribute, expected) => {
    const parts = unzipSync(createXlsx(seed, { result: () => ({ status: "value", value: 0 }) }));
    parts[workbook] = strToU8(strFromU8(parts[workbook]!).replace("<calcPr ", `<calcPr calcMode="manual"${attribute} `));
    const bytes = zipSync(parts);
    const source = openXlsx("Costs", bytes);
    expect(source.snapshot.calculationSettings).toMatchObject({ mode: "manual", recalculateBeforeSave: expected });
    expect(source.write(source.snapshot)).toEqual(bytes);

    const calculationSettings = { ...source.snapshot.calculationSettings!, recalculateBeforeSave: !expected };
    const changed = source.write({ ...source.snapshot, revision: 1, calculationSettings });
    expect(strFromU8(unzipSync(changed)[workbook]!)).toContain(`calcOnSave="${expected ? "0" : "1"}"`);
    expect(openXlsx("Costs", changed).snapshot.calculationSettings).toEqual(calculationSettings);
  }
);
