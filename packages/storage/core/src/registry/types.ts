import type { StorageConnection, StorageOptions, StoragePlugin, StorageVerification } from "../contract/index.js";

/** A saved connection. It never contains secrets. */
export interface StorageConnectionRecord {
  /** Host-chosen identity, also the key of its secrets. */
  readonly id: string;
  /** Plugin identifier. */
  readonly plugin: string;
  /** Name given by the user. */
  readonly label: string;
  /** Settings except secrets. Must be structured-cloneable; folder handles are. */
  readonly values: Readonly<Record<string, unknown>>;
  /** Result of the latest test. */
  readonly verified?: StorageVerification;
}

/** Where the host keeps secrets: a system keychain, its server, or memory. */
export interface StorageSecretStore {
  /**
   * @param connection - Connection identity.
   * @param field - Secret field name.
   * @returns The secret, or undefined.
   */
  get(connection: string, field: string): Promise<string | undefined>;
  /**
   * @param connection - Connection identity.
   * @param field - Secret field name.
   * @param value - New secret.
   */
  set(connection: string, field: string, value: string): Promise<void>;
  /** @param connection - Connection whose secrets are forgotten. */
  remove(connection: string): Promise<void>;
}

/** Options of `createStorage`. */
export interface CreateStorageOptions {
  /** Storages offered to the user. */
  readonly plugins: readonly StoragePlugin[];
  /** Host-owned secrets. */
  readonly secrets: StorageSecretStore;
  /**
   * Chooses the network access of a connection. Defaults to the platform's `fetch`.
   *
   * @param record - Connection being opened.
   * @returns A fetch implementation, such as one that goes through a relay.
   */
  readonly fetchFor?: (record: StorageConnectionRecord) => typeof fetch;
}

/** Options of {@link StorageRegistry.connect}. */
export interface StorageConnectOptions extends StorageOptions {
  /** Whether a user gesture started this call. */
  readonly interactive?: boolean;
}

/** Entry point for products. */
export interface StorageRegistry {
  /** Registered storages, in registration order. */
  readonly plugins: readonly StoragePlugin[];
  /**
   * @param record - Saved connection.
   * @param options - Gesture and cancellation.
   * @returns An open connection.
   */
  connect(record: StorageConnectionRecord, options?: StorageConnectOptions): Promise<StorageConnection>;
  /**
   * Checks address, access and real write protection. May write and delete one temporary file.
   *
   * @param record - Connection to test.
   * @param options - Gesture and cancellation.
   * @returns The record with the findings.
   */
  test(record: StorageConnectionRecord, options?: StorageConnectOptions): Promise<StorageConnectionRecord>;
}
