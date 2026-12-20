import { v4 } from "uuid";
import type { StorageVerification } from "../contract/index.js";
import { isStorageError } from "../errors.js";

/** Raw requests used to find out whether a server honours conditions. */
export interface StorageProbeTarget {
  /**
   * Creates the file only if it is absent.
   *
   * @param name - File name in the root directory.
   * @returns False when refused because the file exists.
   */
  create(name: string): Promise<boolean>;
  /**
   * Tries to replace the file on the condition that it has a version it never had.
   *
   * @param name - File name in the root directory.
   * @returns False when refused because the version differs.
   */
  replaceWrongVersion(name: string): Promise<boolean>;
  /**
   * @param name - File name in the root directory.
   * @returns Whether the storage reports a version for the file.
   */
  hasVersion(name: string): Promise<boolean>;
  /**
   * Replaces the file several times at once, each time on the condition that it still has its current version.
   *
   * @param name - File name in the root directory.
   * @returns How many replacements were accepted.
   */
  replaceTogether(name: string): Promise<number>;
  /** @param name - File to delete. */
  remove(name: string): Promise<void>;
}

/**
 * Runs one step whose rejection of the condition itself means "not supported".
 *
 * @param step - Conditional request.
 * @returns True when the condition was enforced.
 */
async function refused(step: () => Promise<boolean>): Promise<boolean> {
  try {
    return !(await step());
  } catch (error) {
    if (isStorageError(error, "unsupported")) return false;
    throw error;
  }
}

/**
 * Finds out how a server treats conditional writes, using only a temporary file of its own.
 *
 * @param target - Raw requests of the plugin.
 * @returns Demonstrated capabilities.
 */
export async function probeStorageWrites(target: StorageProbeTarget): Promise<StorageVerification> {
  const name = `quirekit-connection-test-${v4()}.txt`;
  try {
    await target.create(name);
  } catch (error) {
    if (isStorageError(error, "forbidden")) return { conditionalWrite: "none", readOnly: true };
    if (!isStorageError(error, "unsupported")) throw error;
    // The server rejects the condition itself, so no file was created and nothing is enforced.
    return { conditionalWrite: "checked", readOnly: false };
  }
  try {
    if (!await target.hasVersion(name)) return { conditionalWrite: "none", readOnly: false };
    // Some servers compare the version first and store the content later, so two writes can both pass.
    const enforced = await refused(() => target.create(name)) && await refused(() => target.replaceWrongVersion(name))
      && await target.replaceTogether(name) <= 1;
    return { conditionalWrite: enforced ? "atomic" : "checked", readOnly: false };
  } finally {
    await target.remove(name);
  }
}
