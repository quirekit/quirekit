import type { ShallowRef } from "vue";
import type { StorageConnectionRecord } from "@quirekit/storage";
import type { StoragePlace, StorageWorkspace as Workspace } from "@quirekit/storage/workspace";

export type { CreateStorageWorkspaceOptions, StorageConnectionDraft, StorageDefaultPlaceStore, StoragePlace, StorageRecordStore } from "@quirekit/storage/workspace";

/** The shared workspace with Vue-observable saved places. */
export interface StorageWorkspace extends Omit<Workspace, "records" | "defaultPlace"> {
  /** Saved connections in display order. */
  readonly records: Readonly<ShallowRef<readonly StorageConnectionRecord[]>>;
  /** Location for new files when set. */
  readonly defaultPlace: Readonly<ShallowRef<StoragePlace | undefined>>;
}
