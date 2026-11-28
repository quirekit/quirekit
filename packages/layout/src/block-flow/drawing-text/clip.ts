import type { QuireDrawingTextLayoutBox } from "./types";

/**
 * Removes measured lines wholly below the frame. Consumers clip partial glyphs when painting.
 *
 * @param box - Drawing-local measured block or container.
 * @param blockEnd - Bottom of the inner text frame in drawing-local coordinates.
 * @returns Layout tree containing geometry that begins inside the frame.
 */
export function clipQuireDrawingTextLayout<Layout extends QuireDrawingTextLayoutBox>(box: Layout, blockEnd: number): Layout {
  const textFragments = box.textFragments?.filter(fragment => fragment.rect.y < blockEnd);
  const children = box.children?.filter(child => child.rect.y < blockEnd)
    .map(child => clipQuireDrawingTextLayout(child, blockEnd));

  return {
    ...box,
    ...(textFragments === undefined ? {} : { textFragments }),
    ...(children === undefined ? {} : { children })
  };
}
