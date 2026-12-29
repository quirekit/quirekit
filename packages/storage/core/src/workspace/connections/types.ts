import type { StorageFieldValue } from "../state/types.js";
import type { CreateStorageOptions, StorageConnection, StorageConnectionRecord, StorageConnectOptions, StoragePlugin } from "../../index.js";

/** A folder in a saved connection. */
export interface StoragePlace {
  /** Connection identity. */
  readonly connection: string;
  /** Folder path; empty for the root. */
  readonly path: string;
}

/** Where the host keeps saved connections, for example IndexedDB or its server. Records never contain secrets. */
export interface StorageRecordStore {
  /** @returns Saved connections in display order. */
  load(): Promise<readonly StorageConnectionRecord[]>;
  /** @param records - Complete new list. */
  save(records: readonly StorageConnectionRecord[]): Promise<void>;
  /** Default folder for new files. Leave it out to offer no default. */
  readonly defaultPlace?: StorageDefaultPlaceStore;
}

/** Where the host keeps the default folder. */
export interface StorageDefaultPlaceStore {
  /** @returns The default folder, or undefined. */
  load(): Promise<StoragePlace | undefined>;
  /** @param place - New default folder, or undefined to have none. */
  save(place: StoragePlace | undefined): Promise<void>;
}

/** Options of `createStorageWorkspace`. */
export interface CreateStorageWorkspaceOptions extends CreateStorageOptions {
  /** Host-owned list of connections. */
  readonly records: StorageRecordStore;
}

/** Connection settings as entered in the form. */
export interface StorageConnectionDraft {
  /** Existing connection to change; absent for a new one. */
  readonly id?: string;
  /** Plugin identifier. */
  readonly plugin: string;
  /** Name given by the user. */
  readonly label: string;
  /** Settings except secrets. */
  readonly values: Readonly<Record<string, unknown>>;
  /** Newly entered secrets. A missing one keeps its stored value. */
  readonly secrets: Readonly<Record<string, string>>;
}

/** Connections of one product, shared by its dialogs and its save command. */
export interface StorageWorkspace {
  /** Storages offered to the user. */
  readonly plugins: readonly StoragePlugin[];
  /** Saved connections. Empty until {@link StorageWorkspace.load} has finished. */
  readonly records: Readonly<StorageFieldValue<readonly StorageConnectionRecord[]>>;
  /** Folder new files go to. Absent before {@link StorageWorkspace.load} and when the user chose none. */
  readonly defaultPlace: Readonly<StorageFieldValue<StoragePlace | undefined>>;
  /**
   * Changes the default folder. Absent when the host does not store one.
   *
   * @param place - Folder chosen by the user, or undefined to have none.
   */
  readonly setDefaultPlace?: (place: StoragePlace | undefined) => Promise<void>;
  /** Reads the saved connections and the default folder. Repeated calls share one read. */
  load(): Promise<void>;
  /**
   * Opens a saved connection, reusing it while it stays open. Call this for every operation
   * instead of keeping the connection, because editing the settings replaces it.
   *
   * @param id - Connection identity.
   * @param options - Gesture and cancellation.
   * @returns Open connection.
   */
  open(id: string, options?: StorageConnectOptions): Promise<StorageConnection>;
  /**
   * Tests the settings and stores them only when the storage answered.
   *
   * @param draft - Entered settings.
   * @param options - Gesture and cancellation.
   * @returns Stored connection.
   */
  save(draft: StorageConnectionDraft, options?: StorageConnectOptions): Promise<StorageConnectionRecord>;
  /** @param id - Connection to forget together with its secrets and a default folder in it. Files are not touched. */
  remove(id: string): Promise<void>;
  /** Closes every open connection. */
  close(): Promise<void>;
}
