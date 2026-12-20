import { StorageError, isStorageError } from "@quirekit/storage";
import type { StorageConnection, StorageEntry, StorageWriteCondition } from "@quirekit/storage";

/** What saving at a path would do. */
export interface StorageSaveTarget {
  /** File that would be replaced. */
  readonly entry?: StorageEntry;
  /** Condition that fails when the situation changes before the write. */
  readonly condition: StorageWriteCondition;
}

/**
 * Adds the host's preferred extension to names without an accepted one.
 *
 * @param name - Entered name.
 * @param accept - Accepted extensions, preferred first.
 * @returns Complete file name.
 */
export function completeFileName(name: string, accept: readonly string[]): string {
  const trimmed = name.trim();
  const complete = accept.length === 0 || accept.some(extension => trimmed.toLowerCase().endsWith(extension.toLowerCase()));
  return complete || trimmed === "" ? trimmed : `${trimmed}${accept[0]}`;
}

/**
 * Looks at the place a file would be saved to.
 *
 * @param connection - Open storage.
 * @param path - File path.
 * @returns Existing file, if any, and the matching write condition.
 */
export async function inspectSaveTarget(connection: StorageConnection, path: string): Promise<StorageSaveTarget> {
  try {
    const entry = await connection.stat(path);
    if (entry.kind === "directory") throw new StorageError("already-exists", "A directory has this name.", { path });
    // Without versions the user's confirmation is the only protection there is.
    return { entry, condition: connection.capabilities.conditionalWrite === "none" || entry.version === undefined
      ? { type: "overwrite" } : { type: "unchanged", version: entry.version } };
  } catch (error) {
    if (isStorageError(error, "not-found")) return { condition: { type: "absent" } };
    throw error;
  }
}
