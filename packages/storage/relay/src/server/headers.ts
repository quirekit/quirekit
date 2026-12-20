/** Methods storage plugins use. */
export const relayMethods: readonly string[] = ["GET", "HEAD", "PUT", "DELETE", "PROPFIND", "MKCOL", "MOVE"];

const credentialHeaders = ["authorization", "x-amz-date", "x-amz-security-token", "x-amz-content-sha256"];

const requestHeaders = [
  ...credentialHeaders, "content-type", "content-length", "depth", "destination", "overwrite",
  "if", "if-match", "if-none-match", "x-amz-copy-source"
];

const responseHeaders = ["content-type", "content-length", "etag", "last-modified", "retry-after", "www-authenticate"];

/**
 * Copies the headers a storage needs. Cookies, forwarding headers and everything unknown stay behind.
 *
 * @param source - Headers from the client.
 * @param ownCredentials - Whether the client's credentials are passed on.
 * @returns Headers for the storage.
 */
export function forwardHeaders(source: Headers, ownCredentials: boolean): Headers {
  const headers = new Headers({ "accept-encoding": "identity" });
  for (const name of requestHeaders) {
    const value = source.get(name);
    if (value !== null && (ownCredentials || !credentialHeaders.includes(name))) headers.set(name, value);
  }
  return headers;
}

/**
 * Copies the headers a client needs and keeps stored files from running as pages of the relay's site.
 *
 * @param source - Headers from the storage.
 * @returns Headers for the client.
 */
export function answerHeaders(source: Headers): Headers {
  const headers = new Headers({
    "cache-control": "no-store", "content-disposition": "attachment",
    "content-security-policy": "sandbox; default-src 'none'", "x-content-type-options": "nosniff"
  });
  for (const name of responseHeaders) {
    const value = source.get(name);
    // The length describes encoded bytes, while fetch hands out decoded ones.
    if (value !== null && !(name === "content-length" && source.has("content-encoding"))) headers.set(name, value);
  }
  return headers;
}

/**
 * Lets one page origin read the answer.
 *
 * @param headers - Headers to extend.
 * @param origin - Accepted origin, or null for requests without one.
 * @returns The same headers.
 */
export function allowOrigin(headers: Headers, origin: string | null): Headers {
  headers.set("vary", "Origin");
  if (origin !== null) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-credentials", "true");
    headers.set("access-control-expose-headers", responseHeaders.join(", "));
  }
  return headers;
}

/**
 * Answers a preflight request.
 *
 * @param origin - Accepted origin.
 * @returns Response listing what pages may send.
 */
export function preflight(origin: string | null): Response {
  const allowed = requestHeaders.filter(name => name !== "content-length");
  return new Response(null, { status: 204, headers: allowOrigin(new Headers({
    "access-control-allow-methods": relayMethods.join(", "),
    "access-control-allow-headers": [...allowed, "x-storage-relay-token"].join(", "),
    "access-control-max-age": "600"
  }), origin) });
}
