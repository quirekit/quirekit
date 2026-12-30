import { readMindMapDocument, serializeMindMap } from "./document";
import type { MindMapDocument } from "./types";
import { readRecord } from "./validation";

/**
 * Opens a single map without interpreting a damaged envelope as a different format.
 * @param source - UTF-8 file contents decoded as text, with an optional BOM.
 * @param expected - Require the native QMind envelope when the caller selected a QMind file.
 * @returns Validated editable document, retaining the inner version, revision and topic identities.
 */
export function parseMindMapFile(source: string, expected?: "qmind"): MindMapDocument {
  const text = source.replace(/^\uFEFF/u, "");
  if (text.length > 5_000_000) throw new RangeError("qmind: JSON budget exceeded");
  const input: unknown = JSON.parse(text);
  if (expected === "qmind" || (input && typeof input === "object" && ("format" in input || "mindMap" in input))) {
    const file = readRecord(input, ["format", "version", "mindMap"], "qmind");
    if (file.format !== "qmind" || file.version !== 1) throw new TypeError("qmind: unsupported format or version");
    const map = readMindMapDocument(file.mindMap);
    // Native readers bound the inner document separately from whitespace and file metadata.
    if (JSON.stringify(file.mindMap).length > 4_000_000) throw new RangeError("document: JSON budget exceeded");
    return map;
  }
  if (text.length > 4_000_000) throw new RangeError("document: JSON budget exceeded");
  return readMindMapDocument(input);
}

/**
 * Writes the single-map file used by the native QMind editor. The inner editor and embed codecs stay unchanged.
 * @param document - Current editable source.
 * @returns Version-one QMind JSON in the same field order as Rust.
 */
export function serializeQmind(document: MindMapDocument): string {
  return '{"format":"qmind","version":1,"mindMap":' + serializeMindMap(document) + "}";
}
