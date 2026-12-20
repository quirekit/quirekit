import { StorageError, storageBaseName } from "@quirekit/storage";
import type { StorageFile, StorageReadOptions, StorageWriteCondition, StorageWriteOptions, StorageWriteResult } from "@quirekit/storage";
import { createStorageFile, storageErrorFromResponse } from "@quirekit/storage/http";
import { assertAccepted, entryFromHeaders } from "../protocol/index.js";
import type { S3Client } from "../protocol/index.js";
import { findS3 } from "./entries.js";

/**
 * Opens a file with the version that belongs to exactly this content.
 *
 * @param client - S3 client.
 * @param path - File path.
 * @param options - Progress and cancellation.
 * @returns The file.
 */
export async function readS3(client: S3Client, path: string, options: StorageReadOptions = {}): Promise<StorageFile> {
  const response = await client.send({ method: "GET", key: client.keyOf(path), path, signal: options.signal });
  await assertAccepted(client, response, path, false);
  return createStorageFile(response.body ?? new Blob([]).stream(), entryFromHeaders(path, response.headers), options);
}

/**
 * Compares the condition with the current object.
 *
 * @param client - S3 client.
 * @param path - File path.
 * @param condition - What the caller expects.
 * @param signal - Cancels the requests.
 */
async function assertCurrent(client: S3Client, path: string, condition: StorageWriteCondition, signal?: AbortSignal): Promise<void> {
  const current = await findS3(client, path, signal);
  if (condition.type === "absent" && current !== null) throw new StorageError("already-exists", "Something already exists at this path.", { path, current });
  if (condition.type === "unchanged" && current?.version !== condition.version) {
    throw new StorageError("conflict", "The object changed.", { path, current });
  }
}

/**
 * Writes a whole object under the caller's condition.
 *
 * @param client - S3 client.
 * @param path - File path.
 * @param source - New content.
 * @param options - Condition, MIME type and cancellation.
 * @param atomic - Whether the service was shown to enforce conditions, which makes a check beforehand unnecessary.
 * @returns The written file and its protection.
 */
export async function writeS3(
  client: S3Client, path: string, source: Uint8Array | Blob, options: StorageWriteOptions, atomic: boolean
): Promise<StorageWriteResult> {
  const { condition, signal } = options;
  const data = source instanceof Blob ? source : new Blob([source as Uint8Array<ArrayBuffer>]);
  const put = (conditional: boolean): Promise<Response> => client.send({
    method: "PUT", key: client.keyOf(path), path, body: data, signal,
    headers: {
      "content-type": options.contentType ?? (data.type || "application/octet-stream"),
      ...(conditional && condition.type === "absent" ? { "if-none-match": "*" } : {}),
      ...(conditional && condition.type === "unchanged" ? { "if-match": condition.version! } : {})
    }
  });
  // Phase 1: unless the service is known to enforce conditions, compare right before the write.
  if (!atomic && condition.type !== "overwrite") await assertCurrent(client, path, condition, signal);

  // Phase 2: the service compares again while storing the object.
  let guarantee: StorageWriteResult["guarantee"] = condition.type === "overwrite" ? "none" : atomic ? "atomic" : "checked";
  let response = await put(true);
  if (condition.type !== "overwrite" && [400, 404, 409, 412, 501].includes(response.status)) {
    const { code } = await client.failure(response.clone());
    if (response.status !== 400 || code === "unsupported") {
      await assertCurrent(client, path, condition, signal);
      // Nothing changed, so either another request was in flight or the service rejects the condition itself.
      const unsupported = code === "unsupported" || response.status === 501;
      if (unsupported) guarantee = "checked";
      response = await put(!unsupported);
      if (response.status === 412 || response.status === 409) throw storageErrorFromResponse(response, { path, changes: false }, "conflict");
    }
  }
  await assertAccepted(client, response, path, true);
  const version = response.headers.get("etag");
  return {
    entry: { path, name: storageBaseName(path), kind: "file", size: data.size, ...(version === null ? {} : { version }) },
    guarantee
  };
}
