import { formatMarker, type NumberingLevels } from "@quirekit/numbering";
import type { WordNumberingLevel } from "../types";

/** Levels as the numbering library reads them, per immutable definition levels. */
const numberingLevels = new WeakMap<Readonly<Record<string, WordNumberingLevel>>, NumberingLevels>();

/**
 * Reads a definition's levels for counting and markers, taking each level's language from its marker style.
 *
 * @param levels - Definition levels keyed by zero-based index.
 * @returns Levels of the numbering library.
 */
export function readNumberingLevels(levels: Readonly<Record<string, WordNumberingLevel>>): NumberingLevels {
  let read = numberingLevels.get(levels);
  if (read === undefined) {
    read = Object.fromEntries(Object.entries(levels).map(([index, level]) => [
      index, { ...level, language: level.markerStyle?.language }
    ]));
    numberingLevels.set(levels, read);
  }
  return read;
}

/**
 * Expands marker text using each referenced level's format and language.
 *
 * @param level - Level whose marker template is being rendered.
 * @param levels - Effective definition, including ancestors.
 * @param counters - Current sequence values; omitted counters use their level starts.
 * @returns Visible marker shared by document rendering and previews.
 */
export function formatWordNumberingMarker(
  level: WordNumberingLevel,
  levels: Readonly<Record<string, WordNumberingLevel>>,
  counters: Readonly<Record<number, number | undefined>>
): string {
  return formatMarker(level, readNumberingLevels(levels), counters);
}
