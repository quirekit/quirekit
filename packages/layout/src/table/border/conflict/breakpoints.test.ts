import { describe, expect, it } from "vitest";
import {
  collectQuireTableBorderAxisBreakpoints,
  createQuireTableBorderAxisIntervals,
  doesQuireTableBorderAxisCandidateCoverInterval,
  groupQuireTableBorderAxisCandidatesByInterval,
  hasInteriorQuireTableBorderAxisBreakpoint
} from "./breakpoints";
import { areQuireTableBorderCoordinatesClose, type QuireTableBorderAxisCandidate } from "./axis";

/**
 * Creates a deterministic pseudo-random generator.
 *
 * @param seed - Initial state.
 * @returns Generator of values in [0, 1).
 */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

/**
 * Creates axis candidates whose endpoints cluster within and just outside tolerance.
 *
 * @param seed - Random seed.
 * @param count - Number of candidates.
 * @returns Candidates carrying only the fields the axis helpers read.
 */
function createCandidates(seed: number, count: number): QuireTableBorderAxisCandidate[] {
  const next = random(seed);
  const jitter = [0, 0.0004, -0.0009, 0.001, 0.0011, -0.002, 0.0005];
  const coordinate = () => Math.floor(next() * 40) * 12.5 + jitter[Math.floor(next() * jitter.length)]!;
  return Array.from({ length: count }, (_, order) => {
    const a = coordinate(), b = coordinate();
    return { start: Math.min(a, b), end: Math.max(a, b), order } as QuireTableBorderAxisCandidate;
  });
}

/**
 * Reference endpoint collection: keep the first endpoint of every tolerance cluster, then sort.
 *
 * @param candidates - Axis candidates.
 * @returns Sorted unique endpoints.
 */
function referenceBreakpoints(candidates: readonly QuireTableBorderAxisCandidate[]): number[] {
  const breakpoints: number[] = [];
  for (const candidate of candidates) {
    for (const value of [candidate.start, candidate.end]) {
      if (!breakpoints.some((existing) => areQuireTableBorderCoordinatesClose(existing, value))) breakpoints.push(value);
    }
  }
  return breakpoints.sort((left, right) => left - right);
}

describe("table border axis breakpoints", () => {
  it("match a scan of every endpoint for clustered, infinite and NaN coordinates", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const candidates = createCandidates(seed, 60);
      if (seed % 10 === 0) candidates.push({ start: Number.NEGATIVE_INFINITY, end: 25, order: 60 } as QuireTableBorderAxisCandidate);
      if (seed % 13 === 0) candidates.push({ start: Number.NaN, end: 50, order: 61 } as QuireTableBorderAxisCandidate);

      const breakpoints = collectQuireTableBorderAxisBreakpoints(candidates);
      expect(breakpoints).toEqual(referenceBreakpoints(candidates));

      const ordered = !breakpoints.some(Number.isNaN);
      for (const candidate of candidates) {
        expect(hasInteriorQuireTableBorderAxisBreakpoint(candidate, breakpoints, ordered))
          .toBe(hasInteriorQuireTableBorderAxisBreakpoint(candidate, breakpoints));
      }

      if (!ordered) continue;
      const intervals = createQuireTableBorderAxisIntervals(breakpoints);
      const grouped = groupQuireTableBorderAxisCandidatesByInterval(candidates, intervals);
      intervals.forEach(({ start, end }, index) => {
        expect(grouped[index]).toEqual(candidates.filter((candidate) =>
          doesQuireTableBorderAxisCandidateCoverInterval(candidate, start, end)));
      });
    }
  });
});
