import { BaiduRelayRejection, answerHeaders, forwardHeaders, responseHeaders, routeOf } from "./rules.js";
import { tokenBody } from "./token.js";
import type { BaiduRelayOptions } from "./types.js";

/** Redirects followed for downloads, each checked against the allowed hosts. */
const maxRedirects = 3;

/**
 * @param request - Incoming request.
 * @param limit - Largest body in bytes.
 * @returns The body, cut off with an error once it grows past the limit.
 */
function limitBody(request: Request, limit: number): ReadableStream<Uint8Array> | null {
  if (Number(request.headers.get("content-length") ?? 0) > limit) throw new BaiduRelayRejection(413, "The file is too large for this relay.");
  let size = 0;
  return request.body?.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform: (chunk, controller) => {
      size += chunk.byteLength;
      if (size <= limit) controller.enqueue(chunk);
      else controller.error(new BaiduRelayRejection(413, "The file is too large for this relay."));
    }
  })) ?? null;
}

/**
 * @param headers - Headers to extend.
 * @param origin - Origin of the page, when cross-origin.
 * @returns The same headers.
 */
function allowOrigin(headers: Headers, origin: string | null): Headers {
  headers.set("vary", "Origin");
  if (origin !== null) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-credentials", "true");
    headers.set("access-control-expose-headers", responseHeaders.join(", "));
  }
  return headers;
}

/**
 * Creates the relay through which pages reach Baidu Netdisk. It only reaches the documented endpoints, adds the
 * client identification downloads require, follows download redirects within Baidu, and adds the application's
 * credentials to token requests. Users act with their own access tokens; nothing is stored or logged.
 *
 * @param options - Mount path, application credentials, origins and access rule.
 * @returns Handler from request to response.
 */
export function createBaiduRelay(options: BaiduRelayOptions): (request: Request) => Promise<Response> {
  if (options.origins.some(origin => !URL.canParse(origin) || new URL(origin).origin !== origin)) {
    throw new TypeError("Every entry of origins must be a full origin such as https://example.com.");
  }
  if (options.appKey === "" || options.secretKey === "") throw new TypeError("The AppKey and SecretKey are required.");
  const mount = `${options.basePath.replace(/\/+$/u, "")}/`;
  const { maxBodySize = 100 * 1024 ** 2, timeout = 120_000 } = options;
  const send = options.fetch ?? ((input, init) => fetch(input, init));

  const forward = async (request: Request): Promise<Response> => {
    // Phase 1: the address at Baidu is the rest of the path; only documented endpoints pass.
    if (!["GET", "HEAD", "POST"].includes(request.method)) throw new BaiduRelayRejection(405, "The method is not allowed.");
    const url = new URL(request.url);
    if (!url.pathname.startsWith(mount)) throw new BaiduRelayRejection(404, "Not a relay address.");
    const rest = url.pathname.slice(mount.length);
    if (!/^[a-z0-9.-]+\//u.test(rest) || rest.includes("..") || rest.includes("//")) throw new BaiduRelayRejection(400, "The address is not valid.");
    let target = new URL(`https://${rest}${url.search}`);
    const route = routeOf(target, request.method);
    if (!await options.allow(request)) throw new BaiduRelayRejection(403, "Access to this relay was refused.");

    // Phase 2: token requests are rebuilt with the application's credentials; other bodies pass as streams.
    const headers = forwardHeaders(request.headers);
    let body: BodyInit | null = null;
    if (route === "token") {
      body = await tokenBody(request, target.pathname.slice(target.pathname.lastIndexOf("/") + 1), options);
      headers.set("content-type", "application/json");
      headers.delete("content-length");
    } else if (request.method === "POST") {
      body = limitBody(request, maxBodySize);
    }
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]);

    // Phase 3: follow redirects by hand, so that each hop is checked like the first address.
    for (let hop = 0; ; hop += 1) {
      let response: Response;
      try {
        response = await send(target.href, {
          method: request.method, headers, redirect: "manual", signal,
          ...(body === null ? {} : { body, duplex: "half" })
        } as RequestInit);
      } catch (error) {
        throw error instanceof BaiduRelayRejection ? error : new BaiduRelayRejection(502, "Baidu Netdisk did not answer.");
      }
      const location = response.headers.get("location");
      if (response.status < 300 || response.status >= 400 || location === null) {
        return new Response(response.body, { status: response.status, headers: answerHeaders(response.headers) });
      }
      await response.body?.cancel();
      if (body !== null || hop >= maxRedirects) throw new BaiduRelayRejection(502, "Baidu Netdisk redirected too often.");
      target = new URL(location, target);
      const next = (() => {
        try {
          return routeOf(target, request.method);
        } catch {
          return undefined;
        }
      })();
      if (next !== "transfer") throw new BaiduRelayRejection(502, "Baidu Netdisk redirected outside its download servers.");
    }
  };

  return async request => {
    const origin = request.headers.get("origin");
    if (origin !== null && !options.origins.includes(origin)) return new Response("This origin is not allowed.", { status: 403 });
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: allowOrigin(new Headers({
        "access-control-allow-methods": "GET, HEAD, POST",
        "access-control-allow-headers": "content-type, range, x-storage-relay-token",
        "access-control-max-age": "600"
      }), origin) });
    }
    try {
      const response = await forward(request);
      allowOrigin(response.headers, origin);
      return response;
    } catch (error) {
      const known = error instanceof BaiduRelayRejection;
      return new Response(known ? error.message : "The relay failed.", { status: known ? error.status : 500, headers: allowOrigin(new Headers(), origin) });
    }
  };
}
