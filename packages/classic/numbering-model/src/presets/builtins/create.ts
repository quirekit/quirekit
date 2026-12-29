import { numberingPresets } from "@quirekit/numbering";
import { createWordNumberingPresetLevels } from "../../model/preset-levels";
import type { WordNumberingPresetContribution } from "../types";

/**
 * Creates built-in presets through the same public contribution shape as consumers.
 *
 * @returns Fresh complete definitions for built-in list families and gallery presets.
 */
export function createBuiltinWordNumberingPresets(): readonly WordNumberingPresetContribution[] {
  return Object.freeze(numberingPresets.map((preset): WordNumberingPresetContribution => {
    const { id, kind } = preset;
    const levels = createWordNumberingPresetLevels(preset);
    if (preset.scope === "multilevel") return { id, kind, scope: "multilevel", levels };
    // A single level goes to whichever level is active, so it carries no index and never restarts.
    const { level: _level, restartAfterLevel: _restartAfterLevel, ...level } = levels["0"]!;
    return { id, kind, scope: "singleLevel", level: { ...level, restartAfterLevel: null } };
  }));
}
