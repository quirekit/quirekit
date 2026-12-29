import { formatNumber } from "../formats";
import type { NumberingLevel, NumberingLevels } from "../types";

/** Characters shown before a task. */
export const taskMarkers = { checked: "☑", unchecked: "☐" } as const;

/**
 * Writes a level's marker from its template, each number in the format and language of the level it belongs to.
 *
 * @param level - Level of the marker.
 * @param levels - Levels of the list.
 * @param counters - Current numbers by zero-based level; a missing one shows the level's first number.
 * @returns Marker text.
 */
export function formatMarker(
  level: Pick<NumberingLevel, "format" | "text" | "isLegal">,
  levels: NumberingLevels,
  counters: Readonly<Record<number, number | undefined>>
): string {
  if (level.format === "bullet") return level.text;
  return level.text.replace(/%([1-9])/gu, (_match, digit: string) => {
    const index = Number(digit) - 1;
    const referenced = levels[index];
    const value = counters[index] ?? referenced?.start ?? 1;
    if (referenced === undefined) return String(value);
    // A bullet level has no number to show inside another level's text.
    if (referenced.format === "bullet") return "";
    return formatNumber(level.isLegal ? "decimal" : referenced.format, value, referenced);
  });
}
