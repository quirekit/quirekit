import { StorageError } from "./errors.js";

/**
 * Checks a storage path. Plugins receive only paths that passed this check.
 *
 * @param path - Path from the connection root.
 * @param allowRoot - Whether the empty root path is acceptable.
 * @returns The unchanged path.
 */
export function assertStoragePath(path: string, allowRoot = true): string {
  if (path === "") {
    if (allowRoot) return path;
    throw new StorageError("invalid-path", "The root directory cannot be used here.", { path });
  }
  const invalid = path.includes("\\") || path.includes("\0")
    || path.split("/").some(segment => segment === "" || segment === "." || segment === "..");
  if (invalid) throw new StorageError("invalid-path", "The path has an empty, relative or unsafe segment.", { path });
  return path;
}

/**
 * @param path - Storage path.
 * @returns Its last segment; empty for the root.
 */
export function storageBaseName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/**
 * @param path - Storage path.
 * @returns Its directory; the root is its own parent.
 */
export function storageParentPath(path: string): string {
  const index = path.lastIndexOf("/");
  return index < 0 ? "" : path.slice(0, index);
}

/**
 * Joins paths, skipping empty parts.
 *
 * @param parts - Storage paths.
 * @returns The joined path.
 */
export function joinStoragePath(...parts: readonly string[]): string {
  return parts.filter(part => part !== "").join("/");
}
