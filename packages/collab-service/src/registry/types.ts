/** What the registry needs from a room, whatever its synchronization unit. */
export interface RegistryRoom {
  /** Namespace the room was opened for. */
  readonly clock: { readonly documentId: string };
  /** Admission facts used for safe eviction. */
  readonly state: { readonly stopped: boolean; readonly pending: number };
  /** @returns Completion of admitted writes. */
  drain(): Promise<void>;
  /** Stops new admission. */
  destroy(): void;
}

/** What the registry needs from a room's presence service. */
export interface RegistryPresence {
  /** Expires leases. */
  sweep(): void;
  /** Releases observers. */
  destroy(): void;
}

/** One opened room with its paired presence service. */
export interface RegistryHosted {
  /** Canonical room. */
  readonly room: RegistryRoom;
  /** Paired ephemeral service. */
  readonly presence: RegistryPresence;
}

/** Bounded room ownership; opening a document never implies authorization. */
export interface RoomRegistryOptions<H extends RegistryHosted> {
  /** @param documentId - Authorized host namespace. @returns Fresh single-owner room and its presence. */
  readonly openRoom: (documentId: string) => Promise<H>;
  /** Maximum open or opening documents; default 100. */
  readonly maxRooms?: number;
  /** Safe idle eviction delay; default 60000 milliseconds. */
  readonly idleMs?: number;
  /** Injectable clock used by deterministic lifecycle tests. */
  readonly now?: () => number;
}

/** Private cache entry counting in-progress opens as well as live room pins. */
export interface RegistryEntry<H> {
  /** Serialized open result, shared by concurrent same-document callers. */
  readonly ready: Promise<H>;
  /** Completed owned room, absent while opening. */
  value?: H;
  /** Live borrowers including opening callers. */
  pins: number;
  /** Latest release/success timestamp. */
  touched: number;
}
