import { shallowRef } from "vue";
import { v4 } from "uuid";
import { StorageError, createMemorySecretStore, createStorage } from "@quirekit/storage";
import type { StorageConnection, StorageConnectionRecord } from "@quirekit/storage";
import type { CreateStorageWorkspaceOptions, StorageWorkspace } from "./types.js";

/**
 * Creates the shared owner of saved and open connections.
 *
 * @param options - Plugins, secrets, network access and the host's list of connections.
 * @returns Storage workspace.
 */
export function createStorageWorkspace(options: CreateStorageWorkspaceOptions): StorageWorkspace {
  const storage = createStorage(options);
  const records = shallowRef<readonly StorageConnectionRecord[]>([]);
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
  const load = (): Promise<void> => loading ??= options.records.load().then(saved => {
    records.value = saved;
  }, (error: unknown) => {
    loading = undefined;
    throw error;
  });

  return {
    plugins: storage.plugins,
    records,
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
      const secrets = new Map<string, string>();
      for (const field of plugin?.fields ?? []) {
        if (field.type !== "secret") continue;
        const value = draft.secrets[field.name] || await options.secrets.get(id, field.name);
        if (value) secrets.set(field.name, value);
      }
      // A failed test must leave working settings and secrets untouched, so it runs on a separate copy.
      const trial = createMemorySecretStore();
      for (const [name, value] of secrets) await trial.set(id, name, value);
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
      await store(records.value.filter(item => item.id !== id));
      await options.secrets.remove(id);
      await release(id);
    },
    close: async () => {
      await Promise.all([...connections.keys()].map(release));
    }
  };
}
