import { StorageError, isStorageError, joinStoragePath } from "@quirekit/storage";
import type { StorageConnection, StoragePlugin, StorageVerification } from "@quirekit/storage";
import { probeStorageWrites, storageErrorFromResponse } from "@quirekit/storage/http";
import { webdavFields } from "./fields.js";
import { createWebdavDirectory, moveWebdav, readWebdav, removeWebdav, writeWebdav } from "./operations/index.js";
import { createWebdavClient, findProperties, statWebdav, versionHeader } from "./protocol/index.js";
import type { WebdavClient, WebdavStorageOptions } from "./protocol/index.js";

/** Nutstore answers at most this many entries and documents no way to continue. */
const nutstoreListLimit = 750;

/** Folders tried when the top level takes no files. */
const probedFolders = 3;

/**
 * Finds out how the server treats conditional writes in one folder.
 *
 * @param client - WebDAV client.
 * @param folder - Existing folder; empty for the root.
 * @param signal - Cancels the requests.
 * @returns Demonstrated capabilities.
 */
function probeFolder(client: WebdavClient, folder: string, signal?: AbortSignal): Promise<StorageVerification> {
  const inside = (name: string): string => joinStoragePath(folder, name);
  const put = async (file: string, headers: Record<string, string>): Promise<boolean> => {
    const name = inside(file);
    const response = await client.send({ method: "PUT", path: name, body: "QuireKit connection test", headers, signal });
    if (response.status === 412) return false;
    if (response.ok) return true;
    const refused = [403, 404, 405, 409].includes(response.status);
    throw storageErrorFromResponse(response, { path: name, changes: true }, refused ? "forbidden" : undefined);
  };
  return probeStorageWrites({
    create: name => put(name, { "if-none-match": "*" }),
    replaceWrongVersion: name => put(name, { "if-match": "\"quirekit-never-existed\"" }),
    replaceTogether: async name => {
      const condition = versionHeader(client.address(inside(name)), (await statWebdav(client, inside(name), signal)).version!);
      const results = await Promise.allSettled([1, 2, 3, 4].map(() => put(name, condition)));
      return results.filter(result => result.status === "fulfilled" && result.value).length;
    },
    hasVersion: async name => (await statWebdav(client, inside(name), signal)).version !== undefined,
    remove: name => removeWebdav(client, inside(name), false, signal)
  });
}

/**
 * Finds out how the server treats conditional writes. Nutstore and mounted drives keep only folders at
 * the top level, so a refusal there does not yet mean that nothing can be saved.
 *
 * @param client - WebDAV client.
 * @param signal - Cancels the requests.
 * @returns Demonstrated capabilities.
 */
async function probe(client: WebdavClient, signal?: AbortSignal): Promise<StorageVerification> {
  const root = await probeFolder(client, "", signal);
  if (!root.readOnly) return root;
  const { entries } = await findProperties(client, "", "1", signal);
  for (const { path } of entries.filter(entry => entry.kind === "directory" && entry.path !== "").slice(0, probedFolders)) {
    const found = await probeFolder(client, path, signal).catch((error: unknown) => {
      // One broken mount says nothing about the others.
      if (isStorageError(error, "unexpected")) return root;
      throw error;
    });
    if (!found.readOnly) return found;
  }
  return root;
}

/**
 * Creates the WebDAV storage plugin.
 *
 * @param options - Optional XML parser for servers.
 * @returns Storage plugin.
 */
export function webdavStorage(options: WebdavStorageOptions = {}): StoragePlugin {
  return {
    id: "webdav",
    name: "WebDAV",
    description: {
      en: "For file servers, NAS devices and cloud drives that offer a WebDAV address.",
      "zh-CN": "适用于提供 WebDAV 地址的文件服务器、NAS 和网盘。"
    },
    fields: webdavFields,
    connect: async (request): Promise<StorageConnection> => {
      const client = createWebdavClient(request, options);
      const root = await statWebdav(client, "", request.signal);
      if (root.kind !== "directory") throw new StorageError("invalid-config", "The WebDAV address is a file, not a folder.");
      const verified = request.verify ? await probe(client, request.signal) : request.verified;
      const limited = new URL(client.address("")).hostname.endsWith("jianguoyun.com");
      return {
        capabilities: {
          conditionalWrite: verified?.conditionalWrite ?? "checked",
          move: "atomic",
          directories: "native",
          readOnly: verified?.readOnly ?? false
        },
        list: async (path, { signal } = {}) => {
          const { entries, incomplete } = await findProperties(client, path, "1", signal);
          if (entries.some(entry => entry.path === path && entry.kind === "file")) {
            throw new StorageError("not-found", "The path is not a directory.", { path });
          }
          const children = entries.filter(entry => entry.path !== path);
          return { entries: children, ...(incomplete || (limited && children.length >= nutstoreListLimit - 1) ? { incomplete: true } : {}) };
        },
        stat: (path, { signal } = {}) => statWebdav(client, path, signal),
        read: (path, readOptions) => readWebdav(client, path, readOptions),
        write: (path, data, writeOptions) => writeWebdav(client, path, data, writeOptions, verified?.conditionalWrite === "atomic"),
        createDirectory: (path, { signal } = {}) => createWebdavDirectory(client, path, signal),
        move: (from, to, { signal } = {}) => moveWebdav(client, from, to, signal),
        remove: (path, { recursive = false, signal } = {}) => removeWebdav(client, path, recursive, signal),
        close: async () => {}
      };
    }
  };
}
