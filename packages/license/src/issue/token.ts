import { ipv4BlockPrefix, isTooBroad, privateBlockPrefix } from "../key/address";

/**
 * Encodes bytes as unpadded base64url without Node buffers, so issuance runs in browsers too.
 * @param bytes - Raw bytes.
 * @returns base64url text.
 */
export function encodeBase64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

/**
 * Signs a JSON payload into a prefixed token.
 * @param prefix - Token prefix.
 * @param payload - Payload to sign.
 * @param privateKey - Ed25519 signing key.
 * @returns `prefix + base64url(payload).base64url(signature)`.
 */
export async function signToken(prefix: string, payload: object, privateKey: CryptoKey): Promise<string> {
  const body = new TextEncoder().encode(JSON.stringify(payload));
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, privateKey, body));
  return `${prefix}${encodeBase64url(body)}.${encodeBase64url(signature)}`;
}

const hostName = /^(?:\*\.)?[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/u;
const ipv6 = /^[0-9a-f:.]*:[0-9a-f:.]*$/u;

/**
 * Normalizes host names for issuance, rejecting wildcards wider than one domain or one `/24` block.
 * @param domains - Host names, `*.example.com`, IPv4 addresses or `192.168.10.*` blocks; pasted URLs are reduced to their host.
 * @param privateRanges - Whether whole private ranges such as `192.168.*.*` are accepted too.
 * @returns Host names as browsers report them, or undefined when none were given.
 */
export function normalizeDomains(domains: readonly string[] | undefined, privateRanges = false): readonly string[] | undefined {
  const normalized = (domains ?? []).map((value) => value.trim()).filter(Boolean).map(toHostName);
  const tooBroad = normalized.filter((host) => isTooBroad(host) && !(privateRanges && privateBlockPrefix(host) !== undefined));
  if (tooBroad.length > 0) throw new Error(`Wildcard too broad: ${tooBroad.join(", ")}`);
  return normalized.length > 0 ? normalized : undefined;
}

/**
 * Reduces one entered address to the host name a browser reports, so a bound key can match.
 * URL parsing lower-cases, converts international names to punycode and drops scheme, port and path.
 * @param value - Trimmed address, host or URL.
 * @returns Host name without a trailing dot or IPv6 brackets.
 */
function toHostName(value: string): string {
  if (/[\s@]/u.test(value)) throw new Error(`Invalid address: ${value}`);
  let host: string;
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:\/\//iu.test(value) ? value : `http://${value}`).hostname;
  } catch {
    throw new Error(`Invalid address: ${value}`);
  }
  // Chromium percent-encodes the asterisk of a wildcard; Node keeps it.
  host = host.replace(/%2a/giu, "*").replace(/^\[|\]$/gu, "").replace(/\.$/u, "");
  // Wildcard patterns pass through so the breadth check can name them.
  if (!hostName.test(host) && !ipv4BlockPrefix(host) && !ipv6.test(host) && !/^[a-z0-9_.*-]+$/u.test(host)) throw new Error(`Invalid address: ${value}`);
  return host;
}

/**
 * Returns today's date for issuance records.
 * @returns `YYYY-MM-DD` in UTC.
 */
export function today(): string {
  return new Date().toISOString().slice(0, 10);
}
