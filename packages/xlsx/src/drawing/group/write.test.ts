import { readFileSync } from "node:fs";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall } from "@quirekit/workbook";
import { strFromU8, unzipSync } from "fflate";
import { expect, test } from "vitest";
import { createXlsx } from "../../create";
import { openXlsx } from "../../package/read";

test("writes nested groups, relationships and child transforms into the native worksheet drawing", async () => {
  const bytes = readFileSync(new URL("../../../test/fixtures/native-floating-pictures.xlsx", import.meta.url));
  const original = openXlsx("Pictures", bytes);
  const sheetId = original.snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(original.snapshot, { appearance: original.appearance });
  const target = parseWorkbookRange(sheetId, "F9:J13");
  const [photo, otherPhoto] = workbook.pictures();
  /** @param operationId - Mutation identity. @param commands - Native workbook mutations. */
  async function commit(operationId: string, ...commands: WorkbookCommandCall[]): Promise<void> {
    await workbook.commit(workbook.prepare({ operationId, baseRevision: workbook.revision, commands }).id);
  }
  try {
    await commit("shape", { name: "createFloatingShape", target, params: { preset: "rect", rotation: 90 } });
    const [rect] = workbook.shapes();
    await commit("connector", { name: "createFloatingShape", target, params: { preset: "line", endpoints: {
      start: { cell: "H12" }, end: { cell: "L15" }
    }, connector: { startConnection: { shapeId: rect!.id, site: 3 } } } });
    const [, line] = workbook.shapes();
    await commit("inner", { name: "groupDrawings", target, params: { ids: [photo!.id, rect!.id], name: "Picture and shape" } });
    await commit("outer", { name: "groupDrawings", target, params: { ids: [rect!.id, line!.id], name: "Presentation" } });
    const shapes = workbook.shapes(), pictures = workbook.pictures();
    const outer = shapes[0]!.groupPath![0]!.id;
    const saved = original.write(workbook.snapshot());
    const zip = unzipSync(saved), drawing = strFromU8(zip["xl/drawings/drawing1.xml"]!);
    expect(drawing.match(/<xdr:grpSp>/gu)).toHaveLength(2);
    expect(drawing.match(/<xdr:twoCellAnchor>/gu)).toHaveLength(2);
    expect(drawing).toMatch(/<a:stCxn id="\d+" idx="3"\/>/u);
    expect(zip["xl/media/image1.png"]).toEqual(unzipSync(bytes)["xl/media/image1.png"]);

    const reopened = openXlsx("Grouped", saved);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.write(reopened.snapshot)).toEqual(saved);
    expect(reopened.snapshot.pictures).toMatchObject([{ id: otherPhoto!.id }, { id: photo!.id, groupPath: pictures.find(picture => picture.id === photo!.id)!.groupPath }]);
    const rotated = reopened.snapshot.shapes!.find(shape => shape.id === rect!.id)!;
    expect(rotated).toMatchObject({ anchor: rect!.anchor, rotation: 90, groupPath: shapes[0]!.groupPath });
    expect(reopened.snapshot.shapes!.find(shape => shape.id === line!.id)).toMatchObject({
      connector: { startConnection: { shapeId: rect!.id, site: 3 } }, groupPath: [{ id: outer }]
    });
    const second = await openWorkbook(reopened.snapshot, { appearance: reopened.appearance });
    try {
      await second.commit(second.prepare({ operationId: "open-group", baseRevision: second.revision, commands: [
        { name: "ungroupDrawings", target: { ...target, sheetId: reopened.snapshot.sheets[0]!.id }, params: { ids: [outer] } }
      ] }).id);
      const ungrouped = openXlsx("Ungrouped", reopened.write(second.snapshot()));
      expect(ungrouped.restrictions).toEqual([]);
      expect(ungrouped.snapshot.shapes!.find(shape => shape.id === rect!.id)?.groupPath).toEqual(rotated.groupPath!.slice(1));
      expect(ungrouped.snapshot.shapes!.find(shape => shape.id === line!.id)?.groupPath).toBeUndefined();
    } finally { await second.close(); }
  } finally { await workbook.close(); }
});

test("reopens an oblique group transform with the author's digit width", async () => {
  const sheetId = "orders", drawingDigitWidth = 9;
  const workbook = await openWorkbook({ id: "book", version: 1, revision: 0, name: "Group transform",
    sheets: [{ id: sheetId, name: "Orders", cells: [] }] }, { drawingDigitWidth });
  const target = parseWorkbookRange(sheetId, "C20:E23");
  /** @param operationId - Mutation identity. @param commands - Edits to commit together. */
  async function commit(operationId: string, ...commands: WorkbookCommandCall[]): Promise<void> {
    await workbook.commit(workbook.prepare({ operationId, baseRevision: workbook.revision, commands }).id);
  }
  try {
    await commit("draw", { name: "createFloatingShape", target, params: { preset: "rect" } },
      { name: "createFloatingShape", target: parseWorkbookRange(sheetId, "H20:J23"), params: { preset: "ellipse" } });
    await commit("group", { name: "groupDrawings", target, params: { ids: workbook.shapes().map(shape => shape.id) } });
    const id = workbook.shapes()[0]!.groupPath![0]!.id;
    await commit("transform", { name: "transformDrawingGroup", target, params: { id, rotation: 15, scale: 1.25 } });
    const reopened = openXlsx("Group transform", createXlsx(workbook.snapshot(), { drawingDigitWidth }));
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.shapes).toMatchObject(workbook.shapes().map(({ id, anchor, groupPath, rotation }) =>
      ({ id, anchor: { ...anchor, sheetId: reopened.snapshot.sheets[0]!.id }, groupPath, rotation })));
  } finally { await workbook.close(); }
});
