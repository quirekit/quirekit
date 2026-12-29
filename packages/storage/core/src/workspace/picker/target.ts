import { StorageError, assertStoragePath, isStorageError, joinStoragePath } from "../../index.js";
import type { StorageConnection, StorageConnectionRecord, StorageEntry, StorageWriteCondition } from "../../index.js";
import type { StorageWorkspace } from "../connections/types.js";
import type { StorageSelection } from "./types.js";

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

/** File name and folder the user wants to save to. */
export interface StorageSaveRequest {
  /** Connections of the product. */
  readonly workspace: StorageWorkspace;
  /** Connection to save in. */
  readonly record: StorageConnectionRecord;
  /** Folder path. */
  readonly folder: string;
  /** Entered file name. */
  readonly name: string;
  /** Accepted extensions, preferred first. */
  readonly accept: readonly string[];
  /** Cancels the check. */
  readonly signal: AbortSignal;
}

/**
 * Checks the entered name and what saving under it would replace.
 *
 * @param request - Folder and name.
 * @returns Selection; its `entry` is a file the user still has to agree to replace.
 */
export async function selectSaveTarget({ workspace, record, folder, name, accept, signal }: StorageSaveRequest): Promise<StorageSelection> {
  const complete = completeFileName(name, accept);
  if (complete.includes("/")) throw new StorageError("invalid-path", "A file name cannot contain a slash.");
  const path = assertStoragePath(joinStoragePath(folder, complete), false);
  return { record, path, ...await inspectSaveTarget(await workspace.open(record.id, { interactive: true, signal }), path) };
}
