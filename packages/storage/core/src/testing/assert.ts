import type { StorageConnection, StorageEntry } from "../contract/index.js";
import { isStorageError } from "../errors.js";
import type { StorageError, StorageErrorCode } from "../errors.js";

/**
 * Compares values by their JSON form, so the cases run without a test framework.
 *
 * @param actual - Observed value.
 * @param expected - Required value.
 * @param message - What was being checked.
 */
export function expectEqual(actual: unknown, expected: unknown, message: string): void {
  const [left, right] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (left !== right) throw new Error(`${message}: expected ${right}, received ${left}`);
}

/**
 * Requires an operation to fail with one code.
 *
 * @param operation - Operation that must fail.
 * @param code - Required code.
 * @returns The error for further checks.
 */
export async function expectFailure(operation: Promise<unknown>, code: StorageErrorCode): Promise<StorageError> {
  try {
    await operation;
  } catch (error) {
    if (isStorageError(error, code)) return error;
    throw new Error(`expected "${code}", received ${String(isStorageError(error) ? error.code : error)}`, { cause: error });
  }
  throw new Error(`expected "${code}", but the operation succeeded`);
}

/**
 * @param text - Text to encode.
 * @returns UTF-8 bytes.
 */
export function encodeText(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/**
 * @param connection - Storage.
 * @param path - File path.
 * @returns File content as text.
 */
export async function readText(connection: StorageConnection, path: string): Promise<string> {
  return new TextDecoder().decode(await (await connection.read(path)).bytes());
}

/**
 * Creates a file that must not exist yet.
 *
 * @param connection - Storage.
 * @param path - File path.
 * @param text - Content.
 * @returns The written file.
 */
export async function createText(connection: StorageConnection, path: string, text: string): Promise<StorageEntry> {
  return (await connection.write(path, encodeText(text), { condition: { type: "absent" } })).entry;
}

/**
 * Reads every page of a directory.
 *
 * @param connection - Storage.
 * @param path - Directory path.
 * @returns Children sorted by path.
 */
export async function listAll(connection: StorageConnection, path: string): Promise<StorageEntry[]> {
  const entries: StorageEntry[] = [];
  let cursor: string | undefined;
  do {
    const page = await connection.list(path, cursor === undefined ? {} : { cursor });
    entries.push(...page.entries);
    cursor = page.cursor;
  } while (cursor !== undefined);
  return entries.sort((left, right) => left.path < right.path ? -1 : 1);
}
