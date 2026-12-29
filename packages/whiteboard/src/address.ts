import type { WhiteboardWebAddress } from "./types";

/**
 * @param value - Untrusted stored address.
 * @returns The address when it is `http(s)`, site-relative, or relative to the document without leaving its folder;
 * other schemes, protocol-relative addresses and `..` segments are rejected.
 */
export function previewAddress(value: unknown): string {
  if (typeof value !== "string" || !value || value.length > 2048 || /[\s\\"'<>`]/u.test(value)) throw new TypeError("preview: invalid address");
  if (/^https?:\/\/[^/?#]+/iu.test(value)) return value;
  if (/^[a-z][a-z0-9+.-]*:/iu.test(value) || value.startsWith("//")) throw new TypeError("preview: address must be http(s) or relative");
  if (/^[?#]/u.test(value) || value.split(/[?#]/u)[0]!.split("/").includes("..")) throw new TypeError("preview: relative address must name a file inside the document folder");
  return value;
}

/**
 * Parses a passive web card without resolving relative addresses against the reader's document.
 * @param value - Untrusted scene field or input from the drawing tool.
 * @returns An absolute web URL without embedded credentials, or undefined for invalid input.
 */
export function whiteboardWebAddress(value: unknown): WhiteboardWebAddress | undefined {
  if (typeof value !== "string" || value.length > 4096 || !/^https?:\/\/[^/?#]/iu.test(value)
    || /[\s\p{Cc}\\<>]/u.test(value)) return;
  try {
    const Url = (globalThis as unknown as { URL: new (source: string) =>
      WhiteboardWebAddress & { username: string; password: string } }).URL;
    const address = new Url(value);
    if (!address.username && !address.password && address.host) return address;
  } catch { /* Malformed host, escape sequence or port. */ }
}
