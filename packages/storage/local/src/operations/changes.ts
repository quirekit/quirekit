import { StorageError, joinStoragePath, storageBaseName, storageParentPath } from "@quirekit/storage";
import { findHandle, handleEntry, listDirectory, openDirectory } from "./handles.js";
import { writeLocal } from "./write.js";

/**
 * Finds an entry that must exist.
 *
 * @param root - Connection root.
 * @param path - Storage path.
 * @returns Its handle.
 */
export async function requireHandle(root: FileSystemDirectoryHandle, path: string): Promise<FileSystemFileHandle | FileSystemDirectoryHandle> {
  const handle = await findHandle(root, path);
  if (handle === null) throw new StorageError("not-found", "Nothing exists at this path.", { path });
  return handle;
}

/**
 * Creates a directory and its parents.
 *
 * @param root - Connection root.
 * @param path - Directory path.
 */
export async function createLocalDirectory(root: FileSystemDirectoryHandle, path: string): Promise<void> {
  await openDirectory(root, path, true);
}

/**
 * Deletes a file or directory.
 *
 * @param root - Connection root.
 * @param path - Storage path.
 * @param recursive - Whether directory content may be deleted.
 */
export async function removeLocal(root: FileSystemDirectoryHandle, path: string, recursive: boolean): Promise<void> {
  const handle = await requireHandle(root, path);
  if (handle.kind === "directory" && !recursive && (await listDirectory(handle, path)).length > 0) {
    throw new StorageError("not-empty", "The directory has content.", { path });
  }
  await (await openDirectory(root, storageParentPath(path))).removeEntry(storageBaseName(path), { recursive });
}

/**
 * Copies a file or directory without replacing anything.
 *
 * @param root - Connection root.
 * @param from - Source path.
 * @param to - Target path.
 * @param signal - Stops between files.
 */
async function copyLocal(root: FileSystemDirectoryHandle, from: string, to: string, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  const handle = await requireHandle(root, from);
  if (handle.kind === "file") {
    const file = await handle.getFile();
    await writeLocal(root, to, file, { condition: { type: "absent" }, ...(signal === undefined ? {} : { signal }) });
    return;
  }
  await createLocalDirectory(root, to);
  for (const entry of await listDirectory(handle, from)) await copyLocal(root, entry.path, joinStoragePath(to, entry.name), signal);
}

/**
 * Moves a file or directory by copying it and deleting the original afterwards.
 *
 * @param root - Connection root.
 * @param from - Current path.
 * @param to - New path.
 * @param signal - Cancels while copying.
 */
export async function moveLocal(root: FileSystemDirectoryHandle, from: string, to: string, signal?: AbortSignal): Promise<void> {
  const before = await handleEntry(from, await requireHandle(root, from));
  if (await findHandle(root, to) !== null) throw new StorageError("already-exists", "The target exists.", { path: to });
  await copyLocal(root, from, to, signal);
  const current = await handleEntry(from, await requireHandle(root, from));
  if (current.version !== before.version) {
    throw new StorageError("conflict", "The file changed while it was being moved. Both copies were kept.", { path: from, current });
  }
  await removeLocal(root, from, true);
}
