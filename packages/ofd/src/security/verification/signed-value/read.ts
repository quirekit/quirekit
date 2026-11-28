import { DerError, DerReader } from "../../der/reader";
import { readCmsSignature } from "./cms";
import { readSesSignature } from "./ses";
import type { SignedValueEvidence } from "./types";

/**
 * Recognizes the signed value encoding by structure, not by the declared signature type.
 * @param bytes - Signed value file.
 * @returns Decoded evidence.
 */
export function readSignedValue(bytes: Uint8Array): SignedValueEvidence {
  const reader = new DerReader(bytes);
  const root = reader.root();
  const children = reader.children(root, 48);

  if (children[0]?.tag === 6) {
    return readCmsSignature(reader, root);
  }
  if (children[0]?.tag === 48) {
    return readSesSignature(reader, root);
  }
  if (children.length === 2 && children.every(child => child.tag === 2)) {
    throw new DerError("签名值只有签名数值，不含签名者证书，无法验证。");
  }

  throw new DerError("无法识别签名值的格式。");
}
