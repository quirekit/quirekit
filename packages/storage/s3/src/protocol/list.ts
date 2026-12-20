import { storageBaseName } from "@quirekit/storage";
import type { StorageEntry } from "@quirekit/storage";
import { xmlChildren, xmlText } from "@quirekit/storage/http";
import { assertAccepted } from "./answers.js";
import type { S3Client } from "./types.js";

/** One page of keys. */
export interface S3ObjectPage {
  /** Object keys, directory markers included. */
  readonly keys: readonly string[];
  /** Objects as files and common prefixes as directories, markers left out. */
  readonly entries: readonly StorageEntry[];
  /** Token of the next page. */
  readonly cursor?: string;
}

/** Selection of {@link listObjects}. */
export interface S3ListOptions {
  /** Storage path of the directory. */
  readonly path: string;
  /** Whether to include everything below instead of direct children only. */
  readonly recursive?: boolean;
  /** Largest number of keys. */
  readonly limit?: number;
  /** Token of the previous page. */
  readonly cursor?: string | undefined;
  /** Cancels the request. */
  readonly signal?: AbortSignal | undefined;
}

/**
 * Lists objects below a directory.
 *
 * @param client - S3 client.
 * @param options - Directory, depth and paging.
 * @returns One page.
 */
export async function listObjects(client: S3Client, options: S3ListOptions): Promise<S3ObjectPage> {
  const { path, recursive = false, limit, cursor, signal } = options;
  const directory = client.keyOf(path);
  const response = await client.send({
    method: "GET", key: "", path, signal,
    query: {
      "list-type": "2", "encoding-type": "url", prefix: directory === "" ? "" : `${directory}/`,
      ...(recursive ? {} : { delimiter: "/" }),
      ...(limit === undefined ? {} : { "max-keys": String(limit) }),
      ...(cursor === undefined ? {} : { "continuation-token": cursor })
    }
  });
  await assertAccepted(client, response, path, false);
  const result = client.parseXml(await response.text()).documentElement;
  // Some services ignore `encoding-type` and then also leave the element out.
  const encoded = xmlText(result, "EncodingType") === "url";
  const decode = (value: string): string => encoded ? decodeURIComponent(value.replaceAll("+", " ")) : value;
  const objects = xmlChildren(result, "Contents").map(element => ({ element, key: decode(xmlText(element, "Key") ?? "") }));

  const directories = xmlChildren(result, "CommonPrefixes").map((element): StorageEntry => {
    const child = client.pathOf(decode(xmlText(element, "Prefix") ?? ""));
    return { path: child, name: storageBaseName(child), kind: "directory" };
  });
  const files = objects.filter(({ key }) => !key.endsWith("/")).map(({ element, key }): StorageEntry => {
    const child = client.pathOf(key);
    const modified = Date.parse(xmlText(element, "LastModified") ?? "");
    const version = xmlText(element, "ETag");
    return {
      path: child, name: storageBaseName(child), kind: "file", size: Number(xmlText(element, "Size") ?? 0),
      ...(Number.isNaN(modified) ? {} : { modified }),
      ...(version === undefined ? {} : { version })
    };
  });
  const next = xmlText(result, "NextContinuationToken");
  return { keys: objects.map(({ key }) => key), entries: [...directories, ...files], ...(next === undefined ? {} : { cursor: next }) };
}
