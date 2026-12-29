import { toStorageError } from "../../index.js";
import type { StorageConnection, StorageConnectOptions, StorageEntry, StorageError } from "../../index.js";
import type { StorageBindings } from "../state/types.js";
import type { StorageListing } from "./types.js";

/**
 * Loads folders page by page; only the latest request may change the result.
 *
 * @param state - Picker state owner.
 * @param open - Opens the current connection.
 * @returns Listing state.
 */
export function createStorageListing(state: StorageBindings, open: (options: StorageConnectOptions) => Promise<StorageConnection>): StorageListing {
  const path = state.field("");
  const entries = state.field<readonly StorageEntry[]>([]);
  const cursor = state.field<string>();
  const incomplete = state.field(false);
  const loading = state.field(false);
  const error = state.field<StorageError>();
  const connection = state.field<StorageConnection>();
  const order = new Intl.Collator(undefined, { numeric: true });
  let running: AbortController | undefined;

  const load = async (target: string, previous: readonly StorageEntry[], options: StorageConnectOptions, after?: string): Promise<void> => {
    running?.abort();
    const request = running = new AbortController();
    loading.value = true;
    error.value = undefined;
    try {
      const opened = await open({ ...options, signal: request.signal });
      const page = await opened.list(target, { signal: request.signal, ...(after === undefined ? {} : { cursor: after }) });
      if (running !== request) return;
      connection.value = opened;
      // A page may repeat an entry when files change between two requests.
      const all = new Map([...previous, ...page.entries].map(entry => [entry.path, entry]));
      entries.value = [...all.values()].sort((left, right) =>
        Number(right.kind === "directory") - Number(left.kind === "directory") || order.compare(left.name, right.name));
      cursor.value = page.cursor;
      incomplete.value = page.incomplete === true;
    } catch (cause) {
      if (running === request) error.value = toStorageError(cause, target);
    } finally {
      if (running === request) loading.value = false;
    }
  };
  const clear = (): void => {
    running?.abort();
    running = undefined;
    entries.value = [];
    cursor.value = undefined;
    incomplete.value = false;
    loading.value = false;
    error.value = undefined;
  };

  return {
    path, entries, cursor, incomplete, loading, error, connection, clear,
    show: async (next, options = {}) => {
      if (next !== path.value) {
        clear();
        path.value = next;
      }
      await load(next, [], options);
    },
    more: async () => {
      if (cursor.value !== undefined && !loading.value) await load(path.value, entries.value, {}, cursor.value);
    }
  };
}
