import { StorageError } from "../errors.js";
import type { StorageErrorCode } from "../errors.js";

/** What an HTTP request means to the storage, used to explain failures. */
export interface StorageHttpContext {
  /** Storage path the request is about. */
  readonly path: string;
  /** Whether the request changes the storage, so a lost answer leaves the outcome open. */
  readonly changes: boolean;
}

/**
 * Sends a request without cookies or caches and turns transport failures into storage errors.
 *
 * @param fetcher - Host-provided fetch.
 * @param url - Request address.
 * @param init - Request options.
 * @param context - Meaning of the request.
 * @returns Any HTTP response, including error statuses.
 */
export async function sendStorageRequest(fetcher: typeof fetch, url: string, init: RequestInit, context: StorageHttpContext): Promise<Response> {
  try {
    return await fetcher(url, { credentials: "omit", cache: "no-store", ...init });
  } catch (cause) {
    const details = { path: context.path, outcomeUnknown: context.changes, cause };
    if (init.signal?.aborted) throw new StorageError("aborted", "The request was cancelled.", details);
    throw new StorageError("unreachable", "No answer: offline, wrong address, or blocked by cross-origin rules.", details);
  }
}

/**
 * Reads a `Retry-After` header.
 *
 * @param headers - Response headers.
 * @returns Wait in milliseconds, or undefined.
 */
function retryAfter(headers: Headers): number | undefined {
  const value = headers.get("retry-after");
  if (value === null) return undefined;
  const wait = /^\d+$/u.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(wait) ? Math.max(0, wait) : undefined;
}

const statusCodes: Readonly<Record<number, StorageErrorCode>> = {
  401: "unauthenticated", 403: "forbidden", 404: "not-found", 413: "too-large", 423: "locked",
  429: "rate-limited", 501: "unsupported", 503: "rate-limited", 507: "quota-exceeded"
};

/**
 * Explains an error status whose meaning does not depend on the operation. Plugins handle 409 and 412 themselves.
 *
 * @param response - Failed response.
 * @param context - Meaning of the request.
 * @param code - Code that the plugin already determined.
 * @returns Storage error.
 */
export function storageErrorFromResponse(response: Response, context: StorageHttpContext, code?: StorageErrorCode): StorageError {
  const wait = retryAfter(response.headers);
  // A failing gateway may have passed the change on before it gave up.
  const unclear = response.status === 500 || response.status === 502 || response.status === 504;
  return new StorageError(code ?? statusCodes[response.status] ?? "unexpected", `The storage answered with status ${response.status}.`, {
    path: context.path,
    outcomeUnknown: context.changes && unclear,
    ...(unclear ? { retryable: !context.changes } : {}),
    ...(wait === undefined ? {} : { retryAfter: wait })
  });
}
