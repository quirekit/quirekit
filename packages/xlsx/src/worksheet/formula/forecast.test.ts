import { strFromU8, unzipSync } from "fflate";
import type { WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const forecast = "=_xlfn.FORECAST.ETS(13,$B$2:$B$13,A2:A13,0)";
const seed: WorkbookSnapshot = {
  version: 1, id: "ledger", name: "Ledger", revision: 0, sheets: [{ id: "orders", name: "Orders", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "Month" } },
    ...Array.from({ length: 12 }, (_, index) => [index + 1, 10 * (index + 1)].map((value, column) =>
      ({ row: index + 1, column, input: { kind: "value", value } as const }))).flat(),
    ...[forecast, "=E2+1", "=SUM(B2:B13)", "=FORECAST.LINEAR(13,B2:B13,A2:A13)", "=UnknownName+1"]
      .map((formula, index) => ({ row: index + 1, column: 4, input: { kind: "formula", formula } as const }))
  ] }]
};

/** @param changed - Row to change in column A. @returns Cached file after a local edit and recalculation. */
function save(changed: number) {
  const bytes = createXlsx(seed, { result: ({ row }) => ({ status: "value", value: [0, 130, 131, 700, 120, 1][row]! }) });
  const file = openXlsx("Ledger", bytes);
  const sheet = file.snapshot.sheets[0]!;
  const cells = sheet.cells.map(cell => cell.row === changed && cell.column === 0
    ? { ...cell, input: { kind: "value", value: changed ? 99 : "月份" } as const } : cell);
  return file.write({ ...file.snapshot, revision: 1, sheets: [{ ...sheet, cells }] }, {
    result: ({ row }) => row === 3 || row === 4 ? { status: "value", value: row === 3 ? 780 : 130 }
      : { status: "error", code: "#NAME?" }
  });
}

it("keeps an imported prediction and its dependent on a header edit without masking unrelated errors", () => {
  const saved = save(0);
  const xml = strFromU8(unzipSync(saved)["xl/worksheets/sheet1.xml"]!);
  expect(xml).toContain("<f>" + forecast.slice(1) + "</f><v>130</v>");
  expect(xml).toContain("<f>E2+1</f><v>131</v>");
  expect(xml).toContain("<f>SUM(B2:B13)</f><v>780</v>");
  expect(xml).toContain("<f>_xlfn.FORECAST.LINEAR(13,B2:B13,A2:A13)</f><v>130</v>");
  expect(xml).toContain("<f>UnknownName+1</f><v>#NAME?</v>");
  expect(openXlsx("Saved", saved).snapshot.sheets[0]?.cells[0]?.input).toEqual({ kind: "value", value: "月份" });
});

it("never passes off the original forecast as current after a timeline change", () => {
  const xml = strFromU8(unzipSync(save(1))["xl/worksheets/sheet1.xml"]!);
  expect(xml).not.toContain("<f>" + forecast.slice(1) + "</f><v>130</v>");
  expect(xml).not.toContain("<f>E2+1</f><v>131</v>");
});

it("accepts only complete numeric evidence, including forward references and stored zeroes", () => {
  const ref = "'Source, Q1'!";
  const series = ref + "$B$2:$B$13," + ref + "A2:A13";
  const formulas = [
    "=FORECAST.ETS(13," + series + ",0)",
    "=FORECAST.ETS(13,INDIRECT(\"B2:B13\"),A2:A13,0)",
    "=FORECAST.ETS(13," + ref + "B2:B14," + ref + "A2:A14,0)",
    "=FORECAST.ETS(13," + ref + "E2:E5," + ref + "A2:A5,0)",
    "=FORECAST.ETS(13,History,Timeline,0)",
    "=FORECAST.ETS(13," + series + ")+1",
    "=FORECAST.ETS(13," + ref + "B:B," + ref + "A:A,0)",
    "=FORECAST.ETS(13," + series + ")",
    "=FORECAST.ETS(13," + series + ")",
    "=FORECAST.LINEAR(13," + series + ")"
  ];
  const input = createXlsx({ ...seed, sheets: [
    { id: "report", name: "Report", cells: formulas.map((formula, row) => ({ row, column: 0, input: { kind: "formula", formula } })) },
    { ...seed.sheets[0]!, name: "Source, Q1" }
  ] }, { result: ({ row }) => row === 7 ? { status: "unavailable" } : row === 8 ? { status: "error", code: "#NUM!" }
    : { status: "value", value: 0 } });
  const file = openXlsx("Forward", input, { shareCellInputs: true });
  const [first, ...unverified] = file.snapshot.sheets[0]!.cells;
  expect(first!.input).toMatchObject({ savedCalculation: { result: { status: "value", value: 0 }, source: expect.stringMatching(/^[a-f0-9]{64}$/u) } });
  expect(first!.input.kind === "formula" && Object.isFrozen(first!.input.savedCalculation)).toBe(true);
  for (const { row, input } of unverified) {
    if (row === 8) expect(input).toMatchObject({ savedCalculation: { result: { status: "error", code: "#NUM!" } } });
    else expect(input).not.toHaveProperty("savedCalculation");
  }
});

it("does not turn a manual cache awaiting recalculation into evidence for current inputs", () => {
  const cached = createXlsx({ ...seed, calculationSettings: { mode: "manual", recalculateBeforeSave: false,
    iterativeCalculation: false, maxIterations: 100, maxChange: 0.001 }, formulaPendingRevision: 0,
    formulaResults: seed.sheets[0]!.cells.filter(cell => cell.input.kind === "formula")
      .map(({ row, column }) => ({ sheetId: "orders", row, column, result: { status: "value", value: 130 } })) });
  const { snapshot } = openXlsx("Manual", cached);
  expect(snapshot.formulaPendingRevision).toBe(0);
  expect(snapshot.formulaResults?.[0]?.result).toEqual({ status: "value", value: 130 });
  expect(snapshot.sheets[0]!.cells.find(cell => cell.column === 4)!.input).not.toHaveProperty("savedCalculation");
});
