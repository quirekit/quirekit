import type { OmmlElement } from "../types";

/** Stand-in element for kept content whose original is not available while encoding. */
export const objectPlaceholder = "qk:object";

/** Color of the line through deleted content, in the `w:rPr` of a formula made for display; never written to a document. */
export const deletionLineTag = "qk:struck";

/** Identities by element; hashing a picture on every decode would be wasteful. */
const identities = new WeakMap<object, string>();

/**
 * Names content that stays outside the formula language by a short content hash.
 * @param node - Picture, note reference, unknown element or similar.
 * @returns Eight hexadecimal digits.
 */
export function objectIdentity(node: OmmlElement): string {
  if (objectPlaceholder in node) return String((node[":@"] as Record<string, unknown> | undefined)?.["@_id"] ?? "");
  let identity = identities.get(node);
  if (identity === undefined) {
    let hash = 0x811c9dc5;
    for (const unit of new TextEncoder().encode(JSON.stringify(node))) hash = Math.imul(hash ^ unit, 0x01000193) >>> 0;
    identity = hash.toString(16).padStart(8, "0");
    identities.set(node, identity);
  }
  return identity;
}

/**
 * Writes the placeholder of kept content.
 * @param node - Kept element.
 * @returns `\qkobject{…}`.
 */
export function objectLatex(node: OmmlElement): string {
  return `\\qkobject{${objectIdentity(node)}}`;
}
