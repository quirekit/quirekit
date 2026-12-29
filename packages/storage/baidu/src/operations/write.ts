import { md5 } from "@noble/hashes/legacy.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { StorageError } from "@quirekit/storage";
import type { StorageWriteOptions, StorageWriteResult } from "@quirekit/storage";
import { toBaiduPath } from "../api/paths.js";
import { fileCall } from "./context.js";
import type { BaiduContext } from "./context.js";
import { findBaidu } from "./entries.js";

/** Block size every account accepts; members may use larger ones. */
const blockSize = 4 * 1024 * 1024;

/** Upload host used when the Netdisk does not name one. */
const fallbackUploadHost = "https://d.pcs.baidu.com";

/**
 * Checks the condition right before the upload.
 *
 * @param context - Client and scope.
 * @param path - File path.
 * @param options - Condition and cancellation.
 */
async function assertCondition(context: BaiduContext, path: string, options: StorageWriteOptions): Promise<void> {
  const { condition, signal } = options;
  const found = await findBaidu(context, path, signal);
  const current = found?.entry ?? null;
  if (current?.kind === "directory") throw new StorageError("already-exists", "A directory exists at this path.", { path, current });
  if (condition.type === "absent" && current !== null) throw new StorageError("already-exists", "Something already exists at this path.", { path, current });
  if (condition.type === "unchanged" && (current === null || current.version !== condition.version)) {
    throw new StorageError("conflict", "The file changed on Baidu Netdisk.", { path, current });
  }
}

/**
 * @param bytes - Whole content.
 * @returns Blocks in upload order; an empty file is one empty block.
 */
function splitBlocks(bytes: Uint8Array): Uint8Array[] {
  const blocks: Uint8Array[] = [];
  for (let offset = 0; offset < bytes.byteLength; offset += blockSize) blocks.push(bytes.subarray(offset, offset + blockSize));
  return blocks.length === 0 ? [bytes] : blocks;
}

/**
 * Writes a whole file in the three documented steps: announce the blocks, upload them, then create the file.
 *
 * @param context - Client and scope.
 * @param path - File path.
 * @param source - New content.
 * @param options - Condition and cancellation.
 * @returns The written file as listed afterwards.
 */
export async function writeBaidu(context: BaiduContext, path: string, source: Uint8Array | Blob, options: StorageWriteOptions): Promise<StorageWriteResult> {
  const { condition, signal } = options;
  if (context.scope().place(path) !== "inside") throw new StorageError("forbidden", "The path is outside the authorized folders.", { path });
  // Phase 1: Baidu cannot compare versions itself, so the check runs just before; creating relies on rtype 0.
  if (condition.type !== "overwrite") await assertCondition(context, path, options);

  // Phase 2: announce the blocks by their MD5, which the Netdisk requires before accepting them.
  const bytes = source instanceof Blob ? new Uint8Array(await source.arrayBuffer()) : source;
  const blocks = splitBlocks(bytes);
  const blockList = JSON.stringify(blocks.map(block => bytesToHex(md5(block))));
  const target = toBaiduPath(path);
  const rtype = condition.type === "absent" ? "0" : "3";
  const announced = await context.client.json<{ uploadid?: string; block_list?: number[] }>(fileCall("precreate"), {
    method: "POST", path, changes: true, signal,
    body: new URLSearchParams({ path: target, size: String(bytes.byteLength), isdir: "0", autoinit: "1", block_list: blockList, ...(rtype === "3" ? { rtype } : {}) })
  });
  if (announced.uploadid === undefined) throw new StorageError("unexpected", "Baidu Netdisk returned no upload identifier.", { path });
  const uploadid = announced.uploadid;

  // Phase 3: upload the requested blocks to the host the Netdisk assigns.
  const located = await context.client.json<{ servers?: { server?: string }[] }>(`https://d.pcs.baidu.com/rest/2.0/pcs/file?${new URLSearchParams({
    method: "locateupload", appid: "250528", path: target, uploadid, upload_version: "2.0"
  })}`, { path, changes: false, signal }).catch(() => ({ servers: [] }));
  const host = located.servers?.find(server => server.server?.startsWith("https://"))?.server ?? fallbackUploadHost;
  const wanted = announced.block_list?.length ? announced.block_list : [0];
  for (const index of wanted) {
    const form = new FormData();
    form.append("file", new Blob([blocks[index] as Uint8Array<ArrayBuffer>]), "blob");
    await context.client.json(`${host}/rest/2.0/pcs/superfile2?${new URLSearchParams({
      method: "upload", type: "tmpfile", path: target, uploadid, partseq: String(index)
    })}`, { method: "POST", body: form, path, changes: true, signal });
  }

  // Phase 4: join the blocks; rtype 0 refuses an existing file, rtype 3 replaces it.
  try {
    await context.client.json(fileCall("create"), {
      method: "POST", path, changes: true, signal,
      body: new URLSearchParams({ path: target, size: String(bytes.byteLength), isdir: "0", rtype, uploadid, block_list: blockList })
    });
  } catch (error) {
    if (error instanceof StorageError && error.code === "already-exists") {
      throw new StorageError("already-exists", "Something was created at this path meanwhile.", { path, current: (await findBaidu(context, path, signal))?.entry ?? null });
    }
    throw error;
  }
  const written = await findBaidu(context, path, signal);
  if (written === null) throw new StorageError("unexpected", "The written file is not listed.", { path, outcomeUnknown: true });
  return { entry: written.entry, guarantee: condition.type === "overwrite" ? "none" : "checked" };
}
