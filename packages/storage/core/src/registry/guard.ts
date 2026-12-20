import type { StorageConnection, StorageOptions, StorageWriteOptions } from "../contract/index.js";
import { StorageError, isStorageError, toStorageError } from "../errors.js";
import { assertStoragePath } from "../path.js";

/**
 * Runs an operation so that only storage errors escape.
 *
 * @param path - Path the operation is about.
 * @param options - Options holding the signal.
 * @param operation - Work to run.
 * @returns The operation's result.
 */
async function run<T>(path: string, options: StorageOptions | undefined, operation: () => Promise<T>): Promise<T> {
  if (options?.signal?.aborted) throw new StorageError("aborted", "The operation was cancelled.", { path });
  try {
    return await operation();
  } catch (error) {
    throw toStorageError(error, path);
  }
}

/**
 * Rejects conditional writes that cannot be honoured before anything is sent.
 *
 * @param connection - Plugin connection.
 * @param path - Target path.
 * @param options - Write options.
 */
async function assertCondition(connection: StorageConnection, path: string, options: StorageWriteOptions): Promise<void> {
  const { condition } = options;
  if (condition.type !== "unchanged") return;
  if (connection.capabilities.conditionalWrite === "none") {
    throw new StorageError("unsupported", "This storage has no versions, so changes by others cannot be detected.", { path });
  }
  if (condition.version !== undefined) return;
  // Without a version the caller cannot prove which content it edited, so the safe answer is a conflict.
  const current = await connection.stat(path, options).catch((error: unknown) => {
    if (isStorageError(error, "not-found")) return null;
    throw error;
  });
  throw new StorageError("conflict", "The edited version of the file is not known.", { path, current });
}

/**
 * Applies the rules shared by every storage: valid paths, read-only connections, size limits,
 * safe conditions and a single error type.
 *
 * @param connection - Plugin connection.
 * @returns Connection handed to products.
 */
export function guardConnection(connection: StorageConnection): StorageConnection {
  const { capabilities } = connection;
  const assertWritable = (path: string): void => {
    assertStoragePath(path, false);
    if (capabilities.readOnly) throw new StorageError("forbidden", "This connection is read-only.", { path });
  };
  return {
    capabilities,
    ...(connection.watch === undefined ? {} : { watch: connection.watch }),
    ...(connection.versions === undefined ? {} : { versions: connection.versions }),
    ...(connection.links === undefined ? {} : { links: connection.links }),
    list: (path, options) => run(path, options, async () => connection.list(assertStoragePath(path), options)),
    stat: (path, options) => run(path, options, async () => connection.stat(assertStoragePath(path), options)),
    read: (path, options) => run(path, options, async () => connection.read(assertStoragePath(path, false), options)),
    write: (path, data, options) => run(path, options, async () => {
      assertWritable(path);
      const size = data instanceof Blob ? data.size : data.byteLength;
      if (capabilities.maxFileSize !== undefined && size > capabilities.maxFileSize) {
        throw new StorageError("too-large", "The file exceeds the size limit of this storage.", { path });
      }
      await assertCondition(connection, path, options);
      return connection.write(path, data, options);
    }),
    createDirectory: (path, options) => run(path, options, async () => {
      assertWritable(path);
      await connection.createDirectory(path, options);
    }),
    move: (from, to, options) => run(from, options, async () => {
      assertWritable(from);
      assertWritable(to);
      if (from === to) throw new StorageError("already-exists", "The source and target are the same.", { path: to });
      if (to.startsWith(`${from}/`)) throw new StorageError("invalid-path", "A directory cannot be moved into itself.", { path: to });
      await connection.move(from, to, options);
    }),
    remove: (path, options) => run(path, options, async () => {
      assertWritable(path);
      await connection.remove(path, options);
    }),
    close: () => run("", undefined, () => connection.close())
  };
}
