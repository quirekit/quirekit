import type { StorageConnectionRecord, StorageEntry, StorageFieldLink, StorageText, StorageWriteCondition } from "../../index.js";
import type { StorageWorkspace } from "../connections/types.js";

/** Where a task starts, usually the place of the current document. */
export interface StoragePickerStart {
  /** Connection identity. */
  readonly connection: string;
  /** Folder to show. */
  readonly path?: string;
}

/** What the user should know before connecting a storage, such as how the host handles its files. */
export interface StorageConnectNotice {
  /** Statement shown below the connection settings. */
  readonly text: StorageText;
  /** Page with the details, such as a privacy policy. */
  readonly link?: StorageFieldLink;
}

/** Optional host branding for a provider. It is never saved in connection records. */
export interface StorageLocationDetail {
  /** Host-provided image URL, displayed beside the localized provider name. */
  readonly logo: string;
  /** Display section when the provider is among the preferred locations. */
  readonly group?: "cloud" | "device";
}

/** Inputs of `StoragePicker`. The host mounts it while the task runs and unmounts it on `close`. */
export interface StoragePickerProps {
  /** Connections shared with the rest of the product. */
  readonly workspace: StorageWorkspace;
  /** Whether the user chooses a file to open or a place to save. */
  readonly mode: "open" | "save";
  /** Offer these configured provider IDs as visible choices, with the rest under More options. Omit for the compact form. */
  readonly preferredLocations?: readonly string[] | undefined;
  /** Optional marks and groups by plugin ID. These never enable an unconfigured provider. */
  readonly locationDetails?: Readonly<Record<string, StorageLocationDetail>> | undefined;
  /** Field-free providers that open in one step. Each ID maps to a persistent notice shown beside its files. */
  readonly quickLocations?: Readonly<Record<string, StorageText>> | undefined;
  /** Accepted extensions with leading dots. The first one is added to names without an accepted extension. */
  readonly accept?: readonly string[];
  /** Suggested name while saving. */
  readonly fileName?: string;
  /** Place to start from; defaults to the user's default folder. Without either, the user chooses a connection first. */
  readonly start?: StoragePickerStart | undefined;
  /** Interface locale. */
  readonly locale?: string;
  /** Tells the user where the host keeps secrets. */
  readonly secretsNotice?: StorageText | undefined;
  /** Notices shown while connecting, by plugin identifier. */
  readonly connectNotices?: Readonly<Record<string, StorageConnectNotice>> | undefined;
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
