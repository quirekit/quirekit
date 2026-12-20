import { create, type Font, type FontCollection } from "fontkit";
/** Complete font bytes accepted by OFD normalization. */
export type OFDFontInput = Uint8Array | ArrayBuffer;

/** Font containers accepted at the browser/Node export boundary. */
type OFDFontInputType = "otf" | "ttf" | "woff" | "woff2";

/**
 * Reopens normalized bytes with an independent parser.
 *
 * @param data - Candidate standalone sfnt bytes.
 */
export function validateStandaloneFont(data: Uint8Array): void {
  const type = detectFontInputType(data);
  if (type !== "ttf" && type !== "otf") {
    throw new TypeError("Normalized OFD font is not standalone TTF or OTF.");
  }

  let parsed: Font | FontCollection;

  try {
    parsed = create(data as unknown as Parameters<typeof create>[0]);
  } catch (error) {
    throw new TypeError("Normalized OFD font cannot be reopened.", {
      cause: error
    });
  }
  if ("fonts" in parsed) {
    throw new TypeError("Normalized OFD font unexpectedly contains a collection.");
  }
}

/**
 * Detects a supported font container from its byte signature.
 *
 * @param data - Candidate complete font bytes.
 * @returns Input container, or undefined.
 */
export function detectFontInputType(data: Uint8Array): OFDFontInputType | undefined {
  if (matchesSignature(data, [0x00, 0x01, 0x00, 0x00])) {
    return "ttf";
  }
  if (matchesSignature(data, [0x4f, 0x54, 0x54, 0x4f])) {
    return "otf";
  }
  if (matchesSignature(data, [0x77, 0x4f, 0x46, 0x46])) {
    return "woff";
  }
  if (matchesSignature(data, [0x77, 0x4f, 0x46, 0x32])) {
    return "woff2";
  }
  return undefined;
}

/**
 * Matches one leading byte signature.
 *
 * @param data - Candidate bytes.
 * @param signature - Required leading bytes.
 * @returns Whether every signature byte matches.
 */
function matchesSignature(data: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((value, index) => data[index] === value);
}

/**
 * Copies caller-owned font bytes.
 *
 * @param data - Candidate byte storage.
 * @returns Independent byte array.
 */
export function copyFontBytes(data: OFDFontInput): Uint8Array {
  return data instanceof Uint8Array ? new Uint8Array(data) : new Uint8Array(data.slice(0));
}

/**
 * Creates an exact ArrayBuffer for a byte view.
 *
 * @param data - Font byte view.
 * @returns Exact independent buffer.
 */
export function toArrayBuffer(data: Uint8Array): ArrayBuffer {
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
}
