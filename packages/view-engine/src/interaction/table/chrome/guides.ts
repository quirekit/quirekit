import {
  buildQuireTablePaintModel,
  type QuireTableLineSegment
} from "@quirekit/layout/table";
import { createQuireTableBorderPaintCoverage } from "./border-coverage";
import type { QuireTableLayoutSnapshot, QuireTablePaintModelStore } from "../../../layout/engine/table";
import type { QuireTableChromeGuide } from "./types";

/**
 * Derives editor-only guide segments for semantic cell edges without paint.
 *
 * @param table - Page-local Table snapshot.
 * @param paintModels - Optional per-view paint models shared across frames.
 * @returns Deduplicated document-space guide segments.
 */
export function createTableMissingBorderGuides(
  table: QuireTableLayoutSnapshot,
  paintModels?: QuireTablePaintModelStore
): readonly QuireTableChromeGuide[] {
  const paint = paintModels?.read(table) ?? buildQuireTablePaintModel(table);
  const isCoveredByPaint = createQuireTableBorderPaintCoverage(paint.borders);
  const guides = new Map<string, QuireTableChromeGuide>();

  for (const cell of table.cells) {
    const candidates = createCellEdgeLines(cell.rect);

    for (const candidate of candidates) {
      if (isCoveredByPaint(candidate.line)) {
        continue;
      }

      const key = guideKey(candidate.orientation, candidate.line);
      if (!guides.has(key)) {
        guides.set(key, {
          id: `${table.fragmentId}:guide:${key}`,
          orientation: candidate.orientation,
          rect: lineToRect(candidate.line)
        });
      }
    }
  }

  return [...guides.values()];
}

/**
 * Creates four physical edge candidates for one cell rectangle.
 *
 * @param rect - Page-local cell rectangle.
 * @returns Axis-aligned cell edge lines.
 */
function createCellEdgeLines(
  rect: QuireTableLayoutSnapshot["cells"][number]["rect"]
): readonly {
  readonly orientation: QuireTableChromeGuide["orientation"];
  readonly line: QuireTableLineSegment;
}[] {
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;

  return [
    {
      orientation: "horizontal",
      line: { from: { x: rect.x, y: rect.y }, to: { x: right, y: rect.y } }
    },
    {
      orientation: "vertical",
      line: { from: { x: right, y: rect.y }, to: { x: right, y: bottom } }
    },
    {
      orientation: "horizontal",
      line: { from: { x: rect.x, y: bottom }, to: { x: right, y: bottom } }
    },
    {
      orientation: "vertical",
      line: { from: { x: rect.x, y: rect.y }, to: { x: rect.x, y: bottom } }
    }
  ];
}

/**
 * Converts one line into the zero-thickness rectangle used by chrome projection.
 *
 * @param line - Axis-aligned line in document space.
 * @returns Document-space line rectangle.
 */
function lineToRect(
  line: QuireTableLineSegment
): QuireTableChromeGuide["rect"] {
  return {
    x: Math.min(line.from.x, line.to.x),
    y: Math.min(line.from.y, line.to.y),
    width: Math.abs(line.to.x - line.from.x),
    height: Math.abs(line.to.y - line.from.y)
  };
}

/**
 * Creates a stable geometry key for deduplicating shared cell edges.
 *
 * @param orientation - Physical guide orientation.
 * @param line - Candidate line.
 * @returns Rounded stable key.
 */
function guideKey(
  orientation: QuireTableChromeGuide["orientation"],
  line: QuireTableLineSegment
): string {
  const rect = lineToRect(line);
  return [
    orientation,
    roundCoordinate(rect.x),
    roundCoordinate(rect.y),
    roundCoordinate(rect.width),
    roundCoordinate(rect.height)
  ].join(":");
}

/**
 * Rounds one coordinate for stable geometry identity.
 *
 * @param value - Coordinate to round.
 * @returns Millipixel-rounded coordinate.
 */
function roundCoordinate(value: number): number {
  return Math.round(value * 1000) / 1000;
}
