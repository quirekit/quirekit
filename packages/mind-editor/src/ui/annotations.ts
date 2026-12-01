import type { MindEditorMessageKey } from "../locale/types";

/** One preset annotation color; undefined follows the theme. */
export interface MindEditorAnnotationColor {
  /** Six-digit color, or undefined for the theme accent. */ readonly value: string | undefined;
  /** Accessible name. */ readonly label: MindEditorMessageKey;
}

/** Restrained presets for relations, summaries and boundaries; the theme accent comes first. */
export const mindEditorAnnotationColors: readonly MindEditorAnnotationColor[] = Object.freeze([
  { value: undefined, label: "colorDefault" }, { value: "#64748b", label: "colorGray" }, { value: "#e5484d", label: "colorRed" },
  { value: "#f76b15", label: "colorOrange" }, { value: "#30a46c", label: "colorGreen" }, { value: "#8e4ec6", label: "colorPurple" },
]);
