import type { Mark } from "@quirekit/pm-model";
import type { MarkRange } from "./types";

/**
 * Collects the ranges where one mark is added or removed and joins
 * consecutive ranges when the text between them already ends up the same
 * way in the target, so the joined step changes nothing else.
 */
export class MarkRuns {
  private readonly open = new Map<Mark, { from: number; to: number }>();
  private readonly done: Array<[Mark, number, number]> = [];
  private readonly longest: number;

  /**
   * Creates the collector.
   *
   * @param target - Target text ranges and inline objects, by start.
   * @param adding - Whether the marks are added (otherwise removed).
   */
  constructor(private readonly target: readonly MarkRange[], private readonly adding: boolean) {
    this.longest = target.reduce((most, range) => Math.max(most, range.to - range.from), 0);
  }

  /**
   * Records one range in document order.
   *
   * @param mark - Mark.
   * @param from - Range start.
   * @param to - Range end.
   */
  add(mark: Mark, from: number, to: number): void {
    const key = [...this.open.keys()].find((other) => other.eq(mark));
    const run = key === undefined ? undefined : this.open.get(key);
    if (run !== undefined && this.gapAgrees(mark, run.to, from)) { run.to = to; return; }
    if (key !== undefined) { this.done.push([key, run!.from, run!.to]); this.open.delete(key); }
    this.open.set(mark, { from, to });
  }

  /**
   * Returns every joined range.
   *
   * @returns Mark with its range.
   */
  runs(): Array<[Mark, number, number]> {
    for (const [mark, run] of this.open) this.done.push([mark, run.from, run.to]);
    this.open.clear();
    return this.done;
  }

  /**
   * Tells whether all target text between two positions already has the
   * mark (when adding) or lacks it (when removing).
   *
   * @param mark - Mark.
   * @param from - Gap start.
   * @param to - Gap end.
   * @returns Whether a step over the gap is harmless.
   */
  private gapAgrees(mark: Mark, from: number, to: number): boolean {
    // Ranges are sorted by start; skip those starting before the gap's longest possible reach.
    let low = 0;
    let high = this.target.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.target[middle]!.from < from - this.longest) low = middle + 1; else high = middle;
    }
    for (let index = low; index < this.target.length && this.target[index]!.from < to; index++) {
      const range = this.target[index]!;
      if (range.to > from && mark.isInSet(range.marks) !== this.adding) return false;
    }
    return true;
  }
}
