import { packValues } from "./payload";
import type { PackedBlock, SparseBlock } from "./types";

export const blockSize = 16384;
export const sparseBytes = blockSize * 19;

/** @returns A writable block. Excel's highest row-major addresses require more than 32 bits. */
export function allocateBlock(): SparseBlock {
  return { keys: new Float64Array(blockSize), values: new Float64Array(blockSize),
    kinds: new Uint8Array(blockSize), formats: new Uint16Array(blockSize) };
}

/** @param block - Complete sorted block with no more pending appends.
 * @param available - Extra bytes permitted while both representations are still live.
 * @returns Run starts and exact scalar payload, or nothing if the sparse representation should be retained. */
export function packPositions(block: SparseBlock, available: number): PackedBlock | undefined {
  const { keys, values, formats } = block;
  const format = formats[0]!;
  let runs = 1, uniform = true, singleByte = true;
  // Estimate the position and format vectors before allocating a second representation.
  for (let i = 0; i < blockSize; i++) {
    if (formats[i] !== format) uniform = false;
    if (formats[i]! > 255) singleByte = false;
    if (i && keys[i] !== keys[i - 1]! + 1 && ++runs > blockSize / 4) return;
  }
  const indexBytes = runs * 10;
  if (available < indexBytes) return;
  const payload = packValues(block, available - indexBytes);
  if (!payload) return;
  const offsets = new Uint16Array(runs), bases = new Float64Array(runs);
  // Each base subtracts the block offset. Adding it back restores the exact position, including gaps.
  for (let i = 0, run = 0; i < blockSize; i++) {
    if (!i || keys[i] !== keys[i - 1]! + 1) {
      offsets[run] = i;
      bases[run++] = keys[i]! - i;
    }
  }
  const bytes = indexBytes + payload.values.byteLength + (payload.tags?.byteLength ?? 0) + (payload.doubles?.byteLength ?? 0);
  // Reuse the existing vector when a temporary copy would exceed the live allocation budget.
  const extra = bytes - (payload.values === values ? values.byteLength : 0);
  const codes = uniform ? undefined : singleByte && extra + blockSize <= available ? new Uint8Array(formats) : formats;
  return { offsets, bases, ...payload, format, formats: codes, bytes: bytes + (codes?.byteLength ?? 0) };
}

/** @param block - Sparse block or finished numeric runs. @param offset - Occupied position inside the block.
 * @returns Exact row-major key in the original worksheet, suitable for a lower-bound search. */
export function position(block: SparseBlock | PackedBlock, offset: number): number {
  if ("keys" in block) return block.keys[offset]!;
  let low = 0, high = block.offsets.length;
  while (low + 1 < high) {
    const middle = (low + high) >>> 1;
    if (block.offsets[middle]! <= offset) low = middle;
    else high = middle;
  }
  return block.bases[low]! + offset;
}
