import type { IncomingMessage } from "node:http";
import type { AdmissionController, PresenceLeases, RoomRegistry } from "@quirekit/collab-service";
import type { GatewayOptions, PeerContext, SocketConnection } from "@quirekit/collab-service/node";
import type { WorkbookRoom, WorkbookRoomParticipant } from "../../room/types";
import type { WorkbookSocketMessage } from "../../wire/types";

/** Trusted transport identity obtained from host credentials. */
export interface WorkbookSocketIdentity {
  /** Current authorized account or room-specific seat. */
  readonly actorId: string;
  /** Host tenant scope for the gateway quotas. */
  readonly tenantId: string;
}

/** Host integration for the native, workbook-specific WebSocket room service. */
export interface WorkbookSocketServerOptions extends GatewayOptions {
  /** Maximum cached workbook rooms. */
  readonly maxRooms?: number | undefined;
  /** Delay before evicting a room with no connections or writes. */
  readonly idleMs?: number | undefined;
  /** @param room - Authorized room namespace. @returns A reconstructed authority and trusted grant resolver. */
  readonly openRoom: (room: string) => Promise<WorkbookRoom>;
  /** @param room - Requested namespace. @param credential - Secret received in the handshake.
   * @param request - Connection request of the trusted gateway. @param signal - Ends when the connection is lost.
   * @returns Authenticated account in this room, or null on denial. */
  readonly authenticate: (room: string, credential: string, request: IncomingMessage, signal: AbortSignal) =>
    WorkbookSocketIdentity | null | Promise<WorkbookSocketIdentity | null>;
}

/** Room and ephemeral participant records owned by a server. */
export interface WorkbookSocketHosted {
  /** Canonical document authority. */
  readonly room: WorkbookRoom;
  /** Connection-scoped membership, separate from workbook history. */
  readonly presence: PresenceLeases<WorkbookSocketPeer>;
}

/** Internal per-connection facts for choosing the most recently active seat of the same account. */
export interface WorkbookSocketPeer extends WorkbookRoomParticipant {
  /** Server time of the latest selected range or explicit clear. */
  readonly selectionAt: number;
}

/** Host resources for one already accepted gateway connection. */
export interface WorkbookSocketConnectionOptions {
  /** Socket approved by the gateway. */
  readonly socket: ConstructorParameters<typeof SocketConnection<WorkbookSocketMessage>>[0];
  /** Incoming HTTP upgrade facts. */
  readonly request: IncomingMessage;
  /** Lifetime gateway counters and join limits. */
  readonly context: PeerContext;
  /** Optional shared actor quotas. */
  readonly quotas?: AdmissionController | undefined;
  /** Acquires room leases after authentication. */
  readonly registry: RoomRegistry<WorkbookSocketHosted>;
  /** Bound admission and credential resolution. */
  readonly options: WorkbookSocketServerOptions;
}
