import type { QuireRect } from "@quirekit/renderer";
import type { QuirePageGeometry, QuireResolvedPageGeometry } from "./types";
import { resolveQuirePageBorders } from "./borders";

/**
 * Resolves a page geometry template for one page index.
 *
 * @param pageGeometry - Geometry template for the first page.
 * @param pageIndex - Zero-based page index to resolve.
 * @returns Page and body rectangles translated into document layout space.
 */
export function resolveQuirePageGeometryForIndex(
  pageGeometry: QuirePageGeometry,
  pageIndex: number
): QuireResolvedPageGeometry {
  const yOffset =
    Math.max(0, pageIndex) * (pageGeometry.pageRect.height + (pageGeometry.pageGap ?? 0));
  const bodyRect = narrowQuireFirstPageBody(
    translateQuireRect(resolveQuirePageBodyRect(pageGeometry, pageIndex), yOffset),
    pageIndex === 0 ? pageGeometry.firstPageBodyTop : undefined,
    pageIndex === 0 ? pageGeometry.firstPageBodyBottom : undefined
  );
  const columns = pageGeometry.columns?.columns;
  const margins = pageGeometry.marginRectVariants;
  const marginRect = margins && translateQuireRect(resolveQuirePageBodyRect(pageGeometry, pageIndex, margins), yOffset);
  const pageRect = translateQuireRect(pageGeometry.pageRect, yOffset);
  // Borders measured from the text follow the page margins, not a body narrowed by bands or earlier sections.
  const textRect = marginRect ?? translateQuireRect(resolveQuirePageBodyRect(pageGeometry, pageIndex), yOffset);
  const borders = pageGeometry.borders && resolveQuirePageBorders(pageGeometry.borders, pageRect,
    pageGeometry.writingMode === undefined ? textRect : { ...textRect, width: textRect.height, height: textRect.width }, pageIndex);

  return {
    pageRect,
    ...(pageGeometry.writingMode === undefined ? {} : { writingMode: pageGeometry.writingMode }),
    ...(borders === undefined ? {} : { borders }),
    ...(pageGeometry.notesBeneathText === true && (columns === undefined || columns.length < 2) ? { notesBeneathText: true } : {}),
    bodyRect,
    ...(marginRect && (marginRect.x !== bodyRect.x || marginRect.y !== bodyRect.y
      || marginRect.width !== bodyRect.width || marginRect.height !== bodyRect.height) ? { marginRect } : {}),
    ...(columns === undefined || columns.length < 2
      ? {}
      : {
          columnRects: columns.map((column) => ({
            x: bodyRect.x + column.offset,
            y: bodyRect.y,
            width: column.width,
            height: bodyRect.height
          }))
        })
  };
}

/**
 * Selects the first-page-coordinate body rectangle for one physical page.
 *
 * @param pageGeometry - Clone-safe page geometry template.
 * @param pageIndex - Zero-based physical page index.
 * @param variants - Page-parity rectangles for either physical margins or available flow.
 * @returns Selected body rectangle before document-space translation.
 */
function resolveQuirePageBodyRect(
  pageGeometry: QuirePageGeometry,
  pageIndex: number,
  variants = pageGeometry.bodyRectVariants
): QuireRect {
  if (variants === undefined) {
    return pageGeometry.bodyRect;
  }
  if (pageIndex <= 0) {
    return variants.first ?? variants.odd ?? pageGeometry.bodyRect;
  }
  if (pageIndex % 2 === 1) {
    return variants.even ?? pageGeometry.bodyRect;
  }
  return variants.odd ?? pageGeometry.bodyRect;
}

/**
 * Narrows the first page's body to the band left free by content already on the page.
 *
 * @param bodyRect - Resolved body rectangle.
 * @param top - Document-space body top, or undefined to keep the top.
 * @param bottomEdge - Document-space body bottom, or undefined to keep the bottom.
 * @returns Body rectangle never extending beyond its original edges.
 */
function narrowQuireFirstPageBody(
  bodyRect: QuireRect,
  top: number | undefined,
  bottomEdge: number | undefined
): QuireRect {
  const originalBottom = bodyRect.y + bodyRect.height;
  const bottom = bottomEdge === undefined ? originalBottom : Math.min(originalBottom, bottomEdge);
  const y = top === undefined ? bodyRect.y : Math.min(Math.max(top, bodyRect.y), bottom);
  return y === bodyRect.y && bottom === originalBottom ? bodyRect : { ...bodyRect, y, height: Math.max(0, bottom - y) };
}

/**
 * Translates a rectangle vertically.
 *
 * @param rect - Rectangle to translate.
 * @param yOffset - Vertical offset in CSS pixels.
 * @returns Translated rectangle.
 */
function translateQuireRect(rect: QuireRect, yOffset: number): QuireRect {
  return {
    x: rect.x,
    y: rect.y + yOffset,
    width: rect.width,
    height: rect.height
  };
}
