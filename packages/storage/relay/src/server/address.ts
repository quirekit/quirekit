import { RelayRejection } from "./rejection.js";

/**
 * Splits an encoded path and rejects every form of traversal, including nested encodings that a
 * storage behind another proxy might decode a second time.
 *
 * @param path - Encoded absolute path.
 * @returns Decoded segments; a trailing `/` yields an empty last segment.
 */
function decodeSegments(path: string): string[] {
  return path.split("/").slice(1).map((segment, index, all) => {
    let decoded = segment;
    let first: string | undefined;
    for (let round = 0; round < 3; round += 1) {
      try {
        decoded = decodeURIComponent(decoded);
      } catch {
        if (first === undefined) throw new RelayRejection(400, "The path is not encoded correctly.");
        break;
      }
      first ??= decoded;
      if (decoded === "." || decoded === ".." || /[/\\\0]/u.test(decoded)) throw new RelayRejection(400, "The path leaves the storage.");
    }
    if (segment === "" && index < all.length - 1) throw new RelayRejection(400, "The path has an empty segment.");
    return first ?? "";
  });
}

/**
 * Checks that a path lies inside the configured address.
 *
 * @param base - Configured address.
 * @param path - Encoded absolute path.
 */
function assertInside(base: URL, path: string): void {
  const root = decodeSegments(base.pathname.replace(/\/$/u, "") || "/").filter(segment => segment !== "");
  const segments = decodeSegments(path);
  if (!root.every((segment, index) => segments[index] === segment)) throw new RelayRejection(403, "The path is outside the configured storage.");
}

/** Query parameters of S3 listings. Others, such as `policy` or `acl`, would change the bucket itself. */
const listParameters = new Set(["list-type", "prefix", "delimiter", "continuation-token", "encoding-type", "max-keys"]);

/**
 * Builds the address to contact.
 *
 * @param base - Configured address.
 * @param path - Encoded path requested by the client.
 * @param query - Query requested by the client.
 * @param method - HTTP method.
 * @returns Address on the configured host with the original encoding, so that signatures stay valid.
 */
export function resolveAddress(base: URL, path: string, query: string, method: string): string {
  assertInside(base, path);
  const names = [...new URLSearchParams(query).keys()];
  if (names.length > 0 && (method !== "GET" || names.some(name => !listParameters.has(name)))) {
    throw new RelayRejection(400, "The query is not allowed.");
  }
  const address = `${base.origin}${path}${query}`;
  if (new URL(address).href !== address) throw new RelayRejection(400, "The address is ambiguous.");
  return address;
}

/**
 * Checks an absolute address inside a header.
 *
 * @param base - Configured address.
 * @param value - Address sent by the client.
 */
function assertSameTarget(base: URL, value: string): void {
  if (!value.startsWith(`${base.origin}/`) || /[?#]/u.test(value)) throw new RelayRejection(403, "A header names another storage.");
  assertInside(base, value.slice(base.origin.length));
}

/**
 * Checks the headers that name further files: `Destination`, the resources in `If`, and the S3 copy source.
 *
 * @param base - Configured address.
 * @param headers - Request headers.
 */
export function assertHeaderTargets(base: URL, headers: Headers): void {
  const destination = headers.get("destination");
  if (destination !== null) assertSameTarget(base, destination);
  for (const [, address = ""] of (headers.get("if") ?? "").matchAll(/(?:^|\))\s*<([^>]*)>/gu)) assertSameTarget(base, address);
  const source = headers.get("x-amz-copy-source");
  if (source === null) return;
  if (source.includes("?")) throw new RelayRejection(403, "The copy source is not allowed.");
  const path = source.startsWith("/") ? source : `/${source}`;
  const bucket = decodeSegments(path)[0] ?? "";
  // The bucket is either the first label of the host or part of the configured path.
  if (base.pathname === "/" && base.hostname.startsWith(`${bucket}.`) && bucket !== "") return;
  if (base.pathname === "/") throw new RelayRejection(403, "The copy source is another bucket.");
  assertInside(base, path);
}
