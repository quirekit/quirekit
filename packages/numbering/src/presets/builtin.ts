import presets from "./builtin.json" with { type: "json" };
import type { NumberingPreset } from "./types";

/** Built-in list styles in the order galleries show them; every editor reads this one list. */
export const numberingPresets = presets as readonly NumberingPreset[];
