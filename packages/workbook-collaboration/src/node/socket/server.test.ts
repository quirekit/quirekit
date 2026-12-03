import { createServer } from "node:http";
import { WorkbookValidationError, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { connectWorkbookRoom, createWorkbookSocketTransport, openWorkbookRoom } from "../../index";
import { openSqliteWorkbookRoomStore } from "../sqlite";
import { WorkbookSocketServer } from "./server";

const data: WorkbookSnapshot = { version: 1, id: "work", revision: 0, name: "共编订单", sheets: [
  { id: "source", name: "订单", cells: [{ row: 0, column: 0, input: { kind: "value", value: "编号" } }],
    validations: [{ range: parseWorkbookRange("source", "B2"),
      definition: { type: "whole", operator: "between", first: 1, second: 10, alert: { level: "warning", title: "数量" } } }] }
] };

it("admits distinct authorized room sockets and propagates saved edits and membership to another client", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("orders", data);
  let readerAllowed = true;
  /** @returns A new connection pool using the same durable room. */
  function startGateway() {
    return new WorkbookSocketServer({
      acceptOrigin: origin => origin === undefined,
      authenticate: (room, token) => room === "orders" && ["Alice", "Bob", "Reader"].includes(token)
        ? { actorId: token, tenantId: "orders-test" } : null,
      openRoom: id => openWorkbookRoom({ id, store, term: store.acquire(id),
        member: id => ({ id, name: id, readable: id !== "Reader" || readerAllowed, writable: id !== "Reader" }) })
    });
  }
  let gateway = startGateway();
  const server = createServer();
  server.on("upgrade", (request, socket, head) => {
    if (!gateway.handleUpgrade(request, socket, head)) socket.destroy();
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No loopback workbook socket");
  const url = "ws://127.0.0.1:" + address.port + "/workbook-collaboration";
  const readingTransport = createWorkbookSocketTransport({ url, room: "orders", credential: "Reader" });
  const writingTransport = createWorkbookSocketTransport({ url, room: "orders", credential: "Alice" });
  const secondTransport = createWorkbookSocketTransport({ url, room: "orders", credential: "Bob" });
  const deniedTransport = createWorkbookSocketTransport({ url, room: "orders", credential: "unrecognized" });
  try {
    await expect(deniedTransport.sync(null)).rejects.toMatchObject({ code: "permission-denied" });
    const owner = await connectWorkbookRoom(writingTransport);
    const other = await connectWorkbookRoom(secondTransport);
    const viewer = await connectWorkbookRoom(readingTransport);
    try {
      await expect.poll(() => owner.state().participants.map(peer => peer.name).sort()).toEqual(["Bob", "Reader"]);
      expect(viewer.state().writable).toBe(false);
      expect(viewer.state().participants).toEqual(expect.arrayContaining([expect.objectContaining({ name: "Alice", writable: true })]));
      const target = parseWorkbookRange("source", "A2");
      const commands = [{ name: "setCells", target, params: { cells: [[{ kind: "value", value: "0007" }]] } }];
      await expect(readingTransport.submit({ kind: "edit", basis: viewer.state().cursor, operationId: "denied", commands }))
        .rejects.toMatchObject({ code: "permission-denied" });
      const candidate = owner.workbook.prepare({ operationId: "write", baseRevision: 0, commands });
      await expect(owner.workbook.commit(candidate.id)).resolves.toMatchObject({ operationId: "write", revision: 1 });
      await expect.poll(() => viewer.workbook.revision).toBe(1);
      expect(viewer.workbook.readCell({ sheetId: "source", row: 1, column: 0 }).input).toEqual({ kind: "value", value: "0007" });
      await other.refresh();
      const quantity = { sheetId: "source", row: 1, column: 1 };
      const warning = other.workbook.prepare({ operationId: "quantity", baseRevision: 1, commands: [
        { name: "setCells", target: parseWorkbookRange("source", "B2"), params: { cells: [[{ kind: "value", value: 1.5 }]] } }
      ] });
      await expect(other.workbook.commit(warning.id)).rejects.toBeInstanceOf(WorkbookValidationError);
      expect(owner.workbook.revision).toBe(1);
      await other.workbook.commit(warning.id, { acceptValidationWarnings: true });
      await owner.refresh();
      expect(owner.workbook.readCell(quantity).input).toEqual({ kind: "value", value: 1.5 });
      const undo = await owner.workbook.undo("undo");
      await expect(owner.workbook.undo("undo")).resolves.toEqual(undo);
      await expect.poll(() => viewer.workbook.revision).toBe(3);
      expect(viewer.workbook.readCell({ sheetId: "source", row: 1, column: 0 }).input).toBeNull();
      expect(viewer.workbook.readCell(quantity).input).toEqual({ kind: "value", value: 1.5 });
      const old = gateway;
      gateway = startGateway();
      await old.close();
      await expect.poll(() => gateway.metrics.activeConnections).toBe(3);
      await Promise.all([owner.refresh(), other.refresh(), viewer.refresh()]);
      expect(viewer.state().cursor).toEqual({ sequence: 3, revision: 3 });
      expect(owner.workbook.snapshot()).toEqual(other.workbook.snapshot());
      expect(other.workbook.history().undo).toBe(true);
      readerAllowed = false;
      await expect.poll(() => viewer.state().status, { timeout: 5_000 }).toBe("closed");
      expect(viewer.workbook.isOpen()).toBe(false);
      expect(() => viewer.workbook.snapshot()).toThrow(/closed/iu);
      await expect.poll(() => owner.state().participants.map(peer => peer.name)).toEqual(["Bob"]);
      expect(store.entries("orders", 0, 10)).toHaveLength(3);
    } finally { await Promise.all([owner.workbook.close(), other.workbook.close(), viewer.workbook.close()]); }
  } finally {
    deniedTransport.close(); writingTransport.close(); secondTransport.close(); readingTransport.close();
    await gateway.close();
    await new Promise<void>(resolve => server.close(() => resolve()));
    store.close();
  }
}, 12_000);
