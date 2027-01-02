import { strFromU8, strToU8, unzlibSync, zlibSync } from "fflate";
import type { QuireMediaEditableSource } from "../types";
import { concatBytes, encodePngChunk, pngSignature, readPngChunks, type PngChunk } from "./png";
import { isQuireMediaEditableSource, quireMediaEditableSourceMaxLength } from "./validate";

/** PNG `iTXt` keyword that carries an editable source inside its own rendering. */
const editableSourceKeyword = "quirekit-source";

/**
 * Checks the container before flattening the bitmap. Unknown editor versions
 * still own their source and must survive resampling by an older reader.
 * @param png - PNG rendering proposed for static compression.
 * @returns Whether the PNG has neither an animation nor an editable source.
 */
export function canResampleQuireMediaPng(png: Uint8Array): boolean {
  const chunks = readPngChunks(png);
  return chunks?.[0]?.type === "IHDR" && !chunks.some(chunk => chunk.type === "acTL" || isEditableSourceChunk(chunk));
}

/**
 * Writes an editable source into a PNG rendering as a compressed `iTXt` chunk.
 *
 * The chunk follows `IHDR`; any earlier QuireKit source chunk is replaced. Word
 * keeps media bytes untouched when a picture is moved or resized, so the source
 * survives a round trip through Word, PowerPoint and WPS.
 *
 * @param png - PNG bytes.
 * @param source - Editable source to embed.
 * @returns PNG bytes carrying the source, or the input when it is not a PNG.
 */
export function embedQuireMediaEditableSource(
  png: Uint8Array,
  source: QuireMediaEditableSource
): Uint8Array {
  const chunks = readPngChunks(png);
  if (chunks === undefined || chunks[0]?.type !== "IHDR") return png;
  const text = zlibSync(strToU8(JSON.stringify(source)));
  const header = strToU8(`${editableSourceKeyword}\u0000`);
  // Compression flag 1 and method 0 (zlib), then empty language tag and translated keyword.
  const data = concatBytes([header, Uint8Array.of(1, 0, 0, 0), text]);
  const kept = chunks.filter((chunk) => !isEditableSourceChunk(chunk));
  return concatBytes([
    Uint8Array.from(pngSignature),
    png.subarray(kept[0]!.start, kept[0]!.end),
    encodePngChunk("iTXt", data),
    ...kept.slice(1).map((chunk) => png.subarray(chunk.start, chunk.end))
  ]);
}

/**
 * Reads and removes an embedded editable source from a PNG rendering.
 *
 * @param png - PNG bytes, possibly carrying a QuireKit source chunk.
 * @returns PNG bytes without the chunk, plus the source when it is valid.
 */
export function extractQuireMediaEditableSource(png: Uint8Array): {
  readonly bytes: Uint8Array;
  readonly editableSource?: QuireMediaEditableSource;
} {
  const chunks = readPngChunks(png);
  const chunk = chunks?.find(isEditableSourceChunk);
  if (chunks === undefined || chunk === undefined) return { bytes: png };
  try {
    const separator = chunk.data.indexOf(0);
    // Keyword, compression flag and method, then the two null-terminated tags.
    let offset = separator + 3;
    offset = chunk.data.indexOf(0, offset) + 1;
    offset = chunk.data.indexOf(0, offset) + 1;
    const compressed = chunk.data[separator + 1] === 1;
    const body = chunk.data.subarray(offset);
    const json = strFromU8(compressed ? unzlibSync(body) : body);
    if (json.length > quireMediaEditableSourceMaxLength) return { bytes: png };
    const source: unknown = JSON.parse(json);
    if (!isQuireMediaEditableSource(source)) return { bytes: png };
    const kept = chunks.filter((candidate) => candidate !== chunk);
    return {
      bytes: concatBytes([Uint8Array.from(pngSignature), ...kept.map((candidate) => png.subarray(candidate.start, candidate.end))]),
      editableSource: source as QuireMediaEditableSource
    };
  } catch {
    return { bytes: png };
  }
}

/**
 * @param chunk - PNG chunk.
 * @returns Whether it is the QuireKit editable source `iTXt` chunk.
 */
function isEditableSourceChunk(chunk: PngChunk): boolean {
  if (chunk.type !== "iTXt") return false;
  const separator = chunk.data.indexOf(0);
  return separator > 0 && strFromU8(chunk.data.subarray(0, separator)) === editableSourceKeyword;
}

