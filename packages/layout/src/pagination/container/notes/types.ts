import type { QuirePageNote } from "../types";

/** Part of a note body still to be placed, carried between fragments. */
export interface QuirePendingNote {
  /** Note identity. */
  readonly id: string;
  /** Height of the note body already placed on earlier fragments. */
  readonly consumed: number;
}

/** Note area state while a fragment accepts items. */
export interface QuireNoteArea {
  /** Current note area height, separator included. */
  readonly height: number;
  /** Whether some note on this fragment continues on the next one. */
  readonly overflowing: boolean;
}

/** Final note placement for one accepted fragment. */
export interface QuireNotePlacement {
  /** Note slices placed on the fragment in order. */
  readonly notes: readonly QuirePageNote[];
  /** Note area height, separator included. */
  readonly height: number;
  /** Notes continuing on the next fragment. */
  readonly pending: readonly QuirePendingNote[];
}
