import { xlsxDarkTableStyles } from "./presets/dark";
import { xlsxLightTableStyles } from "./presets/light";
import { xlsxLightGridTableStyles } from "./presets/light-grid";
import { xlsxMediumTableStyles } from "./presets/medium";
import { xlsxMediumEdgeTableStyles } from "./presets/medium-edges";
import type { XlsxPresetTableStyle } from "./types";

/** Standard ordinary-table recipes, ECMA-376 Part 1 (2016), Annex G, presetTableStyles.xml. */
// The source attachment numbers its preset differentials from 1.
// Source XML SHA-256: 74c6cf73d551bb2bd33a51690d4922095260b6647b2a38fcbc0d6da6c6275d7e
export const xlsxPresetTableStyles: Readonly<Record<string, XlsxPresetTableStyle>> = {
  ...xlsxDarkTableStyles,
  ...xlsxLightTableStyles,
  ...xlsxLightGridTableStyles,
  ...xlsxMediumTableStyles,
  ...xlsxMediumEdgeTableStyles
};
