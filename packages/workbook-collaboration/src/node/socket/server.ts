import { PresenceLeases, RoomRegistry } from "@quirekit/collab-service";
import { SocketGateway } from "@quirekit/collab-service/node";
import { workbookRoomRequestByteLimit } from "../../room/request";
import { workbookSocketProtocol } from "../../wire/protocol";
import { WorkbookSocketConnection } from "./connection";
import type { WorkbookSocketHosted, WorkbookSocketServerOptions } from "./types";

/** Native workbook gateway using the shared origin, budget, room and transport lifecycle. */
export class WorkbookSocketServer extends SocketGateway<WorkbookSocketConnection, WorkbookSocketHosted & { release(): void }> {
  /** @param options - Explicit socket origins, room authority and host authentication. */
  constructor(options: WorkbookSocketServerOptions) {
    const registry = new RoomRegistry<WorkbookSocketHosted>({
      ...(options.idleMs !== undefined && { idleMs: options.idleMs }),
      ...(options.maxRooms !== undefined && { maxRooms: options.maxRooms }),
      async openRoom(id) { return { room: await options.openRoom(id), presence: new PresenceLeases({ leaseMs: 6000 }) }; }
    });
    super({ path: "/workbook-collaboration", maxPayloadBytes: workbookRoomRequestByteLimit + 1024, ...options }, workbookSocketProtocol, registry,
      (socket, request, context, quotas) => new WorkbookSocketConnection({ socket, request, context, quotas, registry, options }));
  }
}
