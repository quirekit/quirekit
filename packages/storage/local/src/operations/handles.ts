import { StorageError, isStorageError, joinStoragePath, storageBaseName, storageParentPath, toStorageError } from "@quirekit/storage";
import type { StorageEntry, StorageErrorCode } from "@quirekit/storage";

const exceptionCodes: Readonly<Record<string, StorageErrorCode>> = {
  NotFoundError: "not-found", NotAllowedError: "unauthenticated", SecurityError: "unauthenticated",
  QuotaExceededError: "quota-exceeded", NoModificationAllowedError: "locked", InvalidModificationError: "not-empty",
  TypeMismatchError: "already-exists"
};

/**
 * Translates browser file errors.
 *
 * @param error - Thrown value.
 * @param path - Path the operation was about.
 * @returns Storage error.
 */
export function localError(error: unknown, path: string): StorageError {
  if (isStorageError(error)) return error;
  // The browser reports names the operating system cannot store as TypeError.
  if (error instanceof TypeError) return new StorageError("invalid-path", "The browser does not allow this file name.", { path, cause: error });
  const code = error instanceof Error ? exceptionCodes[error.name] : undefined;
  return code === undefined ? toStorageError(error, path) : new StorageError(code, "The browser could not access the file.", { path, cause: error });
}

/**
 * Opens a directory.
 *
 * @param root - Connection root.
 * @param path - Directory path.
 * @param create - Whether to create missing directories.
 * @returns Directory handle.
 */
export async function openDirectory(root: FileSystemDirectoryHandle, path: string, create = false): Promise<FileSystemDirectoryHandle> {
  let directory = root;
  for (const name of path === "" ? [] : path.split("/")) directory = await directory.getDirectoryHandle(name, { create });
  return directory;
}

/**
 * Finds a file or directory.
 *
 * @param root - Connection root.
 * @param path - Storage path.
 * @returns Its handle, or null when nothing exists.
 */
export async function findHandle(root: FileSystemDirectoryHandle, path: string): Promise<FileSystemFileHandle | FileSystemDirectoryHandle | null> {
  if (path === "") return root;
  const name = storageBaseName(path);
  try {
    const parent = await openDirectory(root, storageParentPath(path));
    try {
      return await parent.getFileHandle(name);
    } catch (error) {
      if (error instanceof DOMException && error.name === "TypeMismatchError") return await parent.getDirectoryHandle(name);
      throw error;
    }
  } catch (error) {
    // A parent that is a file also means that nothing exists at this path.
    if (error instanceof DOMException && (error.name === "NotFoundError" || error.name === "TypeMismatchError")) return null;
    throw error;
  }
}

/**
 * Describes a file snapshot. Browsers offer no version, so time and size stand in for one.
 *
 * @param path - Storage path.
 * @param file - Snapshot.
 * @returns The entry.
 */
export function fileEntry(path: string, file: File): StorageEntry {
  return {
    path, name: storageBaseName(path), kind: "file", size: file.size,
    modified: file.lastModified, version: `${file.lastModified}-${file.size}`
  };
}

/**
 * Describes a file or directory.
 *
 * @param path - Storage path.
 * @param handle - Its handle.
 * @returns The entry.
 */
export async function handleEntry(path: string, handle: FileSystemFileHandle | FileSystemDirectoryHandle): Promise<StorageEntry> {
  return handle.kind === "file" ? fileEntry(path, await handle.getFile()) : { path, name: storageBaseName(path), kind: "directory" };
}

/**
 * Lists the direct children of a directory.
 *
 * @param directory - Directory handle.
 * @param path - Its storage path.
 * @returns The entries.
 */
export async function listDirectory(directory: FileSystemDirectoryHandle, path: string): Promise<StorageEntry[]> {
  const entries: StorageEntry[] = [];
  for await (const handle of directory.values()) {
    // Chromium keeps unfinished writes next to the file under this extension.
    if (handle.name.endsWith(".crswap")) continue;
    try {
      entries.push(await handleEntry(joinStoragePath(path, handle.name), handle as FileSystemFileHandle | FileSystemDirectoryHandle));
    } catch (error) {
      // Files can disappear while the directory is being read.
      if (!(error instanceof DOMException && error.name === "NotFoundError")) throw error;
    }
  }
  return entries;
}
