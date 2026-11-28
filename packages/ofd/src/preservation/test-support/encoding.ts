/**
 * Encodes a synthetic XML fixture in the chosen UTF-16 byte order.
 * @param text - Fixture XML.
 * @param littleEndian - Whether to write each code unit low byte first.
 * @param bom - Whether to prepend an encoding signature.
 * @returns Fixture bytes, including supplementary-plane surrogate pairs.
 */
export function encodeUTF16Fixture(text: string, littleEndian: boolean, bom: boolean): Uint8Array<ArrayBuffer> {
  const prefix = bom ? 2 : 0;
  const bytes = new Uint8Array(text.length * 2 + prefix), view = new DataView(bytes.buffer);
  if (bom) view.setUint16(0, 0xfeff, littleEndian);
  for (let index = 0; index < text.length; index++) view.setUint16(prefix + index * 2, text.charCodeAt(index), littleEndian);
  return bytes;
}
