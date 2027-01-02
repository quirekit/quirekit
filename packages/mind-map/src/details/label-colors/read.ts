import { readRecord } from "../../model/validation";
import type { MindMapLabelColorName, MindMapLabelColors } from "../types";
import { isMindMapLabel } from "../validation";

/** Preset label colours, in palette order. A label without one is drawn in the neutral default. */
export const mindMapLabelColorNames: readonly MindMapLabelColorName[] = Object.freeze(["red", "orange", "yellow", "green", "blue", "purple"]);
/** Exact label colours, in the one written form that maps compare. */
export const mindMapLabelColorPattern = "^#[0-9a-f]{6}$";
const exactColor = new RegExp(mindMapLabelColorPattern, "u");
/** Most labels one map can colour. */
const LABEL_COLOR_LIMIT = 1000;

/** @param input - Untrusted label. @param color - Untrusted colour. Rejects labels no topic could carry and unknown colours. */
export function checkMindMapLabelColor(input: string, color: unknown): void {
  if (!isMindMapLabel(input)) throw new TypeError("labelColors: expected trimmed single-line labels of at most 64 characters");
  if (typeof color !== "string" || !(mindMapLabelColorNames as readonly string[]).includes(color) && !exactColor.test(color)) throw new TypeError(`labelColors: unsupported colour for ${input}`);
}

/** @param input - Untrusted label colours. @returns Detached colours in their written order. */
export function readMindMapLabelColors(input: unknown): MindMapLabelColors {
  const value = readRecord(input, Object.keys(input ?? {}), "labelColors"), entries = Object.entries(value);
  if (!entries.length || entries.length > LABEL_COLOR_LIMIT) throw new RangeError(`labelColors: expected 1 to ${LABEL_COLOR_LIMIT} labels`);
  for (const [label, color] of entries) checkMindMapLabelColor(label, color);
  return Object.freeze(Object.fromEntries(entries)) as MindMapLabelColors;
}
