import { StorageError, storageBaseName, storageParentPath } from "@quirekit/storage";
import type { StorageEntry, StorageListPage } from "@quirekit/storage";
import { fromBaiduPath, toBaiduPath } from "../api/paths.js";
import type { BaiduItem } from "../types.js";
import { fileCall } from "./context.js";
import type { BaiduContext, BaiduLocated } from "./context.js";

/** Largest page the list endpoint is documented to return. */
const pageSize = 1000;

/**
 * @param item - Item of a listing.
 * @returns The entry and its identifier.
 */
function locate(item: BaiduItem): BaiduLocated {
  const path = fromBaiduPath(item.path);
  const directory = item.isdir === 1;
  const entry: StorageEntry = {
    path, name: item.server_filename || storageBaseName(path), kind: directory ? "directory" : "file",
    ...(directory ? {} : { size: item.size, version: `${item.md5 ?? ""}:${item.server_mtime}:${item.size}` }),
    ...(item.server_mtime ? { modified: item.server_mtime * 1000 } : {})
  };
  return { entry, fsId: item.fs_id };
}

/**
 * @param path - Storage path.
 * @returns A directory entry without identifier.
 */
function virtualDirectory(path: string): BaiduLocated {
  return { entry: { path, name: storageBaseName(path), kind: "directory" } };
}

/**
 * Reads one page of a real directory.
 *
 * @param context - Client and scope.
 * @param path - Directory path.
 * @param start - Offset of the page.
 * @param signal - Cancellation.
 * @returns Items and whether more follow.
 */
async function listItems(context: BaiduContext, path: string, start: number, signal?: AbortSignal): Promise<{ items: BaiduLocated[]; more: boolean }> {
  const answer = await context.client.json<{ list?: BaiduItem[] }>(fileCall("list", {
    dir: toBaiduPath(path), start: String(start), limit: String(pageSize), order: "name"
  }), { path, changes: false, signal });
  const list = answer.list ?? [];
  return { items: list.map(locate), more: list.length >= pageSize };
}

/**
 * Finds a file or directory.
 *
 * @param context - Client and scope.
 * @param path - Storage path.
 * @param signal - Cancellation.
 * @returns The entry, or null when nothing is there.
 */
export async function findBaidu(context: BaiduContext, path: string, signal?: AbortSignal): Promise<BaiduLocated | null> {
  const scope = context.scope();
  const place = path === "" ? "above" : scope.place(path);
  if (place === "outside") return null;
  if (place === "above") return virtualDirectory(path);
  // The parent of an allowed folder may lie outside the authorization, so the folder is proven by listing it.
  if (scope.isRoot(path)) {
    try {
      await listItems(context, path, 0, signal);
      return virtualDirectory(path);
    } catch (error) {
      if (error instanceof StorageError && error.code === "not-found") return null;
      throw error;
    }
  }
  const parent = storageParentPath(path);
  const name = storageBaseName(path);
  for (let start = 0; ; start += pageSize) {
    let page: Awaited<ReturnType<typeof listItems>>;
    try {
      page = await listItems(context, parent, start, signal);
    } catch (error) {
      if (error instanceof StorageError && error.code === "not-found") return null;
      throw error;
    }
    const found = page.items.find(item => item.entry.name === name);
    if (found !== undefined) return found;
    if (!page.more) return null;
  }
}

/**
 * @param context - Client and scope.
 * @param path - Storage path.
 * @param signal - Cancellation.
 * @returns The entry.
 */
export async function statBaidu(context: BaiduContext, path: string, signal?: AbortSignal): Promise<StorageEntry> {
  const found = await findBaidu(context, path, signal);
  if (found === null) throw new StorageError("not-found", "Nothing exists at this path.", { path });
  return found.entry;
}

/**
 * Lists one page of direct children.
 *
 * @param context - Client and scope.
 * @param path - Directory path.
 * @param cursor - Offset of the page from the previous call.
 * @param signal - Cancellation.
 * @returns The page.
 */
export async function listBaidu(context: BaiduContext, path: string, cursor: string | undefined, signal?: AbortSignal): Promise<StorageListPage> {
  const scope = context.scope();
  const place = scope.place(path);
  if (place === "outside") throw new StorageError("not-found", "Nothing exists at this path.", { path });
  if (place === "above") {
    return { entries: scope.children(path).map(name => virtualDirectory(path === "" ? name : `${path}/${name}`).entry) };
  }
  const start = Number(cursor ?? 0);
  const { items, more } = await listItems(context, path, start, signal);
  // An empty answer also comes for files, which are not directories.
  if (items.length === 0 && path !== "" && (await findBaidu(context, path, signal))?.entry.kind !== "directory") {
    throw new StorageError("not-found", "The path is not a directory.", { path });
  }
  return { entries: items.map(item => item.entry), ...(more ? { cursor: String(start + pageSize) } : {}) };
}
