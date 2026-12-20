import { StorageError } from "@quirekit/storage";
import type { StorageConnectRequest } from "@quirekit/storage";
import { parseStorageXml, sendStorageRequest, storageErrorFromResponse } from "@quirekit/storage/http";
import type { WebdavClient, WebdavStorageOptions } from "./types.js";

/**
 * Reads the configured server directory.
 *
 * @param value - Setting entered by the user.
 * @returns Address ending with `/`, without credentials, query or fragment.
 */
function parseBase(value: unknown): URL {
  let base: URL;
  try {
    base = new URL(String(value));
  } catch (cause) {
    throw new StorageError("invalid-config", "The WebDAV address is not a valid URL.", { cause });
  }
  if (base.protocol !== "https:" && base.protocol !== "http:") throw new StorageError("invalid-config", "The WebDAV address must use http or https.");
  if (base.username !== "" || base.password !== "") throw new StorageError("invalid-config", "Enter the user name and password in their own fields.");
  base.search = "";
  base.hash = "";
  if (!base.pathname.endsWith("/")) base.pathname += "/";
  return base;
}

/**
 * Builds the `Authorization` header from current secrets.
 *
 * @param request - Connection settings and secrets.
 * @returns Header value, or undefined for anonymous access.
 */
async function authorization(request: StorageConnectRequest): Promise<string | undefined> {
  const { authentication, username } = request.values;
  if (authentication === "none") return undefined;
  if (authentication === "token") {
    const token = await request.secret("token");
    if (!token) throw new StorageError("unauthenticated", "The access token is missing.");
    return `Bearer ${token}`;
  }
  const password = await request.secret("password");
  if (!password) throw new StorageError("unauthenticated", "The password is missing.");
  const bytes = new TextEncoder().encode(`${String(username ?? "")}:${password}`);
  return `Basic ${btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(""))}`;
}

/**
 * Creates the request layer for one server directory.
 *
 * @param request - Connection settings, secrets and network access.
 * @param options - Plugin options.
 * @returns WebDAV client.
 */
export function createWebdavClient(request: StorageConnectRequest, options: WebdavStorageOptions): WebdavClient {
  const base = parseBase(request.values["url"]);
  const basePath = decodeURIComponent(base.pathname);
  const address = (path: string, directory = false): string => {
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    return `${base.href}${encoded}${directory && path !== "" ? "/" : ""}`;
  };
  return {
    parseXml: options.parseXml ?? parseStorageXml,
    address,
    pathOf: href => {
      const path = decodeURIComponent(new URL(href, base).pathname);
      if (`${path}/` === basePath) return "";
      return path.startsWith(basePath) ? path.slice(basePath.length).replace(/\/$/u, "") : undefined;
    },
    send: async ({ method, path, directory, headers, body, signal }) => {
      const credentials = await authorization(request);
      const context = { path, changes: method !== "GET" && method !== "PROPFIND" };
      const response = await sendStorageRequest(request.fetch, address(path, directory), {
        method,
        headers: { ...headers, ...(credentials === undefined ? {} : { authorization: credentials }) },
        ...(body === undefined ? {} : { body }),
        ...(signal === undefined ? {} : { signal })
      }, context);
      if (response.status === 401) {
        const offered = response.headers.get("www-authenticate") ?? "";
        if (/^digest/iu.test(offered) && !/basic|bearer/iu.test(offered)) {
          throw new StorageError("unsupported", "The server only accepts Digest authentication, which is not supported.", { path });
        }
        throw storageErrorFromResponse(response, context);
      }
      return response;
    }
  };
}
