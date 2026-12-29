import type { MindEditorTranslate } from "../../locale/types";
import type { MindEditorAnnotationColor } from "./types";

/** Restrained presets for relations, summaries and boundaries; the theme accent comes first. */
export const mindEditorAnnotationColors: readonly MindEditorAnnotationColor[] = Object.freeze([
  { value: undefined, label: "colorDefault" }, { value: "#64748b", label: "colorGray" }, { value: "#e5484d", label: "colorRed" },
  { value: "#f76b15", label: "colorOrange" }, { value: "#30a46c", label: "colorGreen" }, { value: "#8e4ec6", label: "colorPurple" },
]);

/** Shared labels and glyphs for annotation selection, including the property panel heading. */
export const mindEditorAnnotationKinds = {
  relation: {icon:"mindRelation",label:"relationship"},
  summary: {icon:"mindSummary",label:"summary"},
  boundary: {icon:"mindBoundary",label:"boundary"},
} as const;

/** Initial picker sample when the caption inherits the map's theme. */
export const mindAnnotationDefaultColor = "#4855ec";
/** Explicit choices only. Resetting to the theme is its own control. */
export const mindAnnotationSwatches = mindEditorAnnotationColors.flatMap(item => item.value ? [item.value] : []);

/** @param value - Six-digit color. @param t - Scoped workspace translator.
 * @returns Localized swatch name or the user's exact custom value. */
export function mindAnnotationColorName(value: string, t: MindEditorTranslate): string {
  const item = mindEditorAnnotationColors.find(option => option.value === value);
  return item ? t(item.label) : value;
}
