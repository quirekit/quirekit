import type { StorageConnection } from "../contract/index.js";

/** One empty storage prepared for a contract case. */
export interface StorageContractFixture {
  /** Connection opened through `createStorage`, as products do. */
  readonly connection: StorageConnection;
  /**
   * Changes a file behind the connection's back, like another program or person.
   *
   * @param path - Existing file path.
   * @param content - New text.
   */
  changeElsewhere(path: string, content: string): Promise<void>;
  /**
   * Deletes a file behind the connection's back.
   *
   * @param path - Existing file path.
   */
  removeElsewhere(path: string): Promise<void>;
}

/** One behaviour every storage must show. It throws when the storage does not. */
export interface StorageContractCase {
  /** What is being promised. */
  readonly name: string;
  /**
   * @param fixture - Fresh, empty storage.
   */
  run(fixture: StorageContractFixture): Promise<void>;
}
