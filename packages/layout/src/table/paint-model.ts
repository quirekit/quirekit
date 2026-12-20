import type {
  QuireTableBackgroundPaint,
  QuireTableCellGeometry,
  QuireTableGeometrySnapshot,
  QuireTablePaintModel
} from "./types";
import { resolveQuireTableBorderSegments } from "./border";
import { resolveQuireTableCellClip } from "./cell-clip";
import { mergeAdjacentQuireTableBorderPaints } from "./border/paint/merge";
import { createHorizontalBandOffsetResolver } from "./border/paint/band";
import { createPhysicalBorderPaint } from "./border/paint/physical";
import { createDiagonalBorderPaints } from "./paint/diagonal-borders";

/**
 * Builds a renderer-neutral C1 table paint model from table geometry.
 *
 * @param snapshot - Table layout snapshot to paint.
 * @returns Paint model containing backgrounds, content clips, and solid borders.
 */
export function buildQuireTablePaintModel(
  snapshot: QuireTableGeometrySnapshot
): QuireTablePaintModel {
  const bandOffset = createHorizontalBandOffsetResolver(snapshot);
  return {
    backgrounds: [
      ...createTableBackground(snapshot),
      ...createCellBackgrounds(snapshot)
    ],
    contentClips: snapshot.cells.map((cell) => ({
      id: `${cell.id}:clip`,
      semanticCellId: cell.semanticCellId,
      rect: resolveQuireTableCellClip(cell.rect, cell.contentRect)
    })),
    borders: [
      ...mergeAdjacentQuireTableBorderPaints(
        resolveQuireTableBorderSegments({ snapshot }).flatMap((segment) =>
          createPhysicalBorderPaint(segment, bandOffset(segment), (snapshot.cellSpacing ?? 0) <= 0)
        )
      ),
      ...createDiagonalBorderPaints(snapshot)
    ]
  };
}

/**
 * Creates the table-level background paint descriptor. A table without its own color is transparent, as in Word,
 * so the page color and behind-text drawings show through.
 *
 * @param snapshot - Table layout snapshot to inspect.
 * @returns The table background, or nothing when the table has no color.
 */
function createTableBackground(
  snapshot: QuireTableGeometrySnapshot
): readonly QuireTableBackgroundPaint[] {
  const fillStyle = snapshot.style.backgroundColor;
  if (!fillStyle) return [];
  return [{
    id: `${snapshot.geometryId}:background`,
    range: snapshot.tableRange,
    rect: snapshot.rect,
    fillStyle
  }];
}

/**
 * Creates cell background descriptors for cells with concrete shading fills.
 *
 * @param snapshot - Table layout snapshot to inspect.
 * @returns Cell background paint descriptors in source cell order.
 */
function createCellBackgrounds(
  snapshot: QuireTableGeometrySnapshot
): readonly QuireTableBackgroundPaint[] {
  return snapshot.cells.flatMap((cell) => {
    const fillStyle = resolveCellBackgroundFill(cell);

    return fillStyle === null
      ? []
      : [{
          id: `${cell.id}:background`,
          range: cell.range,
          rect: cell.rect,
          fillStyle,
          ...(cell.shading?.paintPattern ? { pattern: cell.shading.paintPattern } : {})
        }];
  });
}

/**
 * Resolves a cell background fill into a CSS-like paint color.
 *
 * Structured shading owns the richer source metadata, while `backgroundColor` is a
 * CSS-compatible shortcut used by simpler adapters. Prefer concrete shading and
 * fall back to the shortcut only when shading has no concrete fill.
 *
 * @param cell - Cell fragment whose background should be inspected.
 * @returns Paint color, or null when the cell has no concrete fill.
 */
function resolveCellBackgroundFill(cell: QuireTableCellGeometry): string | null {
  return resolveColorFill(cell.shading?.paintFill) ??
    resolveColorFill(cell.shading?.fill) ??
    resolveColorFill(cell.backgroundColor ?? null);
}

/**
 * Resolves a source color token into a CSS-like paint color.
 *
 * @param fill - Source fill token.
 * @returns Paint color, or null when the token is not concrete.
 */
function resolveColorFill(fill: string | null | undefined): string | null {
  if (!fill || fill === "auto") {
    return null;
  }

  return /^[0-9a-f]{6}$/iu.test(fill) ? `#${fill}` : fill;
}
