import { StorageError, isStorageError, storageBaseName } from "@quirekit/storage";
import type { StorageEntry, StorageListOptions, StorageListPage } from "@quirekit/storage";
import { assertAccepted, entryFromHeaders, listObjects } from "../protocol/index.js";
import type { S3Client } from "../protocol/index.js";

/**
 * Reads the current state of a path. A name without an object is a directory when objects exist below it.
 *
 * @param client - S3 client.
 * @param path - Storage path.
 * @param signal - Cancels the requests.
 * @returns The entry.
 */
export async function statS3(client: S3Client, path: string, signal?: AbortSignal): Promise<StorageEntry> {
  if (path !== "") {
    const response = await client.send({ method: "HEAD", key: client.keyOf(path), path, signal });
    if (response.ok) return entryFromHeaders(path, response.headers);
    if (response.status !== 404) await assertAccepted(client, response, path, false);
  }
  const { keys } = await listObjects(client, { path, recursive: true, limit: 1, signal });
  if (keys.length === 0 && path !== "") throw new StorageError("not-found", "Nothing exists at this path.", { path });
  return { path, name: storageBaseName(path), kind: "directory" };
}

/**
 * Reads the current entry, treating absence as a normal answer.
 *
 * @param client - S3 client.
 * @param path - Storage path.
 * @param signal - Cancels the requests.
 * @returns The entry, or null when nothing exists.
 */
export async function findS3(client: S3Client, path: string, signal?: AbortSignal): Promise<StorageEntry | null> {
  try {
    return await statS3(client, path, signal);
  } catch (error) {
    if (isStorageError(error, "not-found")) return null;
    throw error;
  }
}

/**
 * Lists the direct children of a directory.
 *
 * @param client - S3 client.
 * @param path - Directory path.
 * @param options - Paging and cancellation.
 * @returns One page.
 */
export async function listS3(client: S3Client, path: string, options: StorageListOptions = {}): Promise<StorageListPage> {
  const page = await listObjects(client, { path, cursor: options.cursor, signal: options.signal });
  if (path !== "" && options.cursor === undefined && page.keys.length === 0 && page.entries.length === 0) {
    throw new StorageError("not-found", "The directory does not exist.", { path });
  }
  return { entries: page.entries, ...(page.cursor === undefined ? {} : { cursor: page.cursor }) };
}
