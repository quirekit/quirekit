import type { StoragePlace, StorageWorkspace } from "../connections/types.js";

/** Inputs of `StorageSave`. The host mounts it while a new file is being saved and unmounts it on `close`. */
export interface StorageSaveProps {
  /** Connections shared with the rest of the product. */
  readonly workspace: StorageWorkspace;
  /** Folder the file goes to, usually `workspace.defaultPlace`. */
  readonly place: StoragePlace;
  /** Suggested name. */
  readonly fileName?: string;
  /** Accepted extensions with leading dots. The first one is added to names without an accepted extension. */
  readonly accept?: readonly string[];
  /** Interface locale. */
  readonly locale?: string;
  /** Host-owned hint, such as a format change. */
  readonly saveNotice?: string;
  /** Whether the host is saving the selection. */
  readonly busy?: boolean;
  /** Why the host could not save the selection. */
  readonly errorText?: string;
}
