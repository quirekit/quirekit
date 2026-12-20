import { storageBaseName } from "@quirekit/storage";
import type { StorageEntry } from "@quirekit/storage";
import { storageErrorFromResponse } from "@quirekit/storage/http";
import type { S3Client } from "./types.js";

/**
 * Throws unless the service accepted a request.
 *
 * @param client - S3 client.
 * @param response - Any response.
 * @param path - Storage path the request was about.
 * @param changes - Whether the request was meant to change the bucket.
 */
export async function assertAccepted(client: S3Client, response: Response, path: string, changes: boolean): Promise<void> {
  if (!response.ok) throw storageErrorFromResponse(response, { path, changes }, (await client.failure(response)).code);
}

/**
 * Describes an object from the response that carried it.
 *
 * @param path - Storage path.
 * @param headers - Response headers.
 * @returns The entry.
 */
export function entryFromHeaders(path: string, headers: Headers): StorageEntry {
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
