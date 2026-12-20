import { StorageError, storageBaseName } from "@quirekit/storage";
import type { StorageEntry } from "@quirekit/storage";
import { storageErrorFromResponse, xmlChildren, xmlText } from "@quirekit/storage/http";
import type { WebdavClient } from "./types.js";

const query = `<?xml version="1.0" encoding="utf-8"?><D:propfind xmlns:D="DAV:"><D:prop><D:resourcetype/><D:getcontentlength/><D:getlastmodified/><D:getetag/></D:prop></D:propfind>`;

/** Entries of one `PROPFIND` answer. */
export interface WebdavProperties {
  /** Every described file and directory, including the requested one. */
  readonly entries: readonly StorageEntry[];
  /** Whether the server said it left entries out. */
  readonly incomplete: boolean;
}

/**
 * Reads one `response` element.
 *
 * @param client - Address mapping.
 * @param element - `response` element.
 * @returns The entry, or undefined when it lies outside the connection or has no readable properties.
 */
function readEntry(client: WebdavClient, element: Element): StorageEntry | undefined {
  const path = client.pathOf(xmlText(element, "href") ?? "");
  const found = xmlChildren(element, "propstat").find(item => / 2\d\d( |$)/u.test(xmlText(item, "status") ?? ""));
  const properties = found === undefined ? undefined : xmlChildren(found, "prop")[0];
  if (path === undefined || properties === undefined) return undefined;
  const type = xmlChildren(properties, "resourcetype")[0];
  const base = { path, name: storageBaseName(path) };
  const modified = Date.parse(xmlText(properties, "getlastmodified") ?? "");
  const time = Number.isNaN(modified) ? {} : { modified };
  if (type !== undefined && xmlChildren(type, "collection").length > 0) return { ...base, kind: "directory", ...time };
  const size = xmlText(properties, "getcontentlength");
  const version = xmlText(properties, "getetag");
  return { ...base, kind: "file", ...time, ...(size === undefined ? {} : { size: Number(size) }), ...(version === undefined ? {} : { version }) };
}

/**
 * Asks for the properties of a path and, optionally, its direct children.
 *
 * @param client - WebDAV client.
 * @param path - Storage path.
 * @param depth - `0` for the path alone, `1` to include children.
 * @param signal - Cancels the request.
 * @returns Described entries.
 */
export async function findProperties(client: WebdavClient, path: string, depth: "0" | "1", signal?: AbortSignal): Promise<WebdavProperties> {
  const response = await client.send({
    method: "PROPFIND", path, directory: depth === "1", signal, body: query,
    headers: { depth, "content-type": "application/xml; charset=utf-8" }
  });
  if (response.status !== 207) {
    // Ordinary web servers answer 200 or 405; that is a wrong address, not a missing file.
    const notWebdav = response.ok || response.status === 405;
    throw storageErrorFromResponse(response, { path, changes: false }, notWebdav ? "invalid-config" : undefined);
  }
  const responses = xmlChildren(client.parseXml(await response.text()).documentElement, "response");
  return {
    entries: responses.map(element => readEntry(client, element)).filter(entry => entry !== undefined),
    incomplete: responses.some(element => / 507( |$)/u.test(xmlText(element, "status") ?? ""))
  };
}

/**
 * Reads the current state of one path.
 *
 * @param client - WebDAV client.
 * @param path - Storage path.
 * @param signal - Cancels the request.
 * @returns The entry.
 */
export async function statWebdav(client: WebdavClient, path: string, signal?: AbortSignal): Promise<StorageEntry> {
  const { entries } = await findProperties(client, path, "0", signal);
  const entry = entries.find(candidate => candidate.path === path) ?? entries[0];
  if (entry === undefined) throw new StorageError("unexpected", "The server described no file for this path.", { path });
  return { ...entry, path, name: storageBaseName(path) };
}
