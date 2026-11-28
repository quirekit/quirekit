import { OFDSourceError } from "../error";

const encodingDeclaration = /^((?:\uFEFF)?\s*<\?xml\s[^?]*?\bencoding\s*=\s*["'])([^"']+)(["'])/iu;
const gbEncodings = /^(gb18030|gbk|gb2312|gb_2312-80|x-gbk|cp936)$/iu;

/** @param bytes - Entry bytes. @returns UTF-16 byte order from an XML encoding signature or declaration prefix. */
function utf16Order(bytes: Uint8Array): "utf-16le" | "utf-16be" | undefined {
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0x3c && bytes[1] === 0 && bytes[2] === 0x3f && bytes[3] === 0)) return "utf-16le";
  if ((bytes[0] === 0xfe && bytes[1] === 0xff) || (bytes[0] === 0 && bytes[1] === 0x3c && bytes[2] === 0 && bytes[3] === 0x3f)) return "utf-16be";
  return undefined;
}

/** @param bytes - XML bytes in an ASCII-compatible encoding. @param offset - Start after an optional UTF-8 BOM. @returns The declaration's encoding when present. */
function asciiDeclaredEncoding(bytes: Uint8Array, offset: number): string | undefined {
  const whitespace = [9, 10, 13, 32];
  while (offset < bytes.length && whitespace.includes(bytes[offset]!)) offset++;
  // XML declaration characters are single-byte ASCII in UTF-8 and GB 18030. Never sniff the body as a declaration.
  if (bytes[offset] !== 0x3c || bytes[offset + 1] !== 0x3f || bytes[offset + 2] !== 0x78
      || bytes[offset + 3] !== 0x6d || bytes[offset + 4] !== 0x6c || !whitespace.includes(bytes[offset + 5]!)) return undefined;
  const end = bytes.indexOf(0x3e, offset + 6);
  if (end < 0) return undefined;
  const head = new TextDecoder().decode(bytes.subarray(offset, end + 1));
  return encodingDeclaration.exec(head)?.[2]?.toLowerCase();
}

/**
 * Checks the XML byte encoding and returns text with a declaration suitable for UTF-8 writeback.
 * @param bytes - Original package entry bytes.
 * @param path - Diagnostic package path.
 * @returns The decoded XML. An original UTF-8 BOM stays in the editable string.
 */
export function decodeSourceXmlText(bytes: Uint8Array, path: string): string {
  const wide = utf16Order(bytes);
  if (wide) {
    const text = decodeText(bytes, wide, path);
    const declared = encodingDeclaration.exec(text)?.[2]?.toLowerCase();
    const bom = bytes[0] === 0xff || bytes[0] === 0xfe;
    if (declared !== wide && (!bom || (declared !== undefined && declared !== "utf-16"))) {
      throw new OFDSourceError(`Conflicting XML encoding or missing UTF-16 byte-order mark: ${path}`);
    }
    return text.replace(encodingDeclaration, "$1UTF-8$3");
  }

  const utf8BOM = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  const declared = asciiDeclaredEncoding(bytes, utf8BOM ? 3 : 0);
  if (declared && !utf8BOM && gbEncodings.test(declared)) {
    return decodeText(bytes, "gb18030", path).replace(encodingDeclaration, "$1UTF-8$3");
  }
  if (declared && declared !== "utf-8") throw new OFDSourceError(`Unsupported XML encoding: ${path}`);
  return decodeText(bytes, "utf-8", path);
}

/** @param bytes - XML bytes. @param limit - Prefix byte count. @returns Enough text to inspect an ASCII namespace declaration. */
export function peekSourceXmlText(bytes: Uint8Array, limit: number): string {
  return new TextDecoder(utf16Order(bytes) ?? "utf-8").decode(bytes.subarray(0, limit));
}

/** @param bytes - XML bytes. @param encoding - Verified decoder label. @param path - Diagnostic part. @returns Non-NUL decoded text. */
function decodeText(bytes: Uint8Array, encoding: string, path: string): string {
  let text: string;
  try {
    text = new TextDecoder(encoding, { fatal: true, ignoreBOM: encoding === "utf-8" }).decode(bytes);
  } catch {
    throw new OFDSourceError(`Malformed XML encoding (${encoding}): ${path}`);
  }
  if (text.includes("\0")) throw new OFDSourceError(`Malformed XML encoding or NUL character: ${path}`);
  return text;
}
