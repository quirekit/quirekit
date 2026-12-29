import type { QuireJSONContent } from "@quirekit/core";
import { parseQuireMediaReference, type QuireMediaAssetResolver } from "@quirekit/media";

type JsonRecord = Record<string, unknown>;

/**
 * Writes the bytes of preserved Word source parts other than images back into the document, so a saved `.json`
 * carries them. Without them, an embedded object or SmartArt saved again as DOCX has nothing to write; a missing
 * image only shows blank. Parts whose bytes cannot be resolved keep their reference.
 *
 * @param document - Canonical document.
 * @param resolver - Host media authority holding the parts' bytes.
 * @returns The same document when nothing is referenced, otherwise a copy with inline `base64`.
 */
export async function inlineSourcePartAssets(
  document: QuireJSONContent,
  resolver: QuireMediaAssetResolver | undefined
): Promise<QuireJSONContent> {
  const preservation = readRecord(document.attrs?.litAstDocumentPreservation);
  const meta = readRecord(preservation?.meta);
  const resources = readRecord(meta?.preservedXmlResources);
  const parts = Array.isArray(resources?.parts) ? resources.parts as unknown[] : undefined;
  if (resolver === undefined || preservation === undefined || meta === undefined || resources === undefined
    || parts === undefined || !parts.some(isReferencedNonImage)) return document;
  const inline = await Promise.all(parts.map(async (part) => {
    if (!isReferencedNonImage(part)) return part;
    const { asset, ...rest } = part;
    const reference = parseQuireMediaReference(asset);
    const resolved = reference === undefined ? undefined : await resolver.resolve(reference);
    return resolved === undefined ? part : { ...rest, base64: encodeBase64(resolved.bytes) };
  }));
  return { ...document, attrs: { ...document.attrs, litAstDocumentPreservation: {
    ...preservation, meta: { ...meta, preservedXmlResources: { ...resources, parts: inline } } } } };
}

/** @param part - Preserved part. @returns Whether it is held as a reference and is not an image. */
function isReferencedNonImage(part: unknown): part is JsonRecord {
  const record = readRecord(part);
  return record?.asset !== undefined && !String(record.contentType).startsWith("image/");
}

/** @param value - Candidate value. @returns The value as a non-array record, or undefined. */
function readRecord(value: unknown): JsonRecord | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : undefined;
}

/** @param bytes - Binary data. @returns Canonical base64 text without line breaks. */
function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}
