import { createWordParagraphDxaMeasurement } from "@quirekit/classic-paragraph-model";
import type { NumberingPreset } from "@quirekit/numbering";
import type { WordNumberingLevel } from "../types";

/**
 * Projects a shared preset's levels into canonical Word levels.
 *
 * @param preset - Preset of the numbering library, measured in twips.
 * @returns Fresh levels keyed by zero-based index.
 */
export function createWordNumberingPresetLevels(preset: NumberingPreset): Record<string, WordNumberingLevel> {
  return Object.fromEntries(preset.levels.map(({ indent, hanging, ...level }, index) => [String(index), {
    level: index,
    ...level,
    paragraphIndentation: {
      start: createWordParagraphDxaMeasurement(indent),
      end: null,
      firstLine: createWordParagraphDxaMeasurement(-hanging)
    }
  }]));
}
