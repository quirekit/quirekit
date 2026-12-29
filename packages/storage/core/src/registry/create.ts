import type { StorageConnection, StoragePlugin } from "../contract/index.js";
import { StorageError, toStorageError } from "../errors.js";
import { guardConnection } from "./guard.js";
import type { CreateStorageOptions, StorageConnectOptions, StorageConnectionRecord, StorageRegistry } from "./types.js";

/**
 * Checks a record against its plugin's fields.
 *
 * @param plugin - Plugin that owns the fields.
 * @param record - Record about to be used.
 */
function assertRecord(plugin: StoragePlugin, record: StorageConnectionRecord): void {
  for (const field of plugin.fields) {
    const value = record.values[field.name];
    if (field.type === "secret") {
      if (value !== undefined) throw new StorageError("invalid-config", `"${field.name}" is a secret and must not be part of the record.`);
      continue;
    }
    const visible = field.visibleWhen === undefined || record.values[field.visibleWhen.field] === field.visibleWhen.equals;
    if (field.required === true && visible && (value === undefined || value === null || value === "")) {
      throw new StorageError("invalid-config", `"${field.name}" is required.`);
    }
  }
}

/**
 * Creates the single entry point products use to reach any registered storage.
 *
 * @param options - Plugins, secrets and network access.
 * @returns Storage registry.
 */
export function createStorage(options: CreateStorageOptions): StorageRegistry {
  const plugins = new Map(options.plugins.map(plugin => [plugin.id, plugin]));
  if (plugins.size !== options.plugins.length) throw new StorageError("invalid-config", "Two storage plugins share an identifier.");

  const open = async (record: StorageConnectionRecord, verify: boolean, request: StorageConnectOptions): Promise<StorageConnection> => {
    const plugin = plugins.get(record.plugin);
    if (plugin === undefined) throw new StorageError("unsupported", `No storage plugin "${record.plugin}" is registered.`);
    if (plugin.isAvailable?.() === false) throw new StorageError("unsupported", `"${record.plugin}" is not available in this environment.`);
    assertRecord(plugin, record);
    try {
      return guardConnection(await plugin.connect({
        values: record.values,
        secret: name => options.secrets.get(record.id, name),
        storeSecret: (name, value) => options.secrets.set(record.id, name, value),
        fetch: options.fetchFor?.(record) ?? ((input, init) => fetch(input, init)),
        interactive: request.interactive ?? false,
        verify,
        ...(record.verified === undefined || verify ? {} : { verified: record.verified }),
        ...(request.signal === undefined ? {} : { signal: request.signal })
      }));
    } catch (error) {
      throw toStorageError(error);
    }
  };

  return {
    plugins: [...options.plugins],
    connect: (record, request = {}) => open(record, false, request),
    test: async (record, request = {}) => {
      const connection = await open(record, true, request);
      const { conditionalWrite, readOnly } = connection.capabilities;
      await connection.close();
      return { ...record, verified: { conditionalWrite, readOnly } };
    }
  };
}
