import type { StorageConnection, StorageWriteOptions, StorageWriteResult } from "./contract/index.js";
import { storageContentEquals } from "./http/file.js";
import { toStorageError } from "./errors.js";

/**
 * Writes a file and settles unclear outcomes. When the answer to the write was lost, the stored
 * content decides: identical content means the write arrived, anything else keeps the failure.
 *
 * @param connection - Open storage.
 * @param path - File path.
 * @param data - New content.
 * @param options - Required condition, MIME type and cancellation.
 * @returns The written file.
 */
export async function writeStorageFile(connection: StorageConnection, path: string, data: Uint8Array | Blob, options: StorageWriteOptions): Promise<StorageWriteResult> {
  try {
    return await connection.write(path, data, options);
  } catch (cause) {
    const error = toStorageError(cause, path);
    if (!error.outcomeUnknown || error.code === "aborted") throw error;
    const stored = await connection.read(path, options.signal === undefined ? {} : { signal: options.signal })
      .then(async file => ({ entry: file.entry, bytes: await file.bytes() }))
      .catch(() => undefined);
    if (stored === undefined || !await storageContentEquals(data, stored.bytes)) throw error;
    // The same bytes may come from someone else's write, so no more than a check is claimed.
    return { entry: stored.entry, guarantee: "checked" };
  }
}
