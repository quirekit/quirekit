import { expect, test } from "vitest";
import { openWorkbookJournal, parseWorkbookRange, workbookConnectorEndpoints, workbookShapeConnectionSites,
  type WorkbookCommandCall, type WorkbookJournalEntry, type WorkbookSnapshot } from "../index";
import { createWorkbookDrawingProjection } from "../presentation/drawing/layout";

const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "drawing-groups", name: "Drawing groups", sheets: [
  { id: "orders", name: "Orders", cells: [] }, { id: "report", name: "Report", cells: [] }
] };
const left = parseWorkbookRange("orders", "B2:D6");
const right = parseWorkbookRange("orders", "G2:H6");
const far = parseWorkbookRange("orders", "K2:L6");
const destination = parseWorkbookRange("report", "D5");

test("rotates and scales the complete group in one journal entry", async () => {
  const area = parseWorkbookRange("orders", "H10:I12"), other = parseWorkbookRange("orders", "L13:M15");
  const entries: WorkbookJournalEntry[] = [];
  const { session } = await openWorkbookJournal(seed, { persist(entry) { entries.push(entry); } });
  /** @param operationId - Journal identity. @param commands - Edits to apply together. */
  async function apply(operationId: string, ...commands: WorkbookCommandCall[]): Promise<void> {
    await session.commit(session.prepare({ operationId, baseRevision: session.revision, commands }).id);
  }
  try {
    await apply("draw", { name: "createFloatingShape", target: area, params: { preset: "rect" } },
      { name: "createFloatingShape", target: other, params: { preset: "ellipse" } });
    const [first, second] = session.shapes();
    await apply("group", { name: "groupDrawings", target: area, params: { ids: [first!.id, second!.id] } });
    const grouped = session.shapes(), id = grouped[0]!.groupPath![0]!.id;
    const geometry = createWorkbookDrawingProjection(undefined, { rows: [], columns: [] });
    const before = grouped.map(shape => geometry.bounds(shape.anchor));
    await apply("turn", { name: "transformDrawingGroup", target: area, params: { id, rotation: 90, scale: 1.25 } });
    const turned = session.shapes();
    const after = turned.map(shape => geometry.bounds(shape.anchor));
    expect(turned.map(shape => shape.rotation)).toEqual([90, 90]);
    expect(turned.map(shape => shape.groupPath)).toEqual(grouped.map(shape => shape.groupPath));
    expect(after[0]!.width).toBeCloseTo(before[0]!.width * 1.25, 3);
    expect(after[1]!.y - after[0]!.y).toBeCloseTo((before[1]!.x - before[0]!.x) * 1.25, 3);
    expect(entries).toHaveLength(3);
    await session.undo("undo-turn");
    expect(session.shapes()).toEqual(grouped);
    await session.redo("redo-turn");
    expect(session.shapes()).toEqual(turned);
    const replica = await openWorkbookJournal(seed, { isEditable: () => false });
    try {
      for (const entry of entries) await replica.replay(entry);
      expect(replica.session.shapes()).toEqual(turned);
    } finally { await replica.session.close(); }
  } finally { await session.close(); }
});

test("moves attached lines with the group and authorizes followers in the same draft", async () => {
  const area = parseWorkbookRange("orders", "H10:I12"), other = parseWorkbookRange("orders", "L13:M15");
  let mayMoveFollower = true;
  const { session } = await openWorkbookJournal(seed, {
    authorizeWrite: ranges => mayMoveFollower || ranges.every(range => range.endColumn < 16)
  });
  /** @param operationId - Revision request identity. @param commands - Candidate edits. @returns The draft with exact permission scopes. */
  const prepare = (operationId: string, ...commands: WorkbookCommandCall[]) =>
    session.prepare({ operationId, baseRevision: session.revision, commands });
  try {
    await session.commit(prepare("shapes", { name: "createFloatingShape", target: area, params: { preset: "rect" } },
      { name: "createFloatingShape", target: other, params: { preset: "rect" } }).id);
    const [first, second] = session.shapes();
    const startConnection = { shapeId: first!.id, site: 3 }, endConnection = { shapeId: second!.id, site: 1 };
    await session.commit(prepare("connections",
      { name: "createFloatingShape", target: area, params: { preset: "line", endpoints: { start: { cell: "J11" }, end: { cell: "L14" } },
        connector: { startConnection, endConnection, tailEnd: { type: "triangle" } } } },
      { name: "createFloatingShape", target: area, params: { preset: "line", endpoints: { start: { cell: "J11" }, end: { cell: "R6" } },
        connector: { startConnection } } }).id);
    const [, , interior, follower] = session.shapes();
    await session.commit(prepare("group", { name: "groupDrawings", target: area, params: { ids: [first!.id, second!.id, interior!.id] } }).id);
    const before = session.shapes();
    const id = before[0]!.groupPath![0]!.id;
    const request = { name: "transformDrawingGroup", target: area, params: { id, rotation: 90, scale: 1.15 } };
    const proposed = prepare("protected", request);
    mayMoveFollower = false;
    await expect(session.commit(proposed.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(session.shapes()).toEqual(before);
    mayMoveFollower = true;
    await session.commit(prepare("turn", request).id);
    const [start, end, line, outside] = session.shapes();
    const axes = createWorkbookDrawingProjection(undefined, { rows: [], columns: [] });
    const ends = workbookConnectorEndpoints(line!.anchor, line!.connector!);
    expect(line?.connector).toMatchObject({ startConnection, endConnection, tailEnd: { type: "triangle" } });
    expect(ends.start).toEqual(axes.marker(workbookShapeConnectionSites(start!, { rect: axes.bounds(start!.anchor), rotation: 90 })[3]!));
    expect(ends.end).toEqual(axes.marker(workbookShapeConnectionSites(end!, { rect: axes.bounds(end!.anchor), rotation: 90 })[1]!));
    expect(workbookConnectorEndpoints(outside!.anchor, outside!.connector!)).toEqual({
      start: ends.start, end: workbookConnectorEndpoints(follower!.anchor, follower!.connector!).end
    });
    await session.undo("undo-connections");
    expect(session.shapes()).toEqual(before);
  } finally { await session.close(); }
});

test("groups full objects in native stacking order and unwraps one level at a time", async () => {
  let ownsFar = true;
  const journal: WorkbookJournalEntry[] = [];
  const { session } = await openWorkbookJournal(seed, { authorizeWrite: ranges => ownsFar || ranges.every(range => range.startColumn < 10),
    persist(entry) { journal.push(entry); } });
  /** @param operationId - Transaction identity. @param commands - Drawing updates. @returns The draft for one revision. */
  const prepare = (operationId: string, ...commands: WorkbookCommandCall[]) =>
    session.prepare({ operationId, baseRevision: session.revision, commands });
  const replica = await openWorkbookJournal(seed, { isEditable: () => false });
  try {
    await session.commit(prepare("drawings",
      { name: "createFloatingShape", target: left, params: { preset: "rect" } },
      { name: "createFloatingShape", target: right, params: { preset: "textBox", text: "Separate layer" } },
      { name: "createFloatingShape", target: far, params: { preset: "ellipse", rotation: 30 } }
    ).id);
    const originals = session.shapes();
    const [a, b, c] = originals;
    const group = { name: "groupDrawings", target: left, params: { ids: [c!.id, a!.id], name: "Inner" } } as const;
    const blocked = prepare("protected", group);
    ownsFar = false;
    await expect(session.commit(blocked.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(session.shapes()).toEqual(originals);
    ownsFar = true;

    await session.commit(prepare("group", group).id);
    expect(session.shapes().map(({ id }) => id)).toEqual([b!.id, a!.id, c!.id]);
    const groupId = session.shapes()[1]!.groupPath![0]!.id;
    expect(session.shapes()[2]!.groupPath).toEqual([{ id: groupId, name: "Inner" }]);
    await session.commit(prepare("down", { name: "reorderDrawings", target: left, params: { direction: "backward", ids: [a!.id] } }).id);
    expect(session.shapes().map(({ id }) => id)).toEqual([a!.id, c!.id, b!.id]);
    await session.commit(prepare("nest", { name: "groupDrawings", target: left, params: { ids: [groupId, b!.id], name: "Outer" } }).id);
    const nested = session.shapes();
    const outer = nested[0]!.groupPath![0]!;
    expect(nested[0]!.groupPath).toEqual([outer, { id: groupId, name: "Inner" }]);
    expect(nested[2]!.groupPath).toEqual([outer]);
    expect(nested.map(({ anchor }) => anchor)).toEqual([a!.anchor, c!.anchor, b!.anchor]);

    const { session: reopened } = await openWorkbookJournal(session.snapshot());
    try { expect(reopened.shapes()).toEqual(nested); } finally { await reopened.close(); }
    await session.commit(prepare("unwrap", { name: "ungroupDrawings", target: left, params: { ids: [outer.id] } }).id);
    expect(session.shapes().map(({ groupPath }) => groupPath)).toEqual([[{ id: groupId, name: "Inner" }], [{ id: groupId, name: "Inner" }], undefined]);
    await session.undo("restore-parent");
    expect(session.shapes()).toEqual(nested);
    for (const entry of journal) await replica.replay(JSON.parse(JSON.stringify(entry)) as WorkbookJournalEntry);
    expect(replica.session.shapes()).toEqual(nested);
  } finally { await Promise.all([session.close(), replica.session.close()]); }
});

test("keeps groups together on transfer and gives copies independent identities", async () => {
  const { session } = await openWorkbookJournal(seed);
  /** @param operationId - Transaction identity. @param commands - Drawing updates. */
  async function apply(operationId: string, ...commands: WorkbookCommandCall[]): Promise<void> {
    await session.commit(session.prepare({ operationId, baseRevision: session.revision, commands }).id);
  }
  try {
    await apply("drawings",
      { name: "createFloatingShape", target: left, params: { preset: "rect" } },
      { name: "createFloatingShape", target: destination, params: { preset: "triangle" } },
      { name: "createFloatingShape", target: right, params: { preset: "ellipse" } });
    const [a, outside, b] = session.shapes();
    await apply("group", { name: "groupDrawings", target: left, params: { ids: [a!.id, b!.id] } });
    const [original] = session.shapes();
    const groupId = original!.groupPath![0]!.id;

    await apply("copy", { name: "transferDrawings", target: destination, params: { ids: [groupId], mode: "copy" } });
    const copied = session.shapes().filter(shape => shape.anchor.sheetId === "report" && shape.id !== outside!.id);
    expect(copied).toHaveLength(2);
    expect(copied[0]!.groupPath).toEqual(copied[1]!.groupPath);
    expect(copied[0]!.groupPath![0]!.id).not.toBe(groupId);

    await apply("move", { name: "transferDrawings", target: destination, params: { ids: [a!.id], mode: "move" } });
    const moved = session.shapes().filter(shape => shape.groupPath?.[0]?.id === groupId);
    expect(moved.map(shape => shape.id)).toEqual([a!.id, b!.id]);
    expect(moved.every(shape => shape.anchor.sheetId === "report")).toBe(true);
    expect(session.shapes().slice(-2)).toEqual(moved);
    await session.undo("return-to-source");
    expect(session.shapes().find(({ id }) => id === a!.id)).toEqual(original);
    await apply("duplicate-worksheet", { name: "duplicateWorksheet", target: destination, params: { name: "Report copy" } });
    const copySheet = session.worksheets().find(({ name }) => name === "Report copy")!;
    const cloned = session.shapes().filter(value => value.anchor.sheetId === copySheet.id && value.groupPath);
    expect(cloned).toHaveLength(2);
    expect(cloned[0]!.groupPath).toEqual(cloned[1]!.groupPath);
    expect(cloned[0]!.groupPath).not.toEqual(copied[0]!.groupPath);
  } finally { await session.close(); }
});
