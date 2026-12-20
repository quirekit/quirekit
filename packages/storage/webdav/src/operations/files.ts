import { StorageError, storageBaseName, storageParentPath } from "@quirekit/storage";
import type {
  StorageEntry, StorageFile, StorageReadOptions, StorageWriteCondition, StorageWriteOptions, StorageWriteResult
} from "@quirekit/storage";
import { createStorageFile, storageContentEquals, storageErrorFromResponse } from "@quirekit/storage/http";
import { sameVersion, versionHeader } from "../protocol/index.js";
import type { WebdavClient } from "../protocol/index.js";
import { createWebdavDirectory, findEntry } from "./directories.js";

/**
 * Describes a file from the response that carried its content.
 *
 * @param path - File path.
 * @param headers - Response headers.
 * @returns The entry.
 */
function entryFromHeaders(path: string, headers: Headers): StorageEntry {
  const size = headers.get("content-encoding") === null ? headers.get("content-length") : null;
  const modified = Date.parse(headers.get("last-modified") ?? "");
  const version = headers.get("etag");
  return {
    path, name: storageBaseName(path), kind: "file",
    ...(size === null ? {} : { size: Number(size) }),
    ...(Number.isNaN(modified) ? {} : { modified }),
    ...(version === null ? {} : { version })
  };
}

/**
 * Opens a file. Content and version come from one response, so they always belong together.
 *
 * @param client - WebDAV client.
 * @param path - File path.
 * @param options - Progress and cancellation.
 * @returns The file.
 */
export async function readWebdav(client: WebdavClient, path: string, options: StorageReadOptions = {}): Promise<StorageFile> {
  const response = await client.send({ method: "GET", path, signal: options.signal });
  if (!response.ok) throw storageErrorFromResponse(response, { path, changes: false });
  return createStorageFile(response.body ?? new Blob([]).stream(), entryFromHeaders(path, response.headers), options);
}

/**
 * Finds the version of content that was just written by a server that did not report it. The file is
 * read back, because a version fetched on its own could already belong to someone else's content.
 *
 * @param client - WebDAV client.
 * @param path - File path.
 * @param data - Written content.
 * @param signal - Cancels the request.
 * @returns The entry, without a version if the file is already different.
 */
async function confirmWritten(client: WebdavClient, path: string, data: Blob, signal?: AbortSignal): Promise<StorageEntry> {
  const unversioned: StorageEntry = { path, name: storageBaseName(path), kind: "file", size: data.size };
  try {
    const file = await readWebdav(client, path, signal === undefined ? {} : { signal });
    return await storageContentEquals(data, await file.bytes()) ? { ...file.entry, size: data.size } : unversioned;
  } catch {
    // The write itself succeeded; the missing version only makes the next save ask first.
    return unversioned;
  }
}

/**
 * Compares the condition with the current file before writing.
 *
 * @param client - WebDAV client.
 * @param path - File path.
 * @param condition - What the caller expects.
 * @param signal - Cancels the request.
 */
async function assertCurrent(client: WebdavClient, path: string, condition: StorageWriteCondition, signal?: AbortSignal): Promise<void> {
  const current = await findEntry(client, path, signal);
  if (condition.type === "absent" && current !== null) throw new StorageError("already-exists", "Something already exists at this path.", { path, current });
  if (condition.type === "unchanged" && !sameVersion(current?.version, condition.version)) {
    throw new StorageError("conflict", "The file changed on the server.", { path, current });
  }
}

/**
 * Writes a whole file under the caller's condition.
 *
 * @param client - WebDAV client.
 * @param path - File path.
 * @param source - New content.
 * @param options - Condition, MIME type and cancellation.
 * @param atomic - Whether the server was shown to enforce conditions, which makes a check beforehand unnecessary.
 * @returns The written file and its protection.
 */
export async function writeWebdav(
  client: WebdavClient, path: string, source: Uint8Array | Blob, options: StorageWriteOptions, atomic: boolean
): Promise<StorageWriteResult> {
  const { condition, signal } = options;
  const data = source instanceof Blob ? source : new Blob([source as Uint8Array<ArrayBuffer>]);
  const put = (conditional: boolean): Promise<Response> => {
    const headers: Record<string, string> = { "content-type": options.contentType ?? (data.type || "application/octet-stream") };
    if (conditional && condition.type === "absent") headers["if-none-match"] = "*";
    if (conditional && condition.type === "unchanged") Object.assign(headers, versionHeader(client.address(path), condition.version!));
    return client.send({ method: "PUT", path, body: data, headers, signal });
  };
  // Phase 1: unless the server is known to enforce conditions, compare right before the write.
  if (!atomic && condition.type !== "overwrite") await assertCurrent(client, path, condition, signal);

  // Phase 2: always send the condition; even a server that enforces it loosely narrows the gap.
  let guarantee: StorageWriteResult["guarantee"] = condition.type === "overwrite" ? "none" : atomic ? "atomic" : "checked";
  let response = await put(true);
  if ((response.status === 409 || response.status === 404) && condition.type !== "unchanged") {
    await createWebdavDirectory(client, storageParentPath(path), signal);
    response = await put(true);
  }
  if (condition.type !== "overwrite" && [400, 404, 409, 412, 501].includes(response.status)) {
    await assertCurrent(client, path, condition, signal);
    // The file is as expected: this server rejects the condition itself, so the check just made has to do.
    guarantee = "checked";
    response = await put(false);
  }
  // The folder exists by now, so "not found" and "conflict" mean that it takes no files.
  const refusal = response.status === 405 ? "already-exists" : response.status === 404 || response.status === 409 ? "forbidden" : undefined;
  if (!response.ok) throw storageErrorFromResponse(response, { path, changes: true }, refusal);

  // Phase 3: learn the version of exactly the content that was written.
  const version = response.headers.get("etag");
  const entry: StorageEntry = version !== null
    ? { path, name: storageBaseName(path), kind: "file", size: data.size, version }
    : await confirmWritten(client, path, data, signal);
  return { entry, guarantee };
}
