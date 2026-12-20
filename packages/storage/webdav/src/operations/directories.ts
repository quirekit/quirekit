import { StorageError, isStorageError, storageParentPath } from "@quirekit/storage";
import type { StorageEntry } from "@quirekit/storage";
import { storageErrorFromResponse } from "@quirekit/storage/http";
import { findProperties, statWebdav } from "../protocol/index.js";
import type { WebdavClient } from "../protocol/index.js";

/**
 * Reads the current entry, treating absence as a normal answer.
 *
 * @param client - WebDAV client.
 * @param path - Storage path.
 * @param signal - Cancels the request.
 * @returns The entry, or null when nothing exists.
 */
export async function findEntry(client: WebdavClient, path: string, signal?: AbortSignal): Promise<StorageEntry | null> {
  try {
    return await statWebdav(client, path, signal);
  } catch (error) {
    if (isStorageError(error, "not-found")) return null;
    throw error;
  }
}

/**
 * Creates a directory and its missing parents.
 *
 * @param client - WebDAV client.
 * @param path - Directory path.
 * @param signal - Cancels the requests.
 */
export async function createWebdavDirectory(client: WebdavClient, path: string, signal?: AbortSignal): Promise<void> {
  if (path === "") return;
  const create = () => client.send({ method: "MKCOL", path, directory: true, signal });
  let response = await create().catch(async (error: unknown) => {
    // Apache refuses even the browser's cross-origin preflight when a file has this name.
    const taken = isStorageError(error, "unreachable") ? await findEntry(client, path, signal).catch(() => null) : null;
    throw taken?.kind === "file" ? new StorageError("already-exists", "A file has this name.", { path, cause: error }) : error;
  });
  if (response.status === 409 || response.status === 404) {
    await createWebdavDirectory(client, storageParentPath(path), signal);
    response = await create();
  }
  if (response.ok) return;
  // A taken name is fine as long as a directory took it. Servers answer 405 here, Apache 400 for a file.
  const existing = response.status === 405 || response.status === 400 ? await findEntry(client, path, signal) : null;
  if (existing?.kind === "directory") return;
  throw storageErrorFromResponse(response, { path, changes: true }, existing === null ? undefined : "already-exists");
}

/**
 * Moves a file or directory in one request that refuses to replace the target.
 *
 * @param client - WebDAV client.
 * @param from - Current path.
 * @param to - New path.
 * @param signal - Cancels the requests.
 */
export async function moveWebdav(client: WebdavClient, from: string, to: string, signal?: AbortSignal): Promise<void> {
  const directory = (await statWebdav(client, from, signal)).kind === "directory";
  const move = () => client.send({
    method: "MOVE", path: from, directory, signal,
    headers: { destination: client.address(to, directory), overwrite: "F" }
  });
  let response = await move();
  // A missing target directory answers 409, or 500 on Apache. Nothing can have moved into it yet.
  const parent = storageParentPath(to);
  if ((response.status === 409 || response.status === 500) && parent !== "" && await findEntry(client, parent, signal) === null) {
    await createWebdavDirectory(client, parent, signal);
    response = await move();
  }
  if (response.status === 412) throw storageErrorFromResponse(response, { path: to, changes: true }, "already-exists");
  // 207 lists members that could not be moved.
  if (!response.ok || response.status === 207) throw storageErrorFromResponse(response, { path: from, changes: true });
}

/**
 * Deletes a file or directory.
 *
 * @param client - WebDAV client.
 * @param path - Storage path.
 * @param recursive - Whether directory content may be deleted.
 * @param signal - Cancels the requests.
 */
export async function removeWebdav(client: WebdavClient, path: string, recursive: boolean, signal?: AbortSignal): Promise<void> {
  const directory = (await statWebdav(client, path, signal)).kind === "directory";
  if (directory && !recursive) {
    const { entries } = await findProperties(client, path, "1", signal);
    if (entries.some(entry => entry.path !== path)) throw new StorageError("not-empty", "The directory has content.", { path });
  }
  const response = await client.send({ method: "DELETE", path, directory, signal });
  if (!response.ok || response.status === 207) throw storageErrorFromResponse(response, { path, changes: true });
}
