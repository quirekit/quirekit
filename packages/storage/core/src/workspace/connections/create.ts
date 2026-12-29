import type { StorageBindings } from "../state/types.js";
import { createStorageState } from "../state/store.js";
import { v4 } from "uuid";
import { StorageError, createMemorySecretStore, createStorage } from "../../index.js";
import type { StorageConnection, StorageConnectionRecord, StorageSecretStore } from "../../index.js";
import type { CreateStorageWorkspaceOptions, StoragePlace, StorageWorkspace } from "./types.js";

/**
 * Creates the shared owner of saved and open connections.
 *
 * @param options - Plugins, secrets, network access and the host's list of connections.
 * @param state - Observable fields for the connection list and default folder.
 * @returns Storage workspace.
 */
export function createStorageWorkspace(options: CreateStorageWorkspaceOptions, state: StorageBindings = createStorageState()): StorageWorkspace {
  const storage = createStorage(options);
  const records = state.field<readonly StorageConnectionRecord[]>([]);
  const defaultPlace = state.field<StoragePlace>();
  const defaults = options.records.defaultPlace;
  const connections = new Map<string, StorageConnection>();
  let loading: Promise<void> | undefined;

  const find = (id: string): StorageConnectionRecord => {
    const record = records.value.find(item => item.id === id);
    if (record === undefined) throw new StorageError("invalid-config", "The connection no longer exists.");
    return record;
  };
  const release = async (id: string): Promise<void> => {
    const connection = connections.get(id);
    connections.delete(id);
    await connection?.close();
  };
  const store = async (next: readonly StorageConnectionRecord[]): Promise<void> => {
    await options.records.save(next);
    records.value = next;
  };
  const setDefaultPlace = async (place: StoragePlace | undefined): Promise<void> => {
    await defaults?.save(place);
    defaultPlace.value = place;
  };
  const load = (): Promise<void> => loading ??= Promise.all([options.records.load(), defaults?.load()]).then(([saved, place]) => {
    records.value = saved;
    defaultPlace.value = saved.some(record => record.id === place?.connection) ? place : undefined;
  }, (error: unknown) => {
    loading = undefined;
    throw error;
  });

  return {
    plugins: storage.plugins,
    records,
    defaultPlace,
    ...(defaults === undefined ? {} : { setDefaultPlace }),
    load,
    open: async (id, request) => {
      const current = connections.get(id);
      if (current !== undefined) return current;
      const record = find(id);
      const connection = await storage.connect(record, request);
      // The settings may have been changed or removed while connecting.
      if (records.value.find(item => item.id === id) !== record) {
        await connection.close();
        throw new StorageError("aborted", "The connection was changed while it was opening.");
      }
      const concurrent = connections.get(id);
      if (concurrent !== undefined) {
        await connection.close();
        return concurrent;
      }
      connections.set(id, connection);
      return connection;
    },
    save: async (draft, request) => {
      await load();
      const id = draft.id ?? v4();
      const plugin = storage.plugins.find(item => item.id === draft.plugin);
      // A failed test must leave working settings and secrets untouched, so it runs on a separate copy.
      // The copy also records secrets the plugin stores itself, such as tokens of an authorization.
      const secrets = new Map<string, string>();
      const backing = createMemorySecretStore();
      const trial: StorageSecretStore = {
        get: backing.get,
        set: async (connection, name, value) => {
          if (connection === id) secrets.set(name, value);
          await backing.set(connection, name, value);
        },
        remove: backing.remove
      };
      const entered = (plugin?.fields ?? []).filter(field => field.type === "secret").map(field => field.name);
      for (const name of [...entered, ...plugin?.storedSecrets ?? []]) {
        const value = draft.secrets[name] || await options.secrets.get(id, name);
        if (value) await trial.set(id, name, value);
      }
      const record = await createStorage({ ...options, secrets: trial })
        .test({ id, plugin: draft.plugin, label: draft.label, values: draft.values }, request);
      request?.signal?.throwIfAborted();

      await options.secrets.remove(id);
      for (const [name, value] of secrets) await options.secrets.set(id, name, value);
      const exists = records.value.some(item => item.id === id);
      await store(exists ? records.value.map(item => item.id === id ? record : item) : [...records.value, record]);
      await release(id);
      return record;
    },
    remove: async id => {
      if (defaultPlace.value?.connection === id) await setDefaultPlace(undefined);
      await store(records.value.filter(item => item.id !== id));
      await options.secrets.remove(id);
      await release(id);
    },
    close: async () => {
      await Promise.all([...connections.keys()].map(release));
    }
  };
}
