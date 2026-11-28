import {
  areQuireTableBorderCoordinatesClose,
  getQuireTableBorderGeometryEpsilon,
  type QuireTableBorderAxisCandidate
} from "./axis";

/** Atomic interval along one normalized table-border axis. */
export interface QuireTableBorderAxisInterval {
  /** Inclusive interval start along the major axis. */
  readonly start: number;
  /** Inclusive interval end along the major axis. */
  readonly end: number;
}

/**
 * Collects sorted unique endpoints from one collinear candidate group.
 *
 * @param candidates - Axis candidates to inspect.
 * @returns Sorted unique start and end coordinates.
 */
export function collectQuireTableBorderAxisBreakpoints(
  candidates: readonly QuireTableBorderAxisCandidate[]
): readonly number[] {
  const breakpoints: number[] = [];
  const buckets = new Map<number, number[]>();

  for (const candidate of candidates) {
    addUniqueBorderBreakpoint(breakpoints, buckets, candidate.start);
    addUniqueBorderBreakpoint(breakpoints, buckets, candidate.end);
  }

  return breakpoints.sort((left, right) => left - right);
}

/**
 * Checks whether another endpoint falls inside a candidate span.
 *
 * @param candidate - Candidate span to inspect.
 * @param breakpoints - Endpoints collected for the full axis group.
 * @param ordered - Whether the endpoints are sorted and free of NaN, allowing a binary search.
 * @returns True when this candidate must be split.
 */
export function hasInteriorQuireTableBorderAxisBreakpoint(
  candidate: QuireTableBorderAxisCandidate,
  breakpoints: readonly number[],
  ordered = false
): boolean {
  const epsilon = getQuireTableBorderGeometryEpsilon();
  if (!ordered) {
    return breakpoints.some((breakpoint) =>
      breakpoint > candidate.start + epsilon &&
      breakpoint < candidate.end - epsilon
    );
  }
  const index = findFirstIndex(breakpoints.length, (i) => breakpoints[i]! > candidate.start + epsilon);
  return index < breakpoints.length && breakpoints[index]! < candidate.end - epsilon;
}

/**
 * Creates non-empty adjacent intervals from sorted axis endpoints.
 *
 * @param breakpoints - Sorted axis endpoints.
 * @returns Atomic adjacent intervals.
 */
export function createQuireTableBorderAxisIntervals(
  breakpoints: readonly number[]
): readonly QuireTableBorderAxisInterval[] {
  const epsilon = getQuireTableBorderGeometryEpsilon();
  return breakpoints.flatMap((breakpoint, index) => {
    const next = breakpoints[index + 1];
    return next === undefined || next <= breakpoint + epsilon
      ? []
      : [{ start: breakpoint, end: next }];
  });
}

/**
 * Checks whether a candidate fully covers an atomic interval.
 *
 * @param candidate - Candidate span to inspect.
 * @param start - Atomic interval start.
 * @param end - Atomic interval end.
 * @returns True when the candidate contributes to the interval.
 */
export function doesQuireTableBorderAxisCandidateCoverInterval(
  candidate: QuireTableBorderAxisCandidate,
  start: number,
  end: number
): boolean {
  const epsilon = getQuireTableBorderGeometryEpsilon();
  return candidate.start <= start + epsilon && candidate.end >= end - epsilon;
}

/**
 * Groups candidates by the atomic intervals each one fully covers.
 *
 * Interval starts and ends both increase, so the intervals a candidate covers
 * form one contiguous run found by two binary searches with the same
 * comparisons as `doesQuireTableBorderAxisCandidateCoverInterval`.
 *
 * @param candidates - Axis candidates in group order.
 * @param intervals - Sorted atomic intervals built from NaN-free endpoints.
 * @returns For each interval, the covering candidates in group order.
 */
export function groupQuireTableBorderAxisCandidatesByInterval(
  candidates: readonly QuireTableBorderAxisCandidate[],
  intervals: readonly QuireTableBorderAxisInterval[]
): readonly QuireTableBorderAxisCandidate[][] {
  const epsilon = getQuireTableBorderGeometryEpsilon();
  const groups = intervals.map((): QuireTableBorderAxisCandidate[] => []);

  for (const candidate of candidates) {
    const first = findFirstIndex(intervals.length, (i) => candidate.start <= intervals[i]!.start + epsilon);
    const after = findFirstIndex(intervals.length, (i) => !(candidate.end >= intervals[i]!.end - epsilon));
    for (let i = first; i < after; i++) groups[i]!.push(candidate);
  }

  return groups;
}

/**
 * Finds the first index where a monotone predicate turns true.
 *
 * @param length - Number of indexes.
 * @param predicate - False for a prefix of indexes and true for the rest.
 * @returns First true index, or `length` when none is true.
 */
function findFirstIndex(length: number, predicate: (index: number) => boolean): number {
  let low = 0, high = length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (predicate(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}

/**
 * Adds one breakpoint unless an earlier one lies within border geometry tolerance.
 *
 * Finite endpoints are bucketed by tolerance-sized cells, so only nearby
 * buckets are compared; the first endpoint seen in a cluster is kept, exactly
 * as a scan of every earlier endpoint would. Non-finite endpoints are never
 * within tolerance of anything and are always added.
 *
 * @param breakpoints - Mutable breakpoint list.
 * @param buckets - Finite breakpoints keyed by tolerance cell.
 * @param coordinate - Coordinate to add.
 */
function addUniqueBorderBreakpoint(
  breakpoints: number[],
  buckets: Map<number, number[]>,
  coordinate: number
): void {
  if (!Number.isFinite(coordinate)) {
    breakpoints.push(coordinate);
    return;
  }
  const cell = Math.floor(coordinate / getQuireTableBorderGeometryEpsilon());
  for (let neighbor = cell - 2; neighbor <= cell + 2; neighbor++) {
    if (buckets.get(neighbor)?.some((breakpoint) => areQuireTableBorderCoordinatesClose(breakpoint, coordinate))) return;
  }
  breakpoints.push(coordinate);
  const bucket = buckets.get(cell);
  if (bucket === undefined) buckets.set(cell, [coordinate]);
  else bucket.push(coordinate);
}
