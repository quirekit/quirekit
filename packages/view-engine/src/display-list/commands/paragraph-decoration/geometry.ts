import type { QuireRect } from "@quirekit/renderer";
import type { QuireLayoutNode } from "../../../layout";
import type { QuireParagraphDecoration } from "../../../layout/engine/block-types";
import type { ParagraphFragmentBorders } from "./types";

/** @param node - Paragraph snapshot. @returns Decoration bounds without changing text wrapping or selection. */
export function paragraphDecorationRect(node: QuireLayoutNode): QuireRect {
  const rect = node.inlineLayoutRect ?? node.rect;
  const decoration = node.paragraphDecoration;
  const height = rect.height + (decoration?.blockEndExtension ?? 0);
  if (decoration?.inlineOffset === undefined || decoration.inlineSize === undefined) return { ...rect, height };
  return { x: rect.x + decoration.inlineOffset, y: rect.y, width: decoration.inlineSize, height };
}

/** @param decoration - Complete paragraph metadata. @returns Visible physical borders; hidden page edges cannot extend neighbours. */
export function visibleParagraphBorders(decoration: QuireParagraphDecoration): ParagraphFragmentBorders {
  // Inside a border group the between border replaces the top border and only the last paragraph closes the box.
  const top = decoration.joinsPrevious ? decoration.between : decoration.top;
  return {
    ...(decoration.firstFragment && top ? { top } : {}),
    ...(decoration.lastFragment && !decoration.joinsNext && decoration.bottom ? { bottom: decoration.bottom } : {}),
    ...(decoration.left ? { left: decoration.left } : {}),
    ...(decoration.right ? { right: decoration.right } : {})
  };
}

/**
 * Paints the gap inside a border without expanding unbordered paragraph shading.
 * @param rect - Unchanged text decoration rectangle.
 * @param borders - Visible fragment edges only.
 * @returns Fill bounds reaching the inner border edges.
 */
export function paragraphShadingRect(rect: QuireRect, borders: ParagraphFragmentBorders): QuireRect {
  const left = borders.left?.space ?? 0;
  const right = borders.right?.space ?? 0;
  const top = borders.top?.space ?? 0;
  const bottom = borders.bottom?.space ?? 0;
  return { x: rect.x - left, y: rect.y - top, width: rect.width + left + right, height: rect.height + top + bottom };
}
