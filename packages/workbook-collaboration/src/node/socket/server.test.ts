import { createServer } from "node:http";
import type { Duplex } from "node:stream";
import { WorkbookValidationError, formatWorkbookRange, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { connectWorkbookRoom, createWorkbookSocketTransport, openWorkbookRoom, type WorkbookRoom, type WorkbookRoomParticipant } from "../../index";
import { openSqliteWorkbookRoomStore } from "../sqlite";
import { WorkbookSocketServer } from "./server";

const data: WorkbookSnapshot = { version: 1, id: "work", revision: 0, name: "共编订单", sheets: [
  { id: "source", name: "订单", cells: [{ row: 0, column: 0, input: { kind: "value", value: "编号" } }],
    validations: [{ range: parseWorkbookRange("source", "B2"),
      definition: { type: "whole", operator: "between", first: 1, second: 10, alert: { level: "warning", title: "数量" } } }] }
] };

it("only queries uncertain writes on rooms advertising receipts and never overrides a rejection", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  const calls: string[] = [];
  for (const id of ["modern", "legacy"]) store.create(id, data);
  const gateway = new WorkbookSocketServer({
    acceptOrigin: origin => origin === undefined,
    authenticate: () => ({ actorId: "Alice", tenantId: "orders-test" }),
    async openRoom(id): Promise<WorkbookRoom> {
      const room = await openWorkbookRoom({ id, store, term: store.acquire(id),
        member: actor => ({ id: actor, name: actor, readable: true, writable: true }) });
      const { lookupReceipt, ...base } = room;
      return {
        ...base,
        async submit(actor, operation) {
          calls.push(id + "/submit");
          await room.submit(actor, operation);
          throw new Error("Lost acknowledgement");
        },
        ...(id === "modern" && { lookupReceipt: (actor, operation) => {
          calls.push(id + "/lookup");
          return lookupReceipt!(actor, operation);
        } })
      };
    }
  });
  const server = createServer();
  server.on("upgrade", (request, socket, head) => {
    if (!gateway.handleUpgrade(request, socket, head)) socket.destroy();
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No loopback workbook socket");
  const url = "ws://127.0.0.1:" + address.port + "/workbook-collaboration";
  const modern = createWorkbookSocketTransport({ url, room: "modern", credential: "Alice" });
  const legacy = createWorkbookSocketTransport({ url, room: "legacy", credential: "Alice" });
  const operation = { kind: "edit", basis: { sequence: 0, revision: 0 }, operationId: "order",
    commands: [{ name: "setCells", target: parseWorkbookRange("source", "B2"), params: { value: 1.5 } }] } as const;
  try {
    await expect(modern.submit(operation)).rejects.toBeInstanceOf(WorkbookValidationError);
    expect(calls).toEqual(["modern/submit"]);
    const accepted = { ...operation, acceptValidationWarnings: true };
    const result = modern.submit(accepted);
    accepted.acceptValidationWarnings = false;
    await expect(result).resolves.toMatchObject({ sequence: 1, receipt: { revision: 1 } });
    await expect(legacy.submit({ ...operation, acceptValidationWarnings: true })).rejects.toThrow("unavailable");
    expect(calls).toEqual(["modern/submit", "modern/submit", "modern/lookup", "legacy/submit"]);
    for (const id of ["modern", "legacy"]) expect(store.entries(id, 0, 5)).toHaveLength(1);
  } finally {
    modern.close(); legacy.close();
    await gateway.close();
    await new Promise<void>(resolve => server.close(() => resolve()));
    store.close();
  }
});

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

it("reconnects by itself and restores both selections, including one made while offline", async () => {
  const store = openSqliteWorkbookRoomStore(":memory:");
  store.create("orders", data);
  const gateway = new WorkbookSocketServer({
    acceptOrigin: origin => origin === undefined,
    authenticate: (_room, credential) => ({ actorId: credential, tenantId: "orders-test" }),
    openRoom: id => openWorkbookRoom({ id, store, term: store.acquire(id),
      member: actor => ({ id: actor, name: actor, readable: true, writable: true }) })
  });
  const connections: Duplex[] = [];
  let reachable = true;
  const server = createServer();
  server.on("upgrade", (request, socket, head) => {
    connections.push(socket);
    if (!reachable) socket.end("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n");
    else if (!gateway.handleUpgrade(request, socket, head)) socket.destroy();
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No loopback workbook socket");
  const url = "ws://127.0.0.1:" + address.port + "/workbook-collaboration";
  /** @param credential - Participant to connect. @returns Its independent replica. */
  const join = (credential: string) => connectWorkbookRoom(createWorkbookSocketTransport({ url, room: "orders", credential }));
  const alice = await join("Alice"), aliceSocket = connections.at(-1)!;
  const bob = await join("Bob");
  const seen = { alice: "", bob: "" };
  /** @param name - Observer. @returns Listener recording the other participant's range. */
  const record = (name: keyof typeof seen) => (peers: readonly WorkbookRoomParticipant[]) => {
    seen[name] = peers.map(peer => peer.selection ? formatWorkbookRange(peer.selection.range) : "none").join();
  };
  alice.subscribeSelections(record("alice"));
  bob.subscribeSelections(record("bob"));
  try {
    alice.select(parseWorkbookRange("source", "A1"));
    bob.select(parseWorkbookRange("source", "C3"));
    await expect.poll(() => seen, { timeout: 5000 }).toEqual({ alice: "C3", bob: "A1" });
    reachable = false;
    aliceSocket.destroy();
    await expect.poll(() => alice.state().status, { timeout: 8000 }).toBe("disconnected");
    await expect.poll(() => seen, { timeout: 5000 }).toEqual({ alice: "", bob: "" });
    alice.select(parseWorkbookRange("source", "D4"));
    const edit = bob.workbook.prepare({ operationId: "offline-edit", baseRevision: bob.workbook.revision,
      commands: [{ name: "setCells", target: parseWorkbookRange("source", "A2"), params: { value: 7 } }] });
    await bob.workbook.commit(edit.id);
    reachable = true;
    await expect.poll(() => alice.state().status, { timeout: 8000 }).toBe("ready");
    expect(alice.workbook.revision).toBe(1);
    await expect.poll(() => seen, { timeout: 3000 }).toEqual({ alice: "C3", bob: "D4" });
  } finally {
    await Promise.all([alice.workbook.close(), bob.workbook.close()]);
    await gateway.close();
    await new Promise<void>(resolve => server.close(() => resolve()));
    store.close();
  }
}, 20_000);
