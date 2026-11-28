import type { ActivityActor, ActivityStore, VersionStore } from "@quirekit/edit-history";
import type { Clock } from "../protocol/types";

/** Version history of a room (11.4). */
export interface RoomVersionsOptions {
  /** The host's version store from `@quirekit/edit-history`. */
  readonly store: VersionStore;
  /** Document id of the versions. */
  readonly documentId: string;
  /** Activity store that receives `version.restore`, when the room keeps records. */
  readonly activities?: ActivityStore | undefined;
  /** Time between automatic versions while the document is edited; default 30 minutes. */
  readonly autoMs?: number | undefined;
  /** Timers; default the global ones. */
  readonly clock?: Clock | undefined;
}

/** A version to save. */
export interface SaveVersion {
  /** Name of a named version, which is kept permanently. */
  readonly name?: string | undefined;
  /** Who saved it. */
  readonly actor?: ActivityActor | undefined;
}
