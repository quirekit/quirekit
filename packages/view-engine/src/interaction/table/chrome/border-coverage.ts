import type {
  QuireTableBorderPaint,
  QuireTableLineSegment
} from "@quirekit/layout/table";
import type { QuireTableBorderPaintCoverage } from "./types";

const geometryEpsilon = 0.01;

/** One painted border reduced to its axis coordinates. */
interface PaintSpan {
  /** Coordinate across the line: y for horizontal, x for vertical. */
  readonly fixed: number;
  /** Lower coordinate along the line. */
  readonly start: number;
  /** Upper coordinate along the line. */
  readonly end: number;
}

/** Painted spans of one orientation, bucketed by rounded fixed coordinate. */
interface OrientationSpans {
  /** Spans keyed by `Math.round(fixed)`. */
  readonly buckets: Map<number, PaintSpan[]>;
  /** Every span of the orientation, scanned when a candidate coordinate is not finite. */
  readonly all: PaintSpan[];
  /** Spans whose fixed coordinate is not finite and therefore match any candidate. */
  readonly unbucketed: PaintSpan[];
}

/**
 * Indexes resolved border paints so each guide candidate only checks paints on
 * its own line.
 *
 * Buckets use the rounded fixed coordinate. The tolerance is far below one
 * pixel, so every paint within tolerance of a candidate sits in the candidate's
 * bucket or an adjacent one, and the answer equals a scan of every paint.
 *
 * @param paints - Effective border paints after conflict resolution.
 * @returns Coverage query for candidate cell edges.
 */
export function createQuireTableBorderPaintCoverage(
  paints: readonly QuireTableBorderPaint[]
): QuireTableBorderPaintCoverage {
  const horizontal = createOrientationSpans();
  const vertical = createOrientationSpans();

  for (const paint of paints) {
    const line = { from: paint.from, to: paint.to };
    const isLineHorizontal = isHorizontal(line);
    const span = toSpan(line, isLineHorizontal);
    const spans = isLineHorizontal ? horizontal : vertical;
    spans.all.push(span);
    if (Number.isFinite(span.fixed)) {
      const key = Math.round(span.fixed);
      const bucket = spans.buckets.get(key);
      if (bucket === undefined) spans.buckets.set(key, [span]);
      else bucket.push(span);
    }
    else {
      spans.unbucketed.push(span);
    }
  }

  return (candidate) => {
    const isCandidateHorizontal = isHorizontal(candidate);
    const target = toSpan(candidate, isCandidateHorizontal);
    const spans = isCandidateHorizontal ? horizontal : vertical;

    if (!Number.isFinite(target.fixed)) {
      return spans.all.some((span) => covers(span, target));
    }

    const key = Math.round(target.fixed);
    return [key - 1, key, key + 1].some((neighbor) =>
      (spans.buckets.get(neighbor) ?? []).some((span) => covers(span, target)))
      || spans.unbucketed.some((span) => covers(span, target));
  };
}

/**
 * Creates empty span storage for one orientation.
 *
 * @returns Empty orientation spans.
 */
function createOrientationSpans(): OrientationSpans {
  return { buckets: new Map(), all: [], unbucketed: [] };
}

/**
 * Reduces a line to its fixed coordinate and covered interval.
 *
 * @param line - Axis-aligned line.
 * @param horizontal - Whether the line is treated as horizontal.
 * @returns Axis coordinates of the line.
 */
function toSpan(line: QuireTableLineSegment, horizontal: boolean): PaintSpan {
  return horizontal
    ? { fixed: line.from.y, start: Math.min(line.from.x, line.to.x), end: Math.max(line.from.x, line.to.x) }
    : { fixed: line.from.x, start: Math.min(line.from.y, line.to.y), end: Math.max(line.from.y, line.to.y) };
}

/**
 * Checks whether one painted span covers a candidate on the same line.
 *
 * @param paint - Painted span.
 * @param candidate - Candidate span.
 * @returns Whether the paint lies on the candidate line and spans it completely.
 */
function covers(paint: PaintSpan, candidate: PaintSpan): boolean {
  if (Math.abs(paint.fixed - candidate.fixed) > geometryEpsilon) return false;
  return paint.start <= candidate.start + geometryEpsilon
    && paint.end >= candidate.end - geometryEpsilon;
}

/**
 * Checks whether a line is horizontal within layout tolerance.
 *
 * @param line - Line to inspect.
 * @returns Whether both y coordinates are equal.
 */
function isHorizontal(line: QuireTableLineSegment): boolean {
  return Math.abs(line.from.y - line.to.y) <= geometryEpsilon;
}
