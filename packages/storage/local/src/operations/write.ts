import { StorageError, storageBaseName, storageParentPath } from "@quirekit/storage";
import type { StorageEntry, StorageWriteOptions, StorageWriteResult } from "@quirekit/storage";
import { fileEntry, findHandle, handleEntry, openDirectory } from "./handles.js";

/**
 * Compares the condition with the file on disk.
 *
 * @param current - File on disk, or null.
 * @param path - File path.
 * @param options - Write options.
 */
function assertCurrent(current: StorageEntry | null, path: string, { condition }: StorageWriteOptions): void {
  if (current !== null && (condition.type === "absent" || current.kind === "directory")) {
    throw new StorageError("already-exists", "Something already exists at this path.", { path, current });
  }
  if (condition.type === "unchanged" && current?.version !== condition.version) {
    throw new StorageError("conflict", "The file changed on disk.", { path, current });
  }
}

/**
 * Writes a whole file. The browser keeps the new content in a temporary file until `close`, so the
 * original stays intact when anything fails before that.
 *
 * @param root - Connection root.
 * @param path - File path.
 * @param data - New content.
 * @param options - Condition and cancellation.
 * @returns The written file and its protection.
 */
export async function writeLocal(
  root: FileSystemDirectoryHandle, path: string, data: Uint8Array | Blob, options: StorageWriteOptions
): Promise<StorageWriteResult> {
  const { condition, signal } = options;
  const existing = await findHandle(root, path);
  assertCurrent(existing === null ? null : await handleEntry(path, existing), path, options);

  const parent = await openDirectory(root, storageParentPath(path), true);
  const name = storageBaseName(path);
  const handle = await parent.getFileHandle(name, { create: true });
  const before = fileEntry(path, await handle.getFile());
  let closed = false;
  try {
    const stream = await handle.createWritable();
    try {
      await stream.write(data as Uint8Array<ArrayBuffer> | Blob);
      signal?.throwIfAborted();
      // Writing can take a while, so compare once more just before the content is replaced.
      const now = await findHandle(root, path);
      const current = now === null ? null : await handleEntry(path, now);
      if (condition.type !== "overwrite" && current?.version !== before.version) {
        throw new StorageError("conflict", "The file changed while it was being written.", { path, current });
      }
      await stream.close();
      closed = true;
    } finally {
      if (!closed) await stream.abort().catch(() => {});
    }
  } finally {
    // Remove the empty file this call created, unless someone else has filled it meanwhile.
    if (!closed && existing === null && (await handle.getFile().catch(() => undefined))?.size === 0) {
      await parent.removeEntry(name).catch(() => {});
    }
  }
  return { entry: fileEntry(path, await handle.getFile()), guarantee: condition.type === "overwrite" ? "none" : "checked" };
}
