import type { PackedValues, SparseBlock } from "./types";

/** @param value - Signed integer candidate. @returns Whether this exact value needs its original double. */
function needsDouble(value: number): boolean {
  return !Number.isInteger(value) || value > 2147483647 || value < -2147483648 || Object.is(value, -0);
}

/** @param block - Completed block. @param available - Extra bytes available after reserving the position index.
 * @returns Lossless scalar storage, or undefined when the input needs to stay sparse. */
export function packValues(block: SparseBlock, available: number): PackedValues | undefined {
  const { values, kinds } = block;
  let mixed = false, wide = 0;
  // Preserve native errors and unavailable results in the existing five-kind representation.
  for (let i = 0; i < values.length; i++) {
    if (kinds[i]! > 2) return;
    if (kinds[i]) mixed = true;
    else if (needsDouble(values[i]!)) wide++;
  }
  const tagBytes = values.length / 4;
  const narrowBytes = values.length * 4 + (mixed || wide ? tagBytes : 0) + wide * 8;
  const narrow = narrowBytes < values.byteLength + (mixed ? tagBytes : 0) && narrowBytes <= available;
  if (!mixed && (!narrow || !wide)) {
    return { values: narrow ? new Int32Array(values) : values, tags: undefined, doubles: undefined };
  }
  if (available < tagBytes) return;
  const tags = new Uint8Array(tagBytes);
  const payload = narrow ? new Int32Array(values) : values;
  const doubles = narrow && wide ? new Float64Array(wide) : undefined;
  // Two bits per position distinguish numbers, text, booleans and references into the double table.
  for (let i = 0, offset = 0; i < values.length; i++) {
    let tag = kinds[i]!;
    if (doubles && !tag && needsDouble(values[i]!)) {
      doubles[offset] = values[i]!;
      payload[i] = offset++;
      tag = 3;
    }
    tags[i >>> 2] = tags[i >>> 2]! | tag << ((i & 3) * 2);
  }
  return { values: payload, tags, doubles };
}

/** @param block - Indexed cells. @param offset - Occupied position within this block.
 * @returns Original kind and exact payload, keeping the packed double tag distinct from a native error. */
export function scalarAt(block: SparseBlock | PackedValues, offset: number): [number, number] {
  const value = block.values[offset]!;
  if ("kinds" in block) return [block.kinds[offset]!, value];
  const tag = block.tags ? (block.tags[offset >>> 2]! >>> ((offset & 3) * 2)) & 3 : 0;
  return tag === 3 ? [0, block.doubles![value]!] : [tag, value];
}
