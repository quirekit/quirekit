import type { QuireFillPattern } from "../../core/display-list";
import { formatSvgNumber } from "../format";
import { createSvgNode, serializeSvgNode, type SvgNodeDescription } from "../node";

/** One horizontal run of set bits in a pattern tile, in tile cells. */
interface SvgFillPatternRun {
  /** Tile row. */
  readonly y: number;
  /** First column. */
  readonly x: number;
  /** Run length in cells. */
  readonly width: number;
}

/**
 * Describes the `<pattern>` element that draws one bitmap tile.
 *
 * The pattern uses user-space units with its origin at the coordinate origin, matching the
 * Canvas backend, so adjacent fills continue the same tile grid.
 *
 * @param id - Pattern element id.
 * @param pattern - Bitmap pattern.
 * @returns Pattern element description.
 */
export function describeSvgFillPattern(id: string, pattern: QuireFillPattern): SvgNodeDescription {
  const size = pattern.cellSize;
  const width = formatSvgNumber(8 * size), height = formatSvgNumber(pattern.rows.length * size);
  const runs = readRuns(pattern).map(run => ({ tag: "rect", attrs: {
    x: formatSvgNumber(run.x * size), y: formatSvgNumber(run.y * size),
    width: formatSvgNumber(run.width * size), height: formatSvgNumber(size), fill: pattern.foreground
  } }));
  return { tag: "pattern", attrs: { id, patternUnits: "userSpaceOnUse", x: "0", y: "0", width, height },
    children: [{ tag: "rect", attrs: { width, height, fill: pattern.background } }, ...runs] };
}

/**
 * Creates a `<defs>` element holding one bitmap pattern.
 *
 * @param document - Owner document used to create SVG nodes.
 * @param id - Pattern element id.
 * @param pattern - Bitmap pattern.
 * @returns Definitions element.
 */
export function createSvgFillPatternDefs(document: Document, id: string, pattern: QuireFillPattern): SVGElement {
  return createSvgNode(document, { tag: "defs", attrs: {}, children: [describeSvgFillPattern(id, pattern)] });
}

/**
 * Serializes one bitmap pattern as a `<pattern>` element.
 *
 * @param id - Pattern element id.
 * @param pattern - Bitmap pattern.
 * @returns Pattern markup.
 */
export function serializeSvgFillPattern(id: string, pattern: QuireFillPattern): string {
  return serializeSvgNode(describeSvgFillPattern(id, pattern));
}

/** @param pattern - Bitmap pattern. @returns Runs of set bits, row by row. */
function readRuns(pattern: QuireFillPattern): SvgFillPatternRun[] {
  const runs: SvgFillPatternRun[] = [];
  pattern.rows.forEach((row, y) => {
    for (let x = 0; x < 8; x += 1) {
      if (!(row & (0x80 >> x))) continue;
      let end = x;
      while (end < 8 && row & (0x80 >> end)) end += 1;
      runs.push({ y, x, width: end - x });
      x = end;
    }
  });
  return runs;
}
