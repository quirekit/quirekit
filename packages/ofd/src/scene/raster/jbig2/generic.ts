import { OFDSourceError } from "../../../preservation/error";
import { JBIG2ArithmeticDecoder } from "./arithmetic";
import type { JBIG2Bitmap } from "../types";

/** Fixed pixels of template 0 as [dx, dy, bit], in the bit positions T.88 6.2.5.3 assigns them. */
const template0: readonly (readonly [number, number, number])[] = [
  [-1, -2, 14],
  [0, -2, 13],
  [1, -2, 12],
  [-2, -1, 9],
  [-1, -1, 8],
  [0, -1, 7],
  [1, -1, 6],
  [2, -1, 5],
  [-4, 0, 3],
  [-3, 0, 2],
  [-2, 0, 1],
  [-1, 0, 0]
];
/** Bits of the four adaptive pixels of template 0, A1 to A4. */
const adaptiveBits = [4, 10, 11, 15] as const;
/** Context that codes "this row repeats the row above" for template 0. */
const typicalPredictionContext = 0x9b25;

/**
 * Decodes an arithmetic-coded generic region with template 0, the coding OFD producers use for bilevel images.
 * @param data - Segment data.
 * @param start - First coded byte.
 * @param end - End of the coded bytes.
 * @param width - Region width in pixels.
 * @param height - Region height in pixels.
 * @param typical - Whether typical prediction is on.
 * @param adaptive - The four adaptive pixel offsets [dx, dy].
 * @returns The region, 1 meaning black.
 */
export function decodeJBIG2Generic(
  data: Uint8Array,
  start: number,
  end: number,
  width: number,
  height: number,
  typical: boolean,
  adaptive: readonly (readonly [number, number])[]
): JBIG2Bitmap {
  if (!(width > 0 && height > 0 && width * height <= 64_000_000)) {
    throw new OFDSourceError("JBIG2 图像尺寸无效。");
  }

  const pixels = new Uint8Array(width * height);
  const decoder = new JBIG2ArithmeticDecoder(data, start, end, 1 << 16);
  const at = (x: number, y: number) => (x >= 0 && x < width && y >= 0 ? pixels[y * width + x]! : 0);
  const offsets = [
    ...template0,
    ...adaptive.map(([dx, dy], index) => [dx, dy, adaptiveBits[index]!] as const)
  ];
  let repeat = 0;

  for (let y = 0; y < height; y++) {
    // Typical prediction: one decision per row says whether it copies the row above.
    if (typical) {
      repeat ^= decoder.decode(typicalPredictionContext);
      if (repeat) {
        if (y) {
          pixels.copyWithin(y * width, (y - 1) * width, y * width);
        }
        continue;
      }
    }
    for (let x = 0; x < width; x++) {
      let context = 0;
      for (const [dx, dy, bit] of offsets) {
        context |= at(x + dx, y + dy) << bit;
      }
      pixels[y * width + x] = decoder.decode(context);
    }
  }
  return { width, height, pixels };
}
