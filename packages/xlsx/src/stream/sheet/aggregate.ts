import type { XlsxColumnSummary } from "../types";

/** @returns Compensated summation state for one column or group. */
export function aggregate() {
  return { count: 0, sum: 0, correction: 0, missing: 0, errors: 0, other: 0 };
}

/** @param stats - Retained counters. @param kind - Native value kind. @param value - Numeric payload. */
export function accumulate(stats: ReturnType<typeof aggregate>, kind: number, value: number): void {
  if (kind === 4) stats.missing++;
  else if (kind === 3) stats.errors++;
  else if (kind !== 0) stats.other++;
  else {
    // Accumulate small monetary adjustments even when they straddle much larger amounts.
    const next = stats.sum + value;
    stats.correction += Math.abs(stats.sum) >= Math.abs(value) ? stats.sum - next + value : value - next + stats.sum;
    stats.sum = next;
    stats.count++;
  }
}

/** @param stats - Complete scan counters. @returns Safe display statistics, withholding an unreliable total. */
export function finish({ count, sum, correction, missing, errors, other }: ReturnType<typeof aggregate>): XlsxColumnSummary {
  const total = sum + correction;
  return { count, sum: missing || errors || !Number.isFinite(total) ? null : total, missing, errors, other };
}
