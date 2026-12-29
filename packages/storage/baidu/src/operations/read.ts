import { StorageError } from "@quirekit/storage";
import type { StorageFile, StorageReadOptions } from "@quirekit/storage";
import { createStorageFile } from "@quirekit/storage/http";
import type { BaiduContext } from "./context.js";
import { findBaidu } from "./entries.js";

/** Endpoint that returns download addresses by file identifier. */
const metadataEndpoint = "https://pan.baidu.com/rest/2.0/xpan/multimedia";

/**
 * Reads a file through its short-lived download address.
 *
 * @param context - Client and scope.
 * @param path - File path.
 * @param options - Progress and cancellation.
 * @returns The file.
 */
export async function readBaidu(context: BaiduContext, path: string, options: StorageReadOptions = {}): Promise<StorageFile> {
  const { signal } = options;
  const found = await findBaidu(context, path, signal);
  if (found === null || found.entry.kind !== "file" || found.fsId === undefined) {
    throw new StorageError("not-found", found === null ? "Nothing exists at this path." : "The path is a directory.", { path });
  }
  // Phase 1: the address is valid for hours only, so it is fetched for every read and never stored.
  const query = new URLSearchParams({ method: "filemetas", fsids: JSON.stringify([found.fsId]), dlink: "1" });
  const { list } = await context.client.json<{ list?: { dlink?: string }[] }>(`${metadataEndpoint}?${query}`, { path, changes: false, signal });
  const address = list?.[0]?.dlink;
  if (address === undefined) throw new StorageError("not-found", "The file has no download address.", { path });
  // Phase 2: the relay adds the client identification the download servers require.
  const response = await context.client.download(address, { path, changes: false, signal });
  return createStorageFile(response.body ?? new Blob([]).stream(), found.entry, options);
}
