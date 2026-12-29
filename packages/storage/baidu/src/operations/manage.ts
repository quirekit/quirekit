import { StorageError, storageBaseName, storageParentPath } from "@quirekit/storage";
import { baiduError } from "../api/errors.js";
import { toBaiduPath } from "../api/paths.js";
import { fileCall } from "./context.js";
import type { BaiduContext } from "./context.js";
import { findBaidu, listBaidu } from "./entries.js";

/**
 * Runs one file manager operation synchronously and reports the error of its item.
 *
 * @param context - Client and scope.
 * @param opera - Operation name.
 * @param path - Storage path for error reports.
 * @param filelist - Items in the shape the operation expects.
 * @param signal - Cancellation.
 */
async function manage(context: BaiduContext, opera: "move" | "delete", path: string, filelist: unknown, signal?: AbortSignal): Promise<void> {
  const answer = await context.client.json<{ info?: { errno?: number }[] }>(fileCall("filemanager", { opera }), {
    method: "POST", path, changes: true, signal,
    body: new URLSearchParams({ async: "0", ondup: "fail", filelist: JSON.stringify(filelist) })
  });
  const failed = answer.info?.find(item => (item.errno ?? 0) !== 0);
  if (failed !== undefined) throw baiduError(failed.errno!, { path, changes: true });
}

/**
 * Creates a directory and its missing parents.
 *
 * @param context - Client and scope.
 * @param path - Directory path.
 * @param signal - Cancellation.
 */
export async function createBaiduDirectory(context: BaiduContext, path: string, signal?: AbortSignal): Promise<void> {
  const place = context.scope().place(path);
  if (path === "" || place === "above") return;
  if (place === "outside") throw new StorageError("forbidden", "The path is outside the authorized folders.", { path });
  const found = await findBaidu(context, path, signal);
  if (found?.entry.kind === "directory") return;
  if (found !== null) throw new StorageError("already-exists", "A file exists at this path.", { path, current: found.entry });
  if (!context.scope().isRoot(path)) await createBaiduDirectory(context, storageParentPath(path), signal);
  try {
    await context.client.json(fileCall("create"), {
      method: "POST", path, changes: true, signal, body: new URLSearchParams({ path: toBaiduPath(path), isdir: "1", rtype: "0" })
    });
  } catch (error) {
    if (!(error instanceof StorageError && error.code === "already-exists")) throw error;
    if ((await findBaidu(context, path, signal))?.entry.kind !== "directory") throw error;
  }
}

/**
 * Moves without replacing the target.
 *
 * @param context - Client and scope.
 * @param from - Current path.
 * @param to - New path.
 * @param signal - Cancellation.
 */
export async function moveBaidu(context: BaiduContext, from: string, to: string, signal?: AbortSignal): Promise<void> {
  const scope = context.scope();
  if (scope.place(from) !== "inside" || scope.isRoot(from) || scope.place(to) !== "inside") {
    throw new StorageError("forbidden", "Only content of the authorized folders can be moved.", { path: from });
  }
  if (await findBaidu(context, from, signal) === null) throw new StorageError("not-found", "Nothing exists at this path.", { path: from });
  const current = await findBaidu(context, to, signal);
  if (current !== null) throw new StorageError("already-exists", "Something already exists at the target.", { path: to, current: current.entry });
  const parent = storageParentPath(to);
  await createBaiduDirectory(context, parent, signal);
  await manage(context, "move", from, [{ path: toBaiduPath(from), dest: toBaiduPath(parent), newname: storageBaseName(to), ondup: "fail" }], signal);
}

/**
 * Deletes a file, or a directory when it is empty or `recursive` is set.
 *
 * @param context - Client and scope.
 * @param path - Path to delete.
 * @param recursive - Whether directory content may go too.
 * @param signal - Cancellation.
 */
export async function removeBaidu(context: BaiduContext, path: string, recursive: boolean, signal?: AbortSignal): Promise<void> {
  const found = await findBaidu(context, path, signal);
  if (found === null) throw new StorageError("not-found", "Nothing exists at this path.", { path });
  if (found.fsId === undefined) throw new StorageError("forbidden", "Authorized folders and the folders above them cannot be deleted here.", { path });
  if (found.entry.kind === "directory" && !recursive && (await listBaidu(context, path, undefined, signal)).entries.length > 0) {
    throw new StorageError("not-empty", "The directory still has content.", { path });
  }
  await manage(context, "delete", path, [toBaiduPath(path)], signal);
}
