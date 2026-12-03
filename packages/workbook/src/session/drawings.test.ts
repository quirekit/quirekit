import { expect, test } from "vitest";
import { openWorkbookJournal, parseWorkbookRange, workbookConnectorEndpoints, type WorkbookCommandCall,
  type WorkbookJournalEntry, type WorkbookSnapshot } from "../index";

const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "drawings", name: "Drawings",
  sheets: [{ id: "orders", name: "Orders", cells: [{ row: 1, column: 1, input: { kind: "value", value: "Order" } }] }] };

test("keeps shape edits reversible across output geometry, worksheet copies and permission changes", async () => {
  const journal: WorkbookJournalEntry[] = [];
  let protectedColumn: number | undefined;
  const first = await openWorkbookJournal(seed, { persist: entry => { journal.push(entry); },
    authorizeWrite: ranges => protectedColumn === undefined
      || ranges.every(range => protectedColumn! < range.startColumn || protectedColumn! > range.endColumn) });
  const replica = await openWorkbookJournal(seed, { isEditable: () => false });
  const { session } = first;
  const start = parseWorkbookRange("orders", "B2:C4");
  const end = parseWorkbookRange("orders", "E5:G10");
  /** @param operationId - Stable test action. @param commands - Native workbook edits. @returns Isolated candidate. */
  function prepare(operationId: string, ...commands: WorkbookCommandCall[]) {
    return session.prepare({ operationId, baseRevision: session.revision, commands });
  }
  try {
    await session.commit(prepare("place", { name: "createFloatingShape", target: start, params: { preset: "textBox", text: "Matched" } }).id);
    const [original] = session.shapes();
    expect(original?.anchor.from).toEqual({ row: 1, column: 1, x: 0, y: 0 });
    expect(session.readCell({ sheetId: "orders", row: 1, column: 1 }).input).toEqual({ kind: "value", value: "Order" });
    for (const column of [1, 4]) {
      const moving = prepare("move-" + column, { name: "updateFloatingShape", target: end, params: { id: original!.id,
        position: { from: { cell: "E5" }, to: { cell: "H11" } } } });
      protectedColumn = column;
      await expect(session.commit(moving.id)).rejects.toMatchObject({ code: "permission-denied" });
      expect(session.shapes()).toEqual([original]);
      protectedColumn = undefined;
    }

    const rotate = prepare("restricted-angle", { name: "updateFloatingShape", target: start,
      params: { id: original!.id, rotation: -315 } });
    protectedColumn = 1;
    await expect(session.commit(rotate.id)).rejects.toMatchObject({ code: "permission-denied" });
    protectedColumn = undefined;
    await session.commit(prepare("rotate", { name: "updateFloatingShape", target: start,
      params: { id: original!.id, rotation: -315 } }).id);
    const rotated = { ...original, rotation: 45 };
    expect(session.shapes()).toEqual([rotated]);

    await session.commit(prepare("add-row", { name: "insertRows", target: parseWorkbookRange("orders", "B2"), params: {} }).id);
    expect(session.shapes()[0]?.anchor.from.row).toBe(2);
    await session.commit(prepare("copy-sheet", { name: "duplicateWorksheet", target: start, params: {} }).id);
    const copy = session.shapes().find(drawing => drawing.anchor.sheetId !== "orders");
    expect(session.shapes()).toHaveLength(2);
    expect(copy).toMatchObject({ preset: "textBox", text: "Matched", rotation: 45 });
    expect(copy?.id).not.toBe(original?.id);
    await session.undo("undo-copy");
    await session.undo("undo-row");
    expect(session.shapes()).toEqual([rotated]);
    await session.undo("undo-angle");
    expect(session.shapes()).toEqual([original]);
    await session.redo("redo-angle");
    expect(session.shapes()).toEqual([rotated]);
    await session.commit(prepare("reset-angle", { name: "updateFloatingShape", target: start,
      params: { id: original!.id, rotation: 360 } }).id);
    expect(session.shapes()).toEqual([original]);
    for (const entry of journal) await replica.replay(structuredClone(entry));
    expect(replica.session.snapshot()).toEqual(session.snapshot());
  } finally { await Promise.all([session.close(), replica.session.close()]); }
});

test("keeps the direction and end markers of a flat connector across staged edits and journal replay", async () => {
  const journal: WorkbookJournalEntry[] = [];
  let protectedColumn: number | undefined;
  const { session } = await openWorkbookJournal(seed, { persist: entry => { journal.push(entry); },
    authorizeWrite: ranges => protectedColumn === undefined ||
      ranges.every(range => protectedColumn! < range.startColumn || protectedColumn! > range.endColumn) });
  const replica = await openWorkbookJournal(seed, { isEditable: () => false });
  const target = parseWorkbookRange("orders", "B4:F4");
  /** @param operationId - Stable test action. @param command - One worksheet edit. @returns The staged candidate. */
  function prepare(operationId: string, command: WorkbookCommandCall) {
    return session.prepare({ operationId, baseRevision: session.revision, commands: [command] });
  }
  try {
    await session.commit(prepare("draw-line", { name: "createFloatingShape", target, params: {
      preset: "line", endpoints: { start: { cell: "F4", y: 4 }, end: { cell: "B4", y: 4 } },
      connector: { headEnd: { type: "arrow" }, tailEnd: { type: "diamond", width: "lg" } }
    } }).id);
    const [line] = session.shapes();
    expect(line).toMatchObject({ anchor: { from: { row: 3, column: 1, y: 4 }, to: { row: 3, column: 5, y: 4 } },
      connector: { flipHorizontal: true, headEnd: { type: "arrow", width: "med", length: "med" },
        tailEnd: { type: "diamond", width: "lg", length: "med" } } });
    const command = { name: "updateFloatingShape", target, params: {
      id: line!.id, endpoints: { start: { cell: "F4", y: 4 }, end: { cell: "F9", y: 4 } },
      connector: { headEnd: null }
    } } as const;
    const blocked = prepare("line-permission", command);
    protectedColumn = 1;
    await expect(session.commit(blocked.id)).rejects.toMatchObject({ code: "permission-denied" });
    protectedColumn = undefined;

    await session.commit(prepare("move-line-end", command).id);
    const [vertical] = session.shapes();
    expect(vertical?.connector).toEqual({ tailEnd: { type: "diamond", width: "lg", length: "med" } });
    expect(vertical?.anchor).toMatchObject({ from: { row: 3, column: 5, y: 4 }, to: { row: 8, column: 5, y: 4 } });
    await session.undo("restore-line");
    expect(session.shapes()).toEqual([line]);
    await session.redo("reapply-line");
    for (const entry of journal) await replica.replay(structuredClone(entry));
    expect(replica.session.shapes()).toEqual([vertical]);
    expect(() => prepare("collapsed-line", { name: "createFloatingShape", target, params: {
      preset: "line", endpoints: { start: { cell: "B4" }, end: { cell: "B4" } }
    } })).toThrow(/follow|span/);
  } finally { await Promise.all([session.close(), replica.session.close()]); }
});

test("keeps native shape connections atomic through rotation, deletion, copy and replay", async () => {
  const journal: WorkbookJournalEntry[] = [];
  let protectsLine = false;
  const { session } = await openWorkbookJournal(seed, { persist: entry => { journal.push(entry); },
    authorizeWrite: ranges => !protectsLine || ranges.every(range => range.endColumn < 4 || range.startColumn > 4) });
  const replica = await openWorkbookJournal(seed, { isEditable: () => false });
  const left = parseWorkbookRange("orders", "B3:C4"), right = parseWorkbookRange("orders", "G3:H4");
  /** @param operationId - Unique edit in this test. @param commands - Ordered worksheet changes. @returns An unpublished workbook draft. */
  const stage = (operationId: string, ...commands: WorkbookCommandCall[]) =>
    session.prepare({ operationId, baseRevision: session.revision, commands });
  /** @param id - Known drawing ID. @returns The live shape at the current revision. */
  const shape = (id: string) => session.shapes().find(value => value.id === id)!;
  try {
    await session.commit(stage("add-targets",
      { name: "createFloatingShape", target: left, params: { preset: "rect" } },
      { name: "createFloatingShape", target: right, params: { preset: "textBox", text: "Destination" } }).id);
    const [source, target] = session.shapes();
    const startConnection = { shapeId: source!.id, site: 3 }, endConnection = { shapeId: target!.id, site: 1 };
    await session.commit(stage("attach", { name: "createFloatingShape", target: left,
      params: { preset: "bentConnector3", connector: { startConnection, endConnection } } }).id);
    const line = session.shapes()[2]!;
    expect(line.connector).toEqual({ startConnection, endConnection });
    expect(workbookConnectorEndpoints(line.anchor, line.connector!)).toEqual({
      start: { row: 3, column: 3, x: 0, y: 0 }, end: { row: 3, column: 6, x: 0, y: 0 }
    });

    const rotation = { name: "updateFloatingShape", target: left, params: { id: source!.id, rotation: 90 } } as const;
    const proposed = stage("protected", rotation);
    protectsLine = true;
    await expect(session.commit(proposed.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(shape(line.id)).toEqual(line);
    protectsLine = false;
    await session.commit(stage("rotate-target", rotation).id);
    const rotated = shape(line.id);
    expect(rotated.anchor).not.toEqual(line.anchor);
    expect(workbookConnectorEndpoints(rotated.anchor, rotated.connector!).end).toEqual(workbookConnectorEndpoints(line.anchor, line.connector!).end);
    await session.undo("undo-related");
    expect(shape(line.id)).toEqual(line);
    expect(shape(source!.id)).toEqual(source);
    await session.redo("redo-related");
    expect(shape(line.id)).toEqual(rotated);

    await session.commit(stage("copy-with-connections", { name: "duplicateWorksheet", target: left, params: {} }).id);
    const copies = session.shapes().filter(drawing => drawing.anchor.sheetId !== "orders");
    expect(copies[2]?.connector).toMatchObject({
      startConnection: { shapeId: copies[0]?.id, site: 3 },
      endConnection: { shapeId: copies[1]?.id, site: 1 }
    });
    expect(() => stage("cross-sheet", { name: "updateFloatingShape", target: left,
      params: { id: line.id, connector: { endConnection: { shapeId: copies[1]!.id, site: 1 } } } })).toThrow(/same worksheet/);
    expect(() => stage("nonexistent-site", { name: "updateFloatingShape", target: left,
      params: { id: line.id, connector: { endConnection: { shapeId: target!.id, site: 9 } } } })).toThrow(/connection site/);

    await session.commit(stage("delete-connected-target", { name: "deleteFloatingShape", target: left, params: { id: source!.id } }).id);
    const detached = shape(line.id);
    expect(detached.anchor).toEqual(rotated.anchor);
    expect(detached.connector).toMatchObject({ endConnection });
    expect(detached.connector?.startConnection).toBeUndefined();
    await session.undo("restore-connected-target");
    expect(shape(line.id)).toEqual(rotated);
    for (const entry of journal) await replica.replay(structuredClone(entry));
    expect(replica.session.shapes()).toEqual(session.shapes());
  } finally { await Promise.all([session.close(), replica.session.close()]); }
});
