import { create } from "fontkit";

/**
 * Rebuilds the selected TTC face as a standalone sfnt for embedding.
 * @param bytes - Independent collection or standalone font bytes.
 * @param names - Logical family candidates in display order.
 * @param postscriptName - Exact collection member explicitly chosen by the caller.
 * @returns One standalone physical font with its cmap, glyph IDs, metrics and embedding flags intact.
 */
export function standaloneOFDFontFace(bytes: Uint8Array, names: readonly string[], postscriptName?: string): Uint8Array {
  if (new TextDecoder("ascii").decode(bytes.subarray(0, 4)) !== "ttcf") return bytes;
  const input = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = input.getUint32(8);
  if (!count || 12 + count * 4 > bytes.length) throw new Error("Invalid font collection directory.");
  const collection = create(bytes as never);
  if (!("fonts" in collection)) throw new Error("Invalid font collection.");
  const faces = collection.fonts;
  let index = postscriptName ? faces.findIndex(face => face.postscriptName === postscriptName) : -1;
  for (const name of postscriptName ? [] : names) {
    const normalized = name.toLowerCase();
    index = faces.findIndex(face => face.postscriptName?.toLowerCase() === normalized);
    if (index < 0) index = faces.findIndex(face => face.fullName?.toLowerCase() === normalized);
    if (index < 0)
      index = faces.findIndex(
        face =>
          face.familyName?.toLowerCase() === normalized &&
          !face.italicAngle &&
          (face["OS/2"]?.usWeightClass ?? 400) === 400
      );
    if (index < 0) index = faces.findIndex(face => face.familyName?.toLowerCase() === normalized);
    if (index >= 0) break;
  }
  if (index < 0) throw new Error("Requested face is absent from the font collection.");
  const faceOffset = input.getUint32(12 + 4 * index);
  const tables = input.getUint16(faceOffset + 4),
    header = 12 + tables * 16;
  if (!tables || faceOffset + header > bytes.length) throw new Error("Invalid sfnt directory.");
  const entries = [];
  let length = header;
  for (let i = 0; i < tables; i++) {
    const record = faceOffset + 12 + i * 16;
    const offset = input.getUint32(record + 8),
      size = input.getUint32(record + 12);
    if (offset + size > bytes.length) throw new Error("Font table exceeds collection bounds.");
    entries.push({ offset, size });
    length += Math.ceil(size / 4) * 4;
  }
  if (length > bytes.length + tables * 3) throw new Error("Overlapping font collection tables.");

  // Table offsets in a TTC address the collection. A standalone face owns a new directory and a new head checksum.
  const result = new Uint8Array(length),
    output = new DataView(result.buffer);
  result.set(bytes.subarray(faceOffset, faceOffset + header));
  let next = header,
    head = -1;
  for (const [i, entry] of entries.entries()) {
    const record = 12 + i * 16;
    result.set(bytes.subarray(entry.offset, entry.offset + entry.size), next);
    output.setUint32(record + 8, next);
    if (output.getUint32(record) === 0x68656164 && entry.size >= 12) head = next;
    next += Math.ceil(entry.size / 4) * 4;
  }
  if (head < 0) throw new Error("Font collection face has no head table.");
  output.setUint32(head + 8, 0);
  let sum = 0;
  for (let i = 0; i < length; i += 4) sum = (sum + output.getUint32(i)) >>> 0;
  output.setUint32(head + 8, (0xb1b0afba - sum) >>> 0);
  return result;
}
