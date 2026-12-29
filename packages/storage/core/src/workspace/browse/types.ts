import type { StorageFieldValue } from "../state/types.js";
import type { StorageConnection, StorageConnectOptions, StorageEntry, StorageError } from "../../index.js";

/** Contents of the folder being shown. */
export interface StorageListing {
  /** Shown folder. */
  readonly path: StorageFieldValue<string>;
  /** Loaded entries, folders first. */
  readonly entries: StorageFieldValue<readonly StorageEntry[]>;
  /** Position of the next page. */
  readonly cursor: StorageFieldValue<string | undefined>;
  /** Whether the storage left entries out. */
  readonly incomplete: StorageFieldValue<boolean>;
  /** Whether a request is running. */
  readonly loading: StorageFieldValue<boolean>;
  /** Why the folder could not be read. */
  readonly error: StorageFieldValue<StorageError | undefined>;
  /** Connection that produced the entries. */
  readonly connection: StorageFieldValue<StorageConnection | undefined>;
  /**
   * Shows a folder, replacing whatever is being loaded.
   *
   * @param path - Folder path.
   * @param options - Whether permission prompts may open.
   */
  show(path: string, options?: StorageConnectOptions): Promise<void>;
  /** Appends the next page. */
  more(): Promise<void>;
  /** Forgets the entries and stops loading. */
  clear(): void;
}
