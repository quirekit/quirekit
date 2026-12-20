import type { StorageSecretStore } from "./types.js";

/**
 * Keeps secrets in memory until the page or process ends.
 *
 * @returns Secret store without persistence.
 */
export function createMemorySecretStore(): StorageSecretStore {
  const connections = new Map<string, Map<string, string>>();
  return {
    get: async (connection, field) => connections.get(connection)?.get(field),
    set: async (connection, field, value) => {
      const fields = connections.get(connection) ?? new Map<string, string>();
      connections.set(connection, fields.set(field, value));
    },
    remove: async connection => {
      connections.delete(connection);
    }
  };
}
