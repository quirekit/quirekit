import { expect, test } from "vitest";
import { openWorkbookJournal, parseWorkbookRange, workbookConnectorEndpoints, type WorkbookCommandCall, type WorkbookSnapshot } from "../index";

const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "drawing-transfer", name: "Drawing transfer",
  sheets: [{ id: "orders", name: "Orders", cells: [] }, { id: "report", name: "Report", cells: [] }] };

test("copies a mixed drawing selection and moves the originals across sheets in one authorized revision", async () => {
  let protectDestination = false;
  const { session } = await openWorkbookJournal(seed, { authorizeWrite: ranges => !protectDestination || ranges.every(range => range.sheetId !== "report") });
  /** @param operationId - Test edit identity. @param commands - Workbook operations. @returns A staged workbook edit. */
  const prepare = (operationId: string, ...commands: WorkbookCommandCall[]) => session.prepare({ operationId, baseRevision: session.revision, commands });
  const left = parseWorkbookRange("orders", "B3:C4"), right = parseWorkbookRange("orders", "G3:H4");
  const destination = parseWorkbookRange("report", "D5");
  try {
    await session.commit(prepare("shapes-and-chart",
      { name: "createFloatingShape", target: left, params: { preset: "rect", rotation: 30 } },
      { name: "createFloatingShape", target: right, params: { preset: "textBox", text: "Destination" } },
      { name: "createChart", target: right, params: { type: "column", title: "Order amounts",
        position: { from: { cell: "C10" }, to: { cell: "H16" } }, binding: { series: [{ values: { sheetId: "orders", range: "A1:A4" } }] } } }
    ).id);
    const [a, b] = session.shapes();
    const endpoints = { startConnection: { shapeId: a!.id, site: 3 }, endConnection: { shapeId: b!.id, site: 1 } };
    await session.commit(prepare("line", { name: "createFloatingShape", target: left, params: { preset: "line", connector: endpoints } }).id);
    const shapes = session.shapes(), [chart] = session.charts();
    const ids = [chart!.id, ...shapes.map(shape => shape.id)];
    const copy = { name: "transferDrawings", target: destination, params: { mode: "copy", ids } } as const;
    const stagedCopy = prepare("copy", copy);
    expect(stagedCopy.shapeChanges).toHaveLength(3);
    expect(session.shapes()).toEqual(shapes);
    await session.commit(stagedCopy.id);
    const replicas = session.shapes().filter(shape => shape.anchor.sheetId === "report");
    expect(replicas[0]).toMatchObject({ rotation: 30, anchor: { from: { row: 4, column: 3 } } });
    expect(replicas[2]?.connector).toMatchObject({ startConnection: { shapeId: replicas[0]?.id }, endConnection: { shapeId: replicas[1]?.id } });
    expect(session.charts()[1]?.binding).toEqual(chart?.binding);
    await session.undo("undo-copy");

    const move = { ...copy, params: { mode: "move", ids } } as const;
    const stagedMove = prepare("blocked-move", move);
    protectDestination = true;
    await expect(session.commit(stagedMove.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(session.shapes()).toEqual(shapes);
    expect(session.charts()).toEqual([chart]);
    protectDestination = false;

    await session.commit(prepare("move", move).id);
    expect(session.shapes().map(shape => shape.id)).toEqual(shapes.map(shape => shape.id));
    expect(session.shapes().every(shape => shape.anchor.sheetId === "report")).toBe(true);
    expect(session.shapes()[2]?.connector).toMatchObject(endpoints);
    expect(session.charts()[0]).toMatchObject({ id: chart!.id, anchor: { sheetId: "report" }, binding: chart!.binding });
    await session.undo("undo-move");
    expect(session.shapes()).toEqual(shapes);
    expect(session.charts()).toEqual([chart]);
  } finally { await session.close(); }
});

test("keeps a stationary connector's free endpoint when its target is moved to another worksheet", async () => {
  const { session } = await openWorkbookJournal(seed);
  /** @param operationId - Test edit identity. @param commands - Workbook operations. @returns A staged edit. */
  const prepare = (operationId: string, ...commands: WorkbookCommandCall[]) => session.prepare({ operationId, baseRevision: session.revision, commands });
  const source = parseWorkbookRange("orders", "B3:C4"), destination = parseWorkbookRange("report", "A1");
  try {
    await session.commit(prepare("target", { name: "createFloatingShape", target: source, params: { preset: "rect" } }).id);
    const target = session.shapes()[0]!;
    await session.commit(prepare("partly-bound-line", { name: "createFloatingShape", target: source, params: {
      preset: "line", endpoints: { start: { cell: "B3" }, end: { cell: "F5" } }, connector: { startConnection: { shapeId: target.id, site: 3 } }
    } }).id);
    const line = session.shapes()[1]!;
    const ends = workbookConnectorEndpoints(line.anchor, line.connector!);
    await session.commit(prepare("move-only-target", { name: "transferDrawings",
      target: destination, params: { mode: "move", ids: [target.id] } }).id);
    const [moved, free] = session.shapes();
    expect(moved?.anchor.sheetId).toBe("report");
    expect(free?.anchor.sheetId).toBe("orders");
    expect(free?.connector?.startConnection).toBeUndefined();
    expect(workbookConnectorEndpoints(free!.anchor, free!.connector!)).toEqual(ends);
    await session.undo("restore-link");
    expect(session.shapes()).toEqual([target, line]);
  } finally { await session.close(); }
});
