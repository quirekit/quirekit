import { formatMarker, taskMarkers } from "../marker";
import { advanceCounters } from "./advance";
import type { NumberingCounter, NumberingCounters, NumberingItem } from "./types";

/** Level counters by counter key. */
type Counters = Map<string, Array<number | undefined>>;

/**
 * Creates the counters of one document or region.
 *
 * As Word does, a deleted paragraph keeps its original number while the others are numbered as if every change were
 * accepted. Both counts agree until the first changed paragraph, so documents without changes keep one.
 *
 * @param carry - Numbers at the end of the region before, when this one continues it.
 * @returns Counter for the list paragraphs in document order.
 */
export function createNumberingCounter(carry: NumberingCounters = {}): NumberingCounter {
  const accepted: Counters = new Map(
    Object.entries(carry).map(([key, values]) => [key, values.map(value => value ?? undefined)])
  );
  let original: Counters | undefined;

  /**
   * @param counters - Count to advance.
   * @param item - List paragraph.
   * @returns Advanced level counters.
   */
  const step = (counters: Counters, item: NumberingItem) => {
    const values = counters.get(item.key) ?? [];
    counters.set(item.key, values);
    advanceCounters(values, item.level, item.levels, item.startOverride ?? null);
    return values;
  };

  return {
    next(item) {
      const level = item.levels[item.level];
      if (level === undefined) throw new RangeError(`List level ${item.level} is not defined.`);
      const counted = item.counted ?? "both";
      const checked = item.checked ?? null;
      const kind = checked !== null ? "task" : level.format === "bullet" ? "bullet" : "ordered";
      const task = checked === null ? undefined : checked ? taskMarkers.checked : taskMarkers.unchecked;
      if (counted === "none") return { kind, text: task ?? "", counters: [] };

      if (counted !== "both") original ??= new Map([...accepted].map(([key, values]) => [key, [...values]]));
      const after = counted === "original" ? undefined : step(accepted, item);
      const before = counted === "accepted" || original === undefined ? undefined : step(original, item);
      const values = Object.freeze([...(after ?? before)!]);
      return { kind, text: task ?? formatMarker(level, item.levels, values), value: values[item.level], counters: values };
    },
    counters() {
      return Object.fromEntries([...accepted].map(([key, values]) => [key, Array.from(values, value => value ?? null)]));
    }
  };
}
