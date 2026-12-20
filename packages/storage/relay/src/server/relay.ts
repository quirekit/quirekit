import { assertHeaderTargets, resolveAddress } from "./address.js";
import { allowOrigin, answerHeaders, forwardHeaders, preflight, relayMethods } from "./headers.js";
import { RelayRejection } from "./rejection.js";
import type { StorageRelayOptions, StorageRelayTarget } from "./types.js";

/** A configured target with its parsed address. */
interface ParsedTarget extends StorageRelayTarget {
  /** Parsed `baseUrl`. */
  readonly base: URL;
}

/**
 * Checks the configuration once, so that an unsafe relay never starts.
 *
 * @param options - Relay options.
 * @returns Targets by name.
 */
function parseTargets(options: StorageRelayOptions): ReadonlyMap<string, ParsedTarget> {
  if (options.origins.some(origin => !URL.canParse(origin) || new URL(origin).origin !== origin)) {
    throw new TypeError("Every entry of origins must be a full origin such as https://example.com.");
  }
  return new Map(Object.entries(options.targets).map(([name, target]) => {
    const base = new URL(target.baseUrl);
    if (!/^https?:$/u.test(base.protocol) || base.username !== "" || base.search !== "" || base.hash !== "") {
      throw new TypeError(`The address of "${name}" must be a plain http or https URL.`);
    }
    return [name, { ...target, base }];
  }));
}

/**
 * Stops a body that grows past the limit while it is streamed.
 *
 * @param request - Incoming request.
 * @param limit - Largest size in bytes.
 * @param exceeded - Called once when the limit is passed.
 * @returns Limited body, or null when there is none.
 */
function limitBody(request: Request, limit: number, exceeded: () => void): ReadableStream<Uint8Array> | null {
  if (Number(request.headers.get("content-length") ?? 0) > limit) throw new RelayRejection(413, "The file is too large for this relay.");
  let size = 0;
  return request.body?.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform: (chunk, controller) => {
      size += chunk.byteLength;
      if (size <= limit) return controller.enqueue(chunk);
      exceeded();
      controller.error(new RelayRejection(413, "The file is too large for this relay."));
    }
  })) ?? null;
}

/**
 * Creates a request handler that passes storage requests to preconfigured addresses only.
 * Nothing is logged or stored.
 *
 * @param options - Targets, access rule and limits.
 * @returns Handler for any server built on web requests and responses.
 */
export function createStorageRelay(options: StorageRelayOptions): (request: Request) => Promise<Response> {
  const targets = parseTargets(options);
  const mount = `${options.basePath.replace(/\/+$/u, "")}/`;
  const { maxBodySize = 100 * 1024 ** 2, timeout = 120_000 } = options;

  const forward = async (request: Request): Promise<Response> => {
    // Phase 1: decide who is asking and for which target, before looking at anything else.
    if (!relayMethods.includes(request.method)) throw new RelayRejection(405, "The method is not allowed.");
    const url = new URL(request.url);
    const [, name = "", path = "/"] = url.pathname.startsWith(mount) ? /^([^/]+)(\/.*)?$/u.exec(url.pathname.slice(mount.length)) ?? [] : [];
    const target = targets.get(name);
    if (target === undefined) throw new RelayRejection(404, "The storage is not configured.");
    if (!await options.allow(request, name)) throw new RelayRejection(403, "Access to this relay was refused.");

    // Phase 2: every address in the request must stay inside the target.
    const address = resolveAddress(target.base, path, url.search, request.method);
    assertHeaderTargets(target.base, request.headers);

    // Phase 3: send it without following redirects, which could lead to any host.
    let tooLarge = false;
    const body = limitBody(request, maxBodySize, () => { tooLarge = true; });
    const outgoing = new Request(address, {
      method: request.method, headers: forwardHeaders(request.headers, target.authorize === undefined), redirect: "manual",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]),
      ...(body === null ? {} : { body, duplex: "half" })
    } as RequestInit);
    let response: Response;
    try {
      response = await (options.fetch ?? fetch)(await target.authorize?.(outgoing) ?? outgoing);
    } catch {
      throw tooLarge ? new RelayRejection(413, "The file is too large for this relay.") : new RelayRejection(502, "The storage did not answer.");
    }
    if (response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400)) {
      throw new RelayRejection(502, "The storage tried to redirect.");
    }
    return new Response(response.body, { status: response.status, headers: answerHeaders(response.headers) });
  };

  return async request => {
    const origin = request.headers.get("origin");
    if (origin !== null && !options.origins.includes(origin)) return new Response("This origin is not allowed.", { status: 403 });
    if (request.method === "OPTIONS") return preflight(origin);
    try {
      const response = await forward(request);
      allowOrigin(response.headers, origin);
      return response;
    } catch (error) {
      const known = error instanceof RelayRejection;
      return new Response(known ? error.message : "The relay failed.", { status: known ? error.status : 500, headers: allowOrigin(new Headers(), origin) });
    }
  };
}
