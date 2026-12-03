/** A restorable authored state in a shared workbook. */
export interface WorkbookRoomVersion {
  /** Durable sequence, with zero identifying the original file. */
  readonly sequence: number;
  /** Content revision at this sequence. */
  readonly revision: number;
  /** Authenticated author, when recorded. */
  readonly author?: string | undefined;
  /** Server commit time, when recorded. */
  readonly acceptedAt?: number | undefined;
  /** Owner-assigned label of this version. */
  readonly name?: string | undefined;
  /** Original content revision for a restore, undo, or redo of a checkpoint. */
  readonly restoredFromRevision?: number | undefined;
}

/** Newest-first versions from a bounded part of the room catalog. */
export interface WorkbookRoomVersionPage {
  /** Versions after applying the naming filter. */
  readonly entries: readonly WorkbookRoomVersion[];
  /** Exclusive sequence of the next page, if more versions exist. */
  readonly next?: number | undefined;
}
