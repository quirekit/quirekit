/**
 * Reconstructs an indexed scanline a byte at a time. Packed pixels share a byte, so the left
 * predictor is always one byte back, even at 1, 2 or 4 bits per pixel.
 * @param width - Visible pixels per row.
 * @param depth - Bits per palette index.
 * @param entries - PLTE entry count.
 * @returns Streaming validator for filtered bytes including each row's initial filter.
 */
export function indexedPixelCheck(width: number, depth: number, entries: number): (byte: number) => boolean {
  const row = new Uint8Array(Math.ceil(width * depth / 8));
  const mask = (1 << depth) - 1;
  let offset = -1, filter = 0, diagonal = 0;
  return byte => {
    if (offset < 0) {
      filter = byte;
      offset = diagonal = 0;
      return true;
    }
    // Update in place. The previous row's last overwritten value is the next pixel's upper left.
    const above = row[offset]!, left = offset ? row[offset - 1]! : 0;
    const prediction = filter === 0 ? 0 : filter === 1 ? left : filter === 2 ? above
      : filter === 3 ? (left + above) >>> 1 : paeth(left, above, diagonal);
    const packed = (byte + prediction) & 255;
    diagonal = above;
    row[offset] = packed;
    const bits = Math.min(8, width * depth - offset * 8);
    for (let used = 0; used < bits; used += depth) {
      if (((packed >>> (8 - used - depth)) & mask) >= entries) return false;
    }
    if (++offset === row.length) offset = -1;
    return true;
  };
}

/**
 * @param left - Previous reconstructed byte in this row.
 * @param above - Same column of the previous row.
 * @param diagonal - Upper left byte.
 * @returns Closest neighbour, preferring left then above in a tie.
 */
function paeth(left: number, above: number, diagonal: number): number {
  const prediction = left + above - diagonal;
  const a = Math.abs(prediction - left), b = Math.abs(prediction - above), c = Math.abs(prediction - diagonal);
  return a <= b && a <= c ? left : b <= c ? above : diagonal;
}
