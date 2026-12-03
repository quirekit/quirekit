import { presetDefinitions } from "../presets/definitions";
import { evaluateDrawingGuides } from "./guides";
import type { DrawingPresetName } from "../presets/types";
import { resolveGeometryValue } from "./formulas";
import { resolveGeometryPath } from "./paths";
import type { DrawingConnectionSite, ResolvedDrawingGeometry } from "./types";

/** @param preset - Standard geometry identity. @returns Native connection list length. */
export function drawingConnectionSiteCount(preset: DrawingPresetName): number {
  return presetDefinitions[preset].connections.length;
}

/** @param preset - Standard geometry identity. @param width - Unrotated frame width. @param height - Unrotated frame height.
 * @param adjustments - Existing guide overrides. @returns The evaluated connection sites without reordering their indices. */
export function resolveDrawingConnectionSites(preset: DrawingPresetName, width: number, height: number,
  adjustments: Readonly<Record<string, number>> = {}): readonly DrawingConnectionSite[] {
  const sites = presetDefinitions[preset].connections;
  if (!sites.length) return [];
  const values = evaluateDrawingGuides(preset, width, height, adjustments);
  return sites.map(([x, y], index) => ({
    index, x: width ? resolveGeometryValue(x, values) : 0, y: height ? resolveGeometryValue(y, values) : 0
  }));
}

/**
 * Resolves a standard preset at its authored extent, without retaining editor state.
 * @param preset - Standard identity.
 * @param width - Frame width, allowing one zero axis for line presets.
 * @param height - Frame height, allowing one zero axis for line presets.
 * @param adjustments - Explicit constant adjustments; omitted values use the preset.
 * @returns Fresh numeric paths and normalized text rectangle.
 */
export function resolveDrawingPreset(preset: DrawingPresetName, width: number, height: number, adjustments: Readonly<Record<string, number>> = {}): ResolvedDrawingGeometry {
  const definition = presetDefinitions[preset];
  const values = evaluateDrawingGuides(preset, width, height, adjustments);
  const [left, top, right, bottom] = definition.textRect.map(token => resolveGeometryValue(token, values));
  return {
    paths: definition.paths.map(path => resolveGeometryPath(path, values)),
    textRect: { left: left! / values.get("w")!, top: top! / values.get("h")!, right: right! / values.get("w")!, bottom: bottom! / values.get("h")! }
  };
}
