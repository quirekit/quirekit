/// <reference types="node" />

import { readFileSync } from "node:fs";
import { openWorkbook, parseWorkbookRange } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, test } from "vitest";
import { openXlsx } from "../package/read";

test("keeps producer-native text boxes and themed WPS shapes editable", async () => {
  const native = new Uint8Array(readFileSync(new URL("../../test/fixtures/native-worksheet-shapes.xlsx", import.meta.url)));
  const parts = unzipSync(native), drawingPart = "xl/drawings/drawing1.xml";
  parts[drawingPart] = strToU8(strFromU8(parts[drawingPart]!).replace("<a:xfrm>", '<a:xfrm rot="1350000">'));
  const bytes = zipSync(parts);
  const file = openXlsx("Shapes", bytes);
  expect(file.restrictions).toEqual([]);
  expect(file.write(file.snapshot)).toEqual(bytes);
  const [box, rectangle] = file.snapshot.shapes!;
  expect(box).toMatchObject({ preset: "textBox", text: "订单说明\n本期小结", order: 0, rotation: 22.5,
    style: { fill: "#CDEADE", stroke: "#087F66", strokeWidth: 2, color: "#243B53", font: "Arial", size: 13,
      bold: true, horizontal: "center", vertical: "center" } });
  expect(rectangle).toMatchObject({ name: "矩形 1", preset: "rect", order: 1, style: { fill: "#4F81BD" } });
  const session = await openWorkbook(file.snapshot);
  try {
    const target = parseWorkbookRange(box!.anchor.sheetId, "E5:G9");
    const candidate = session.prepare({ operationId: "edit-native-shape", baseRevision: 0, commands: [{
      name: "updateFloatingShape", target, params: { id: box!.id, text: "来源：订单\n已复核", style: { italic: true }, rotation: -22.5,
        position: { from: { cell: "E5" }, to: { cell: "G10" } } }
    }] });
    expect(session.shapes()[0]?.text).toBe("订单说明\n本期小结");
    await session.commit(candidate.id);
    const saved = openXlsx("Edited", file.write(session.snapshot()));
    expect(saved.restrictions).toEqual([]);
    expect(saved.snapshot.shapes?.[0]).toMatchObject({ id: box!.id, text: "来源：订单\n已复核", rotation: 337.5, style: { bold: true, italic: true },
      anchor: { from: { row: 4, column: 4, x: 0, y: 0 }, to: { row: 9, column: 6, x: 0, y: 0 } } });
    expect(saved.snapshot.shapes?.[1]).toMatchObject({ id: rectangle!.id, order: 1 });
    await session.undo("undo-native-shape");
    expect(session.shapes()).toEqual([box, rectangle]);
  } finally { await session.close(); }
});

test("shares one native drawing part with pictures and charts without changing their media or ordering", async () => {
  const bytes = Uint8Array.from(readFileSync(new URL("../../test/fixtures/native-floating-pictures.xlsx", import.meta.url)));
  const file = openXlsx("Mixed drawings", bytes);
  const [sheet] = file.snapshot.sheets;
  const session = await openWorkbook(file.snapshot);
  try {
    const target = parseWorkbookRange(sheet!.id, "B3:D7");
    const candidate = session.prepare({ operationId: "mixed-drawing", baseRevision: 0, commands: [
      { name: "createFloatingShape", target, params: { preset: "diamond", name: "Label" } },
      { name: "createChart", target: parseWorkbookRange(sheet!.id, "A1:A3"), params: { type: "column", title: "Alongside shapes" } }
    ] });
    await session.commit(candidate.id);
    const [shape] = session.shapes();
    const edited = openXlsx("Mixed drawings", file.write(session.snapshot()));
    expect(edited.restrictions).toEqual([]);
    expect(edited.snapshot.shapes?.[0]).toMatchObject({ id: shape!.id, order: shape!.order, preset: "diamond" });
    expect(edited.snapshot.pictures).toEqual(session.pictures());
    expect(edited.snapshot.charts).toEqual(session.charts());
    expect(edited.snapshot.imageAssets).toEqual(file.snapshot.imageAssets);
  } finally { await session.close(); }
});
