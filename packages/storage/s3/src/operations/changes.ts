import { StorageError } from "@quirekit/storage";
import { assertAccepted, listObjects } from "../protocol/index.js";
import type { S3Client } from "../protocol/index.js";
import { findS3, statS3 } from "./entries.js";

/** Requests sent at the same time while handling a directory. */
const parallelRequests = 6;

/**
 * Runs an action for every key, a few at a time.
 *
 * @param keys - Object keys.
 * @param action - Action for one key.
 */
async function forEachKey(keys: readonly string[], action: (key: string) => Promise<void>): Promise<void> {
  for (let index = 0; index < keys.length; index += parallelRequests) {
    await Promise.all(keys.slice(index, index + parallelRequests).map(action));
  }
}

/**
 * Collects every key below a directory, its own marker included.
 *
 * @param client - S3 client.
 * @param path - Directory path.
 * @param signal - Cancels the requests.
 * @returns Object keys.
 */
async function keysBelow(client: S3Client, path: string, signal?: AbortSignal): Promise<string[]> {
  const keys: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await listObjects(client, { path, recursive: true, cursor, signal });
    keys.push(...page.keys);
    cursor = page.cursor;
  } while (cursor !== undefined);
  return keys;
}

/**
 * Creates a marker object that keeps an empty directory visible.
 *
 * @param client - S3 client.
 * @param path - Directory path.
 * @param signal - Cancels the requests.
 */
export async function createS3Directory(client: S3Client, path: string, signal?: AbortSignal): Promise<void> {
  const existing = await findS3(client, path, signal);
  if (existing?.kind === "directory") return;
  if (existing !== null) throw new StorageError("already-exists", "A file is in the way.", { path });
  const response = await client.send({ method: "PUT", key: `${client.keyOf(path)}/`, path, body: new Blob([]), signal });
  await assertAccepted(client, response, path, true);
}

/**
 * Deletes one object.
 *
 * @param client - S3 client.
 * @param key - Object key.
 * @param path - Storage path for error messages.
 * @param signal - Cancels the request.
 */
export async function deleteObject(client: S3Client, key: string, path: string, signal?: AbortSignal): Promise<void> {
  await assertAccepted(client, await client.send({ method: "DELETE", key, path, signal }), path, true);
}

/**
 * Deletes a file or directory.
 *
 * @param client - S3 client.
 * @param path - Storage path.
 * @param recursive - Whether directory content may be deleted.
 * @param signal - Cancels the requests.
 */
export async function removeS3(client: S3Client, path: string, recursive: boolean, signal?: AbortSignal): Promise<void> {
  if ((await statS3(client, path, signal)).kind === "file") return deleteObject(client, client.keyOf(path), path, signal);
  const keys = await keysBelow(client, path, signal);
  const marker = `${client.keyOf(path)}/`;
  if (!recursive && keys.some(key => key !== marker)) throw new StorageError("not-empty", "The directory has content.", { path });
  await forEachKey(keys, key => deleteObject(client, key, path, signal));
}

/**
 * Copies one object within the bucket.
 *
 * @param client - S3 client.
 * @param from - Source key.
 * @param to - Target key.
 * @param path - Storage path for error messages.
 * @param signal - Cancels the request.
 */
async function copyObject(client: S3Client, from: string, to: string, path: string, signal?: AbortSignal): Promise<void> {
  const response = await client.send({ method: "PUT", key: to, path, signal, headers: { "x-amz-copy-source": client.copySource(from) } });
  await assertAccepted(client, response, path, true);
  // A copy can fail after the status 200 was sent; the body then holds the error.
  const { reason, code } = await client.failure(response);
  if (reason !== undefined) throw new StorageError(code ?? "unexpected", `The service could not copy the object: ${reason}.`, { path });
}

/**
 * Moves a file or directory by copying every object and deleting the originals afterwards.
 *
 * @param client - S3 client.
 * @param from - Current path.
 * @param to - New path.
 * @param signal - Cancels the requests.
 */
export async function moveS3(client: S3Client, from: string, to: string, signal?: AbortSignal): Promise<void> {
  const source = await statS3(client, from, signal);
  if (await findS3(client, to, signal) !== null) throw new StorageError("already-exists", "The target exists.", { path: to });
  const [fromKey, toKey] = [client.keyOf(from), client.keyOf(to)];
  const keys = source.kind === "file" ? [fromKey] : await keysBelow(client, from, signal);
  await forEachKey(keys, key => copyObject(client, key, toKey + key.slice(fromKey.length), from, signal));
  if (source.kind === "file") {
    const current = await findS3(client, from, signal);
    if (current?.version !== source.version) {
      throw new StorageError("conflict", "The file changed while it was being moved. Both copies were kept.", { path: from, current });
    }
  }
  await forEachKey(keys, key => deleteObject(client, key, from, signal));
}
