import { expect, test } from "vitest";
import { openWorkbookJournal, orderWorkbookDrawings, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSnapshot } from "../index";

const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "drawing-layers", name: "Drawing layers",
  sheets: [{ id: "cover", name: "Cover", cells: [] }, { id: "data", name: "Data", cells: [] }] };

test("reorders through a nonoverlapping layer and restores all placements in one undo", async () => {
  let protectData = false, protectRectangle = false;
  const { session } = await openWorkbookJournal(seed, { authorizeWrite: ranges => ranges.every(range =>
    !(protectData && range.sheetId === "data") && !(protectRectangle && range.sheetId === "cover" && range.startColumn >= 7)) });
  /** @param operationId - Candidate identity. @param commands - Ordered mutations. @returns Prepared drawing edit. */
  const prepare = (operationId: string, ...commands: WorkbookCommandCall[]) => session.prepare({ operationId, baseRevision: session.revision, commands });
  const chartRange = parseWorkbookRange("cover", "B2:E9"), side = parseWorkbookRange("cover", "H2:I4");
  const overlap = parseWorkbookRange("cover", "C4:D5");
  try {
    await session.commit(prepare("drawings",
      { name: "createChart", target: chartRange, params: { type: "column", title: "Amounts",
        position: { from: { cell: "B2" }, to: { cell: "E9" } },
        binding: { series: [{ values: { sheetId: "data", range: "A1:A3" } }] } } },
      { name: "createFloatingShape", target: side, params: { preset: "rect", text: "Side" } },
      { name: "createFloatingShape", target: overlap, params: { preset: "ellipse", text: "Cover" } }
    ).id);
    const [chart] = session.charts(), [sideShape, ellipse] = session.shapes();
    const originals = session.shapes();
    const down = { name: "reorderDrawings", target: overlap, params: { direction: "backward", ids: [ellipse!.id] } } as const;
    protectData = true;
    const blocked = prepare("blocked", down);
    protectRectangle = true;
    await expect(session.commit(blocked.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(session.shapes()).toEqual(originals);
    protectRectangle = false;
    await session.commit(prepare("first-step", down).id);
    expect(session.shapes().map(shape => shape.id)).toEqual([ellipse!.id, sideShape!.id]);
    expect(session.charts()).toEqual([chart]);
    await session.commit(prepare("second-step", down).id);
    expect(session.charts()[0]).toEqual({ ...chart, order: 1 });
    expect(session.shapes()[0]).toEqual({ ...ellipse, order: 0 });
    await session.undo("undo-second-step");
    expect(session.charts()).toEqual([chart]);
    await session.undo("undo-first-step");
    expect(session.shapes()).toEqual(originals);

    const selection = { name: "reorderDrawings", target: overlap,
      params: { direction: "back", ids: [ellipse!.id, sideShape!.id] } } as const;
    await session.commit(prepare("send-selection-back", selection).id);
    expect(session.shapes().map(shape => shape.id)).toEqual([sideShape!.id, ellipse!.id]);
    expect(session.charts()[0]).toEqual({ ...chart, order: 2 });
    const alreadyBack = prepare("already-at-back", selection);
    expect(alreadyBack.shapeChanges ?? []).toEqual([]);
    expect(alreadyBack.chartChanges ?? []).toEqual([]);
  } finally { await session.close(); }
});

test("copies chart layers in paint order after a legacy chart receives an explicit layer", async () => {
  const { session } = await openWorkbookJournal(seed);
  /** @param operationId - Transaction identity. @param commands - Workbook edits. */
  async function apply(operationId: string, ...commands: WorkbookCommandCall[]): Promise<void> {
    await session.commit(session.prepare({ operationId, baseRevision: session.revision, commands }).id);
  }
  const position = { from: { cell: "B2" }, to: { cell: "E9" } };
  const target = parseWorkbookRange("cover", "B2:E9");
  const binding = { series: [{ values: { sheetId: "data", range: "A1:A3" } }] };
  try {
    await apply("create-charts", ...["First", "Second", "Third"].map(title => ({
      name: "createChart", target, params: { type: "column", title, position, binding }
    })));
    const [first, second, third] = session.charts();
    expect(session.charts().map(chart => chart.order)).toEqual([undefined, undefined, undefined]);
    await apply("raise-first", { name: "reorderDrawings", target, params: { direction: "forward", ids: [first!.id] } });
    expect(session.charts().map(chart => chart.order)).toEqual([1, 0, undefined]);

    await apply("copy-in-stack-order", { name: "transferDrawings", target: parseWorkbookRange("data", "D5"),
      params: { mode: "copy", ids: [third!.id, first!.id, second!.id] } });
    const copied = session.charts().filter(chart => chart.anchor.sheetId === "data");
    expect(orderWorkbookDrawings(copied, [], []).map(({ value }) => "title" in value ? value.title : "")).toEqual(["Second", "First", "Third"]);
    expect(copied.map(chart => chart.binding)).toEqual([first!.binding, first!.binding, first!.binding]);
  } finally { await session.close(); }
});
