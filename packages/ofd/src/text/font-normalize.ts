import { createFont } from "fonteditor-core";
import { validateStandaloneFont, detectFontInputType, copyFontBytes, toArrayBuffer } from "./formats";
import type { OFDFontInput } from "./formats";

export type { OFDFontInput } from "./formats";

/**
 * Converts one browser or desktop font container into standalone sfnt bytes.
 *
 * TTF and OTF inputs are copied. WOFF uses `fonteditor-core`; WOFF2 uses the
 * maintained third-party WASM decoder. Every result is independently reopened
 * before it is returned.
 *
 * @param data - Complete TTF, OTF, WOFF, or WOFF2 bytes.
 * @returns Independent standalone TTF or OTF bytes.
 */
export async function normalizeOFDFont(data: OFDFontInput): Promise<Uint8Array> {
  const source = copyFontBytes(data);
  const type = detectFontInputType(source);

  if (type === undefined) {
    throw new TypeError("OFD font normalization requires complete TTF, OTF, WOFF, or WOFF2 bytes.");
  }

  let normalized: Uint8Array;

  try {
    if (type === "ttf" || type === "otf") {
      normalized = source;
    } else if (type === "woff2") {
      normalized = await decompressWoff2(source);
    } else {
      const font = createFont(toArrayBuffer(source), {
        type: "woff",
        hinting: false,
        kerning: false,
        compound2simple: true
      });
      normalized = copyFontBytes(
        font.write({
          type: "ttf",
          toBuffer: false,
          hinting: false,
          kerning: false
        }) as ArrayBuffer | Uint8Array
      );
    }
  } catch (error) {
    throw new TypeError(`The OFD ${type.toUpperCase()} font could not be normalized.`, {
      cause: error
    });
  }

  validateStandaloneFont(normalized);
  return normalized;
}

/**
 * Decompresses a WOFF2 transport face with the browser-safe WASM entry point.
 *
 * The dynamic import defers WASM initialization until an authored WOFF2 face
 * is actually requested. This entry point works in both browsers and Node and
 * resolves even when the runtime initialized before the caller attached work.
 *
 * @param data - Complete WOFF2 bytes.
 * @returns Independent standalone sfnt bytes.
 */
async function decompressWoff2(data: Uint8Array): Promise<Uint8Array> {
  const { default: decompress } = await import("woff2-encoder/decompress");
  return new Uint8Array(await decompress(data));
}
