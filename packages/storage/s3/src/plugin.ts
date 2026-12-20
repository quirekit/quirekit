import { StorageError } from "@quirekit/storage";
import type { StorageConnection, StoragePlugin, StorageVerification } from "@quirekit/storage";
import { probeStorageWrites, storageErrorFromResponse } from "@quirekit/storage/http";
import { s3Fields } from "./fields.js";
import { createS3Directory, deleteObject, listS3, moveS3, readS3, removeS3, statS3, writeS3 } from "./operations/index.js";
import { createS3Client, listObjects } from "./protocol/index.js";
import type { S3Client, S3StorageOptions } from "./protocol/index.js";

/** Largest object one PUT request can create. */
const maxObjectSize = 5 * 1024 ** 3;

/**
 * Finds out how the service treats conditional writes.
 *
 * @param client - S3 client.
 * @param signal - Cancels the requests.
 * @returns Demonstrated capabilities.
 */
function probe(client: S3Client, signal?: AbortSignal): Promise<StorageVerification> {
  const put = async (name: string, headers: Record<string, string>): Promise<boolean> => {
    const response = await client.send({
      method: "PUT", key: client.keyOf(name), path: name, body: new Blob(["QuireKit connection test"]), headers, signal
    });
    if (response.status === 412) return false;
    if (response.ok) return true;
    throw storageErrorFromResponse(response, { path: name, changes: true }, (await client.failure(response)).code);
  };
  return probeStorageWrites({
    create: name => put(name, { "if-none-match": "*" }),
    replaceWrongVersion: name => put(name, { "if-match": "\"00000000000000000000000000000000\"" }),
    replaceTogether: async name => {
      // Identical content would keep the same ETag, so every attempt writes something different.
      const version = (await statS3(client, name, signal)).version!;
      const results = await Promise.allSettled([1, 2, 3, 4].map(attempt => client.send({
        method: "PUT", key: client.keyOf(name), path: name, body: new Blob([`QuireKit connection test ${attempt}`]), headers: { "if-match": version }, signal
      })));
      return results.filter(result => result.status === "fulfilled" && result.value.ok).length;
    },
    hasVersion: async name => {
      if ((await statS3(client, name, signal)).version !== undefined) return true;
      const listed = (await listObjects(client, { path: "", signal })).entries.find(entry => entry.path === name);
      if (listed?.version === undefined) return false;
      throw new StorageError("invalid-config", "The bucket's cross-origin rules must expose the ETag header.");
    },
    remove: name => deleteObject(client, client.keyOf(name), name, signal)
  });
}

/**
 * Creates the plugin for Amazon S3 and compatible services.
 *
 * @param options - Optional XML parser for servers.
 * @returns Storage plugin.
 */
export function s3Storage(options: S3StorageOptions = {}): StoragePlugin {
  return {
    id: "s3",
    name: { en: "S3-compatible storage", "zh-CN": "S3 兼容存储" },
    description: {
      en: "For Amazon S3 and object storage with the same interface.",
      "zh-CN": "适用于 Amazon S3 以及采用相同接口的对象存储。"
    },
    fields: s3Fields,
    connect: async (request): Promise<StorageConnection> => {
      const client = createS3Client(request, options);
      await statS3(client, "", request.signal);
      const verified = request.verify ? await probe(client, request.signal) : request.verified;
      const atomic = verified?.conditionalWrite === "atomic";
      return {
        capabilities: {
          conditionalWrite: verified?.conditionalWrite ?? "checked",
          move: "copy",
          directories: "virtual",
          readOnly: verified?.readOnly ?? false,
          maxFileSize: maxObjectSize
        },
        list: (path, listOptions) => listS3(client, path, listOptions),
        stat: (path, { signal } = {}) => statS3(client, path, signal),
        read: (path, readOptions) => readS3(client, path, readOptions),
        write: (path, data, writeOptions) => writeS3(client, path, data, writeOptions, atomic),
        createDirectory: (path, { signal } = {}) => createS3Directory(client, path, signal),
        move: (from, to, { signal } = {}) => moveS3(client, from, to, signal),
        remove: (path, { recursive = false, signal } = {}) => removeS3(client, path, recursive, signal),
        close: async () => {}
      };
    }
  };
}
