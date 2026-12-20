import { StorageError } from "@quirekit/storage";
import type { StorageConnection } from "@quirekit/storage";
import { createStorageFile } from "@quirekit/storage/http";
import {
  createLocalDirectory, createLocalWatch, fileEntry, handleEntry, listDirectory, localError, moveLocal, removeLocal, requireHandle, writeLocal
} from "./operations/index.js";

/**
 * Runs an operation and translates browser errors.
 *
 * @param path - Path the operation is about.
 * @param operation - Work to run.
 * @returns The operation's result.
 */
async function run<T>(path: string, operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw localError(error, path);
  }
}

/**
 * Presents a directory handle as a storage connection.
 *
 * @param root - Directory that becomes the connection root.
 * @param readOnly - Whether the user only granted reading.
 * @returns Storage connection.
 */
export function createDirectoryConnection(root: FileSystemDirectoryHandle, readOnly = false): StorageConnection {
  const observers = new Set<() => void>();
  const watch = createLocalWatch(root, observers);
  return {
    capabilities: { conditionalWrite: "checked", move: "copy", directories: "native", readOnly },
    list: path => run(path, async () => {
      const handle = await requireHandle(root, path);
      if (handle.kind === "file") throw new StorageError("not-found", "The path is not a directory.", { path });
      return { entries: await listDirectory(handle, path) };
    }),
    stat: path => run(path, async () => handleEntry(path, await requireHandle(root, path))),
    read: (path, options) => run(path, async () => {
      const handle = await requireHandle(root, path);
      if (handle.kind === "directory") throw new StorageError("not-found", "There is no file at this path.", { path });
      const file = await handle.getFile();
      return createStorageFile(file.stream(), fileEntry(path, file), options);
    }),
    write: (path, data, options) => run(path, () => writeLocal(root, path, data, options)),
    createDirectory: path => run(path, () => createLocalDirectory(root, path)),
    move: (from, to, options) => run(from, () => moveLocal(root, from, to, options?.signal)),
    remove: (path, options) => run(path, () => removeLocal(root, path, options?.recursive ?? false)),
    close: async () => {
      for (const stop of observers) stop();
    },
    ...(watch === undefined ? {} : { watch })
  };
}
