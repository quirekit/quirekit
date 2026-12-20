/** Tables 6.2.6 c asks a font subset to keep, besides its outlines. */
export const fontTables = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post"];

/**
 * @param data - TrueType or OpenType bytes.
 * @returns Table tags of its directory.
 */
export function sfntTables(data: Uint8Array): Set<string> {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const tags = new Set<string>();

  if (data.length < 12) {
    return tags;
  }

  const count = view.getUint16(4);

  for (let index = 0; index < count && 12 + index * 16 + 4 <= data.length; index++) {
    tags.add(String.fromCharCode(...data.subarray(12 + index * 16, 12 + index * 16 + 4)));
  }
  return tags;
}
