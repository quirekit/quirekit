import { createWorkbookImageAsset, openWorkbook, parseWorkbookRange } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const source = createXlsx({ version: 1, revision: 0, id: "book", name: "Workbook", sheets: [
  { id: "sheet", name: "Sheet", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "订单", textRuns: [{ start: 0, end: 2, style: { bold: true } }] } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=LEN(A1)" } },
    { row: 1, column: 0, input: { kind: "value", value: 17 } }
  ] }
] });

it("shares frozen image records only on request and keeps repeated placements intact", () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT4sAAAAASUVORK5CYII=", "base64");
  const image = createWorkbookImageAsset("logo", png);
  const bytes = createXlsx({ version: 1, revision: 0, id: "book", name: "Logos", imageAssets: [image],
    sheets: [{ id: "sheet", name: "Sheet", cells: [0, 1].map(row => ({
      row, column: 0, input: { kind: "image" as const, assetId: image.id }
    })) }] });
  const shared = openXlsx("Shared", bytes, { shareCellInputs: true });
  const detached = openXlsx("Detached", bytes);
  expect(shared.snapshot.imageAssets).toHaveLength(1);
  expect(shared.snapshot.imageAssets![0]!.data).toBe(image.data);
  expect(Reflect.set(shared.snapshot.imageAssets![0]!, "data", "")).toBe(false);
  expect(Reflect.set(detached.snapshot.imageAssets![0]!, "data", "")).toBe(true);
  expect(shared.snapshot.sheets[0]!.cells.map(cell => cell.input)).toEqual(
    Array(2).fill({ kind: "image", assetId: shared.snapshot.imageAssets![0]!.id }));
  expect(shared.write(shared.snapshot)).toEqual(bytes);
});

it("shares only immutable cells with the write baseline and keeps the default import detached", async () => {
  const shared = openXlsx("Shared", source, { shareCellInputs: true });
  const detached = openXlsx("Detached", source);
  const sheet = shared.snapshot.sheets[0]!;
  const original = sheet.cells[0]!;
  const input = original.input;
  expect(sheet.cells).toEqual(detached.snapshot.sheets[0]!.cells);
  expect(input.kind).toBe("value");
  if (input.kind !== "value" || !input.textRuns?.length) throw new Error("The fixture must contain rich text.");

  expect(Reflect.set(sheet.cells, "0", sheet.cells[1])).toBe(false);
  expect(Reflect.set(original, "column", 2)).toBe(false);
  expect(Reflect.set(input, "value", "假订单")).toBe(false);
  expect(Reflect.set(input.textRuns, "0", {})).toBe(false);
  expect(Reflect.set(input.textRuns[0]!, "end", 1)).toBe(false);
  expect(Reflect.set(input.textRuns[0]!.style, "bold", false)).toBe(false);
  expect(shared.write(shared.snapshot)).toEqual(source);

  const detachedCell = detached.snapshot.sheets[0]!.cells[2]!;
  expect(Reflect.set(detachedCell.input, "value", 23)).toBe(true);
  const written = openXlsx("Edited", detached.write(detached.snapshot));
  expect(written.snapshot.sheets[0]!.cells[2]!.input).toEqual({ kind: "value", value: 23 });

  const workbook = await openWorkbook(shared.snapshot);
  try {
    const candidate = workbook.prepare({ operationId: "edit-detached-from-import", baseRevision: 0, commands: [
      { name: "setCells", target: parseWorkbookRange(sheet.id, "A2"), params: { value: 25 } }
    ] });
    await workbook.commit(candidate.id);
    expect(sheet.cells[2]!.input).toEqual({ kind: "value", value: 17 });
    const reopened = openXlsx("Edited session", shared.write(workbook.snapshot()));
    expect(reopened.snapshot.sheets[0]!.cells[2]!.input).toEqual({ kind: "value", value: 25 });
    await workbook.undo("undo-detached-edit");
    expect(shared.write(workbook.snapshot())).toEqual(source);
  } finally { await workbook.close(); }
});
