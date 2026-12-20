import type { StorageEntry } from "@quirekit/storage";

/** What the user decided about a conflict. Closing the dialog decides nothing. */
export type StorageConflictChoice =
  /** Save under another name or in another place. */
  | "save-copy"
  /** Discard the local changes and open the stored file. */
  | "open-latest"
  /** Replace exactly the version the dialog showed. */
  | "overwrite"
  /** Save a deleted file again at its place. */
  | "recreate";

/** Inputs of `StorageConflict`. */
export interface StorageConflictProps {
  /** Name of the file being saved. */
  readonly fileName: string;
  /** Stored file as reported by the conflict; null when it is gone. */
  readonly current: StorageEntry | null;
  /** Interface locale. */
  readonly locale?: string;
  /** Whether the host is carrying out the choice. */
  readonly busy?: boolean;
  /** Why the choice could not be carried out. */
  readonly errorText?: string;
}
