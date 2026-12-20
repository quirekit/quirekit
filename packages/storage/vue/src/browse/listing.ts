import { onScopeDispose, ref, shallowRef } from "vue";
import type { Ref, ShallowRef } from "vue";
import { toStorageError } from "@quirekit/storage";
import type { StorageConnection, StorageConnectOptions, StorageEntry, StorageError } from "@quirekit/storage";

/** Contents of the folder being shown. */
export interface StorageListing {
  /** Shown folder. */
  readonly path: Ref<string>;
  /** Loaded entries, folders first. */
  readonly entries: ShallowRef<readonly StorageEntry[]>;
  /** Position of the next page. */
  readonly cursor: Ref<string | undefined>;
  /** Whether the storage left entries out. */
  readonly incomplete: Ref<boolean>;
  /** Whether a request is running. */
  readonly loading: Ref<boolean>;
  /** Why the folder could not be read. */
  readonly error: ShallowRef<StorageError | undefined>;
  /** Connection that produced the entries. */
  readonly connection: ShallowRef<StorageConnection | undefined>;
  /**
   * Shows a folder, replacing whatever is being loaded.
   *
   * @param path - Folder path.
   * @param options - Whether permission prompts may open.
   */
  show(path: string, options?: StorageConnectOptions): Promise<void>;
  /** Appends the next page. */
  more(): Promise<void>;
  /** Forgets the entries and stops loading. */
  clear(): void;
}

/**
 * Loads folders page by page; only the latest request may change the result.
 *
 * @param open - Opens the current connection.
 * @returns Listing state.
 */
export function useStorageListing(open: (options: StorageConnectOptions) => Promise<StorageConnection>): StorageListing {
  const path = ref("");
  const entries = shallowRef<readonly StorageEntry[]>([]);
  const cursor = ref<string>();
  const incomplete = ref(false);
  const loading = ref(false);
  const error = shallowRef<StorageError>();
  const connection = shallowRef<StorageConnection>();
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
  onScopeDispose(clear);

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
