import { StorageError, type StorageConnection } from "@quirekit/storage";
import type { StorageWorkspace } from "@quirekit/storage/workspace";

/**
 * @param connection - Already connected storage owned by the embedding application.
 * @returns A single-place workspace. Configuration and lifecycle stay with the application.
 */
export function connectedWorkspace(connection: StorageConnection): StorageWorkspace {
  const id = "connected";
  return {
    plugins: [],
    records: {value:[{id, plugin:id, label:id, values:{}}]},
    defaultPlace: {value:undefined},
    async open() { return connection; },
    async load() {},
    async close() {},
    async save() { throw new StorageError("invalid-config", "The host owns this connection."); },
    async remove() { throw new StorageError("invalid-config", "The host owns this connection."); }
  };
}
