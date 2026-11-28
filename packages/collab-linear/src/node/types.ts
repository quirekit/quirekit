import type { LinearRoom } from "../server/room";
import type { LinearActor, LinearRoomOptions } from "../server/types";

/** Configuration of the Node WebSocket service of route C rooms. */
export interface LinearSocketOptions {
  /** URL path the service answers, such as `/collab`; rooms live at `<path>/<document id>`. */
  readonly path: string;
  /** @param documentId - Document of a room being opened. @returns Its schema, storage, compatibility and rules. */
  readonly room: (documentId: string) => LinearRoomOptions | Promise<LinearRoomOptions>;
  /** @param token - Token from a hello. @param documentId - Document it asks for. @returns The actor, or null to refuse. */
  readonly authenticate: (token: string, documentId: string) => LinearActor | null | Promise<LinearActor | null>;
  /** Idle time without connections before a room is unloaded (R16); default 10 minutes. */
  readonly idleMs?: number | undefined;
  /** Open rooms; default 100. */
  readonly maxRooms?: number | undefined;
  /** Send buffer above which a slow client is disconnected (R9); default 16 MB. */
  readonly maxBufferedBytes?: number | undefined;
  /** @param documentId - Document of a room just opened. @param room - The room, for versions and other room-level services. */
  readonly opened?: ((documentId: string, room: LinearRoom) => void) | undefined;
  /** @param error - Why a room could not be opened for a connection. @param documentId - Its document. */
  readonly onError?: ((error: unknown, documentId: string) => void) | undefined;
}
