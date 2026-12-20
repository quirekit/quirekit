import type { StorageConnectionRecord, StorageEntry, StorageText, StorageWriteCondition } from "@quirekit/storage";
import type { StorageWorkspace } from "../workspace/index.js";

/** Where a task starts, usually the place of the current document. */
export interface StoragePickerStart {
  /** Connection identity. */
  readonly connection: string;
  /** Folder to show. */
  readonly path?: string;
}

/** Inputs of `StoragePicker`. The host mounts it while the task runs and unmounts it on `close`. */
export interface StoragePickerProps {
  /** Connections shared with the rest of the product. */
  readonly workspace: StorageWorkspace;
  /** Whether the user chooses a file to open or a place to save. */
  readonly mode: "open" | "save";
  /** Accepted extensions with leading dots. The first one is added to names without an accepted extension. */
  readonly accept?: readonly string[];
  /** Suggested name while saving. */
  readonly fileName?: string;
  /** Place to start from; defaults to the first connection. */
  readonly start?: StoragePickerStart | undefined;
  /** Interface locale. */
  readonly locale?: string;
  /** Tells the user where the host keeps secrets. */
  readonly secretsNotice?: StorageText | undefined;
  /** Host-owned hint shown while saving, such as a format change. */
  readonly saveNotice?: string;
  /** Whether the host is opening or saving the selection. */
  readonly busy?: boolean;
  /** Why the host could not open or save the selection. */
  readonly errorText?: string;
}

/** Place confirmed by the user. */
export interface StorageSelection {
  /** Connection to pass to `StorageWorkspace.open`. */
  readonly record: StorageConnectionRecord;
  /** File path. */
  readonly path: string;
  /** File as listed. Absent when saving creates a new file. */
  readonly entry?: StorageEntry;
  /** Condition matching what the user confirmed. Pass it to the write; opening ignores it. */
  readonly condition: StorageWriteCondition;
}
