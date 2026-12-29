import type { NumberingLevel, NumberingLevels } from "../types";

/**
 * Advances one list's counters to its next paragraph.
 *
 * @param values - Counters of the list, changed in place.
 * @param index - Zero-based level of the paragraph.
 * @param levels - Levels of the list.
 * @param startOverride - Number the paragraph restarts at, or null.
 */
export function advanceCounters(
  values: Array<number | undefined>,
  index: number,
  levels: NumberingLevels,
  startOverride: number | null
): void {
  // A descendant can establish a default ancestor before its first real paragraph.
  // Persist that start so the real ancestor continues it once.
  // Never-restarting children count actual paragraphs separately from virtual prefixes.
  for (let ancestor = 0; ancestor < index; ancestor += 1) {
    const level = levels[ancestor];
    if (values[ancestor] === undefined && level !== undefined && (ancestor === 0 || level.restartAfterLevel !== null)) {
      values[ancestor] = level.start;
    }
  }

  const current = values[index];
  values[index] = startOverride ?? (current === undefined ? levels[index]!.start : current + 1);

  // Undefined stays distinct from zero, so a skipped ancestor can later restart at its own start.
  for (let deeper = index + 1; deeper < values.length; deeper += 1) {
    const level = levels[deeper];
    if (level !== undefined && restartsAfter(level, deeper, index)) values[deeper] = undefined;
  }
}

/**
 * Reports whether a paragraph of one level restarts a deeper level.
 *
 * @param level - Deeper level.
 * @param index - Zero-based index of the deeper level.
 * @param encountered - Zero-based level of the paragraph.
 * @returns Whether the deeper level starts over.
 */
function restartsAfter(level: NumberingLevel, index: number, encountered: number): boolean {
  return level.restartAfterLevel !== null && encountered <= (level.restartAfterLevel ?? index - 1);
}
