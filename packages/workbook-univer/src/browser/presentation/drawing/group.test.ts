import { defaultWorkbookShapeStyle, openWorkbookJournal, type WorkbookShapeConnector } from "@quirekit/workbook";
import { expect, test } from "vitest";
import type { WorkbookGridShape } from "../../types";
import { drawingFrame } from "./geometry";
import { gridDrawingGroupCommands, prepareGridDrawingGroup, projectGridDrawingGroup } from "./group";
import type { GridDrawingGroupDrag } from "./types";

/** @param id - Fixture identity. @param column - Initial column. @param connector - Optional bound endpoints.
 * @returns A shape with a 20-pixel worksheet frame. */
function rectangle(id: string, column: number, connector?: WorkbookShapeConnector): WorkbookGridShape {
  const anchor = { sheetId: "orders", from: { row: 1, column, x: 0, y: 0 }, to: { row: 2, column: column + 1, x: 0, y: 0 } };
  const preset = connector ? "line" : "rect";
  return { anchor, shape: { id, anchor, order: column, name: id, preset, text: "", style: defaultWorkbookShapeStyle(preset), connector },
    selection: { shapeId: id, sheetId: "orders", label: id, sources: [] }, paint() {} };
}

const skeleton = {
  columnWidthAccumulation: [20, 40, 60, 80, 100], rowHeightAccumulation: [20, 40, 60, 80, 100],
  worksheet: { getSheetId: () => "orders" },
  getNoMergeCellWithCoordByIndex(row: number, column: number) { return { startX: column * 20, startY: row * 20 }; }
} as GridDrawingGroupDrag["skeleton"];

test("uses one clamped displacement at zoom and stages connection targets before the line", () => {
  const rectangleTarget = rectangle("target", 1);
  const connector = rectangle("line", 3, { startConnection: { shapeId: "target", site: 1 } });
  const placement: Parameters<typeof prepareGridDrawingGroup>[1] = drawing => ({ frame: drawingFrame(skeleton, drawing) });
  expect(prepareGridDrawingGroup([connector], placement)).toMatch(/同时选中连接线/);
  const group = prepareGridDrawingGroup([connector, rectangleTarget], placement);
  if (typeof group === "string") throw new Error(group);

  const preview = projectGridDrawingGroup({ group, id: 1, revision: 5, skeleton, scale: [1.25, 1.25], start: { x: 0, y: 0 } }, { x: 75, y: -50 });
  expect(preview?.translation).toEqual({ x: 20, y: -20 });
  const commands = gridDrawingGroupCommands(group, skeleton, preview!.translation!);
  expect(commands).toMatchObject([
    { name: "updateFloatingShape", params: { id: "target", position: { from: { cell: "C1", x: 0, y: 0 } } } },
    { name: "updateFloatingShape", params: { id: "line", position: { from: { cell: "E1", x: 0, y: 0 }, to: { cell: "E2", x: 20, y: 0 } } } }
  ]);
  expect(connector.shape.connector?.startConnection).toEqual({ shapeId: "target", site: 1 });
});

test("rejects the whole move when authorization for one drawing's destination is withdrawn", async () => {
  const drawings = [rectangle("27192f47-2ace-4922-bf33-1feffaabe022", 1), rectangle("d5f1307a-cb10-44ba-9d78-ad5da44f73a5", 3)];
  const shapes = drawings.map(drawing => drawing.shape);
  let protectDestination = false;
  const { session } = await openWorkbookJournal({ version: 1, revision: 0, id: "drawing-group", name: "Drawing group",
    sheets: [{ id: "orders", name: "Orders", cells: [] }], shapes }, {
    authorizeWrite: ranges => !protectDestination || ranges.every(range => range.endColumn < 4)
  });
  try {
    const group = prepareGridDrawingGroup(drawings, drawing => ({ frame: drawingFrame(skeleton, drawing) }));
    if (typeof group === "string") throw new Error(group);
    const commands = gridDrawingGroupCommands(group, skeleton, { x: 20, y: -20 });
    const before = session.shapes();
    const proposed = session.prepare({ operationId: "before-protection", baseRevision: session.revision, commands });
    protectDestination = true;
    await expect(session.commit(proposed.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(session.shapes()).toEqual(before);

    protectDestination = false;
    await session.commit(session.prepare({ operationId: "move-together", baseRevision: session.revision, commands }).id);
    expect(session.shapes().map(shape => shape.anchor.from.column)).toEqual([2, 4]);
    await session.undo("undo-together");
    expect(session.shapes()).toEqual(before);
  } finally { await session.close(); }
});
