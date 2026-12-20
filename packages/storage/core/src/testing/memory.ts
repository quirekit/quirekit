import type { StorageConnection, StorageEntry, StoragePlugin } from "../contract/index.js";
import { StorageError } from "../errors.js";
import { createStorageFile } from "../http/index.js";
import { storageBaseName, storageParentPath } from "../path.js";

/** Stored node; directories have no content. */
interface MemoryNode {
  /** File content, or undefined for a directory. */
  readonly content?: Uint8Array<ArrayBuffer>;
  /** Version of a file. */
  readonly version: number;
}

/** In-memory storage shared by every connection of one plugin instance. */
export interface MemoryStoragePlugin extends StoragePlugin {
  /** Forgets all files. */
  clear(): void;
}

/**
 * Creates a storage for tests and examples. Nothing is persisted.
 *
 * @returns Plugin whose connections share one set of files.
 */
export function memoryStorage(): MemoryStoragePlugin {
  const nodes = new Map<string, MemoryNode>();
  let versions = 0;

  const describe = (path: string): StorageEntry | undefined => {
    if (path === "") return { path, name: "", kind: "directory" };
    const node = nodes.get(path);
    if (node === undefined) return undefined;
    const base = { path, name: storageBaseName(path) };
    return node.content === undefined
      ? { ...base, kind: "directory" }
      : { ...base, kind: "file", size: node.content.byteLength, version: String(node.version) };
  };
  const require = (path: string): StorageEntry => {
    const entry = describe(path);
    if (entry === undefined) throw new StorageError("not-found", "Nothing exists at this path.", { path });
    return entry;
  };
  const createParents = (path: string): void => {
    for (let parent = path; parent !== ""; parent = storageParentPath(parent)) {
      const entry = describe(parent);
      if (entry?.kind === "file") throw new StorageError("already-exists", "A file is in the way.", { path: parent });
      if (entry === undefined) nodes.set(parent, { version: 0 });
    }
  };
  const below = (path: string): string[] => [...nodes.keys()].filter(key => key.startsWith(`${path}/`));

  const connection: StorageConnection = {
    capabilities: { conditionalWrite: "atomic", move: "atomic", directories: "native", readOnly: false },
    list: async path => {
      if (require(path).kind === "file") throw new StorageError("not-found", "The path is not a directory.", { path });
      return { entries: [...nodes.keys()].filter(key => storageParentPath(key) === path).map(require) };
    },
    stat: async path => require(path),
    read: async (path, options) => {
      const content = nodes.get(path)?.content;
      if (content === undefined) throw new StorageError("not-found", "There is no file at this path.", { path });
      return createStorageFile(new Blob([content]).stream(), require(path), options);
    },
    write: async (path, data, { condition }) => {
      const content = new Uint8Array(data instanceof Blob ? await data.arrayBuffer() : data);
      const current = describe(path);
      if (current !== undefined && (condition.type === "absent" || current.kind === "directory")) {
        throw new StorageError("already-exists", "Something already exists at this path.", { path });
      }
      if (condition.type === "unchanged" && current?.version !== condition.version) {
        throw new StorageError("conflict", "The file changed.", { path, current: current ?? null });
      }
      createParents(storageParentPath(path));
      nodes.set(path, { content, version: ++versions });
      return { entry: require(path), guarantee: condition.type === "overwrite" ? "none" : "atomic" };
    },
    createDirectory: async path => createParents(path),
    move: async (from, to) => {
      require(from);
      if (describe(to) !== undefined) throw new StorageError("already-exists", "The target exists.", { path: to });
      createParents(storageParentPath(to));
      for (const path of [from, ...below(from)]) {
        nodes.set(to + path.slice(from.length), nodes.get(path)!);
        nodes.delete(path);
      }
    },
    remove: async (path, options) => {
      require(path);
      const children = below(path);
      if (children.length > 0 && options?.recursive !== true) throw new StorageError("not-empty", "The directory has content.", { path });
      for (const key of [path, ...children]) nodes.delete(key);
    },
    close: async () => {}
  };
  return {
    id: "memory",
    name: { en: "Memory", "zh-CN": "内存" },
    fields: [],
    connect: async () => connection,
    clear: () => nodes.clear()
  };
}
