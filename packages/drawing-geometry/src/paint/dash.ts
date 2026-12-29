import type { DrawingStrokeDash } from "../model/types";

/** Lengths of dashes and gaps in line widths (ECMA-376 Part 1, 20.1.10.49 ST_PresetLineDashVal). */
const dashes = {
  dot: [1, 3], sysDot: [1, 1], dash: [4, 3], sysDash: [3, 1], lgDash: [8, 3], dashDot: [4, 3, 1, 3], sysDashDot: [3, 1, 1, 1],
  lgDashDot: [8, 3, 1, 3], lgDashDotDot: [8, 3, 1, 3, 1, 3], sysDashDotDot: [3, 1, 1, 1, 1, 1]
} as const satisfies Readonly<Record<string, readonly number[]>>;

/** Name of a preset line dash. */
export type DrawingDashPreset = "solid" | keyof typeof dashes;

/** Names of the preset line dashes. */
export const drawingDashPresets = ["solid", ...Object.keys(dashes)] as readonly DrawingDashPreset[];

/** Name of each dash of a drawing line in the standard. */
export const drawingStrokeDashPresets: Readonly<Record<DrawingStrokeDash, DrawingDashPreset>> = {
  solid: "solid", dot: "dot", dash: "dash", "dash-dot": "dashDot", "long-dash": "lgDash", "long-dash-dot": "lgDashDot", "long-dash-dot-dot": "lgDashDotDot",
  "system-dot": "sysDot", "system-dash": "sysDash", "system-dash-dot": "sysDashDot", "system-dash-dot-dot": "sysDashDotDot"
};

/** @param value - Candidate dash. @returns Whether a drawing line can have it. */
export function isDrawingStrokeDash(value: unknown): value is DrawingStrokeDash {
  return typeof value === "string" && Object.hasOwn(drawingStrokeDashPresets, value);
}

/** @param preset - Name in the standard. @returns The dash of a drawing line, or undefined for an unknown name. */
export function readDrawingStrokeDash(preset: string): DrawingStrokeDash | undefined {
  return (Object.keys(drawingStrokeDashPresets) as DrawingStrokeDash[]).find(dash => drawingStrokeDashPresets[dash] === preset);
}

/**
 * @param preset - Name of a preset dash.
 * @param width - Line width in paint coordinates.
 * @returns Alternating dash and gap lengths, or undefined for a solid line or an unknown name.
 */
export function resolveDrawingDash(preset: string | undefined, width: number): readonly number[] | undefined {
  return preset === undefined || !Object.hasOwn(dashes, preset) ? undefined : dashes[preset as keyof typeof dashes].map(length => length * width);
}
