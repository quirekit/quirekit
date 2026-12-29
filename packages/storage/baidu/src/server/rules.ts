/** Request refused by the relay with an HTTP status. */
export class BaiduRelayRejection extends Error {
  /** Status of the answer. */
  readonly status: number;
  /**
   * @param status - Status of the answer.
   * @param message - Text of the answer, without secrets.
   */
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Hosts that serve downloads and uploads under signed or token-bound addresses. */
const transferHost = /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:pcs\.baidu\.com|baidupcs\.com)$/u;

/** Kinds of request the relay passes on. */
export type BaiduRoute = "api" | "token" | "transfer";

/**
 * Decides whether an address belongs to the Netdisk endpoints the plugin uses.
 *
 * @param url - Address at Baidu.
 * @param method - HTTP method.
 * @returns What kind of request it is.
 */
export function routeOf(url: URL, method: string): BaiduRoute {
  if (url.protocol !== "https:" || url.port !== "" || url.username !== "" || url.password !== "") throw new BaiduRelayRejection(403, "The address is not allowed.");
  const { hostname, pathname } = url;
  if (hostname === "pan.baidu.com") {
    if (/^\/xpan\/oauth\/(?:code2token|refreshtoken)$/u.test(pathname)) {
      if (method !== "POST") throw new BaiduRelayRejection(405, "Token requests must use POST.");
      return "token";
    }
    if (/^\/rest\/2\.0\/xpan\/(?:file|multimedia|nas)$/u.test(pathname)) return "api";
  }
  if (hostname === "d.pcs.baidu.com" && (pathname === "/rest/2.0/pcs/file" || pathname.startsWith("/file/"))) return "transfer";
  if (transferHost.test(hostname) && hostname !== "d.pcs.baidu.com") {
    if (pathname === "/rest/2.0/pcs/superfile2" || method === "GET" || method === "HEAD") return "transfer";
  }
  throw new BaiduRelayRejection(403, "The address is not a Baidu Netdisk endpoint.");
}

/** Request headers passed on to Baidu. */
const requestHeaders = ["content-type", "content-length", "range"];

/** Response headers passed back to the page. */
export const responseHeaders = ["content-type", "content-length", "content-range", "accept-ranges", "retry-after"];

/**
 * @param source - Headers of the incoming request.
 * @returns Headers for Baidu, with the client identification its download servers require.
 */
export function forwardHeaders(source: Headers): Headers {
  const headers = new Headers({ "user-agent": "pan.baidu.com", "accept-encoding": "identity" });
  for (const name of requestHeaders) {
    const value = source.get(name);
    if (value !== null) headers.set(name, value);
  }
  return headers;
}

/**
 * @param source - Headers from Baidu.
 * @returns Headers for the page, which never let the answer run as a page of the relay's origin.
 */
export function answerHeaders(source: Headers): Headers {
  const headers = new Headers({
    "cache-control": "no-store", "content-disposition": "attachment",
    "content-security-policy": "sandbox; default-src 'none'", "x-content-type-options": "nosniff"
  });
  for (const name of responseHeaders) {
    const value = source.get(name);
    if (value !== null && !(name === "content-length" && source.has("content-encoding"))) headers.set(name, value);
  }
  return headers;
}
