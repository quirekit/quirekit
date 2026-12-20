import type { ContentTypes } from '../opc/index.ts';
import type { Part } from './package.ts';

/**
 * Some files store a literal filename in both the ZIP and its relationships,
 * but escape UTF-8 in the manifest alone. Match by encoding the known filename,
 * never by decoding arbitrary URI segments into paths.
 * @param types - Parsed manifest, repaired in place.
 * @param parts - Validated, literal archive names.
 */
export function matchMediaOverrides(types: ContentTypes, parts: readonly Part[]): void {
  if (!types.overrides.some(entry => entry.partName.includes('%'))) return;
  const occupied = new Set(parts.map(part => part.name.toLowerCase()));
  const entries = new Map(types.overrides.map(entry => [entry.partName.toLowerCase(), entry]));
  for (const { name } of parts) {
    if (!/^\/ppt\/media\//iu.test(name) || name.includes('%') || entries.has(name.toLowerCase())) continue;
    const escaped = name.replace(/[ \u0080-\u{10FFFF}]+/gu, match => encodeURIComponent(match)).toLowerCase();
    const entry = entries.get(escaped);
    if (entry && !occupied.has(escaped)) entry.partName = name;
  }
}

/**
 * Limit opaque preservation to known producer leftovers and untyped AVI/MP3 media.
 * No extension-wide default is inferred and no active decoder is selected.
 * @param types - Manifest to complete for the individual entry.
 * @param part - Part lacking a declared type.
 * @returns An opaque type for recognized cases, otherwise null for strict rejection.
 */
export function opaquePartType(types: ContentTypes, part: Part): string | null {
  const { name, data } = part;
  const swap = /^\/ppt\/(?:slides|slideLayouts|slideMasters)\/\.[^/]+\.xml\.swp$/u.test(name)
    && new TextDecoder().decode(data.subarray(0, 6)) === 'b0VIM ';
  if (!swap && !/^\/\[trash\]\/\d+\.dat$/u.test(name) && !/^\/ppt\/media\/[^/]+\.(?:avi|mp3)$/iu.test(name)) return null;
  const contentType = 'application/octet-stream';
  types.overrides.push({ partName: name, contentType });
  return contentType;
}
