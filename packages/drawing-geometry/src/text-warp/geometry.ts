import { drawingAngleUnit, resolveGeometryValue } from "../evaluation/formulas";
import { evaluateGuideList } from "../evaluation/guides";
import { resolveGeometryPath } from "../evaluation/paths";
import type { DrawingTextWarp } from "../model/types";
import { sampleEllipse } from "./sampling/ellipse";
import { measureWarpPath } from "./measure";
import { warpPrograms } from "./programs";
import type { DrawingWarpGeometry, DrawingWarpSampling, DrawingWarpShape, WarpProgram } from "./types";

/** All definitions with geometry, including adjustable plain text. */
export const drawingTextWarpPresets = Object.freeze(Object.keys(warpPrograms));

/**
 * Start an explicitly chosen transform with fresh handles. The plain preset
 * needs a non-neutral offset for its two parallel edges to be distinguishable.
 * @param preset - A gallery choice, including the explicit clear value.
 * @returns New text-body data. Imported handles never pass through this factory.
 */
export function createDrawingTextWarp(preset: string): DrawingTextWarp {
  return preset === "textPlain" ? { preset, adjustments: { adj: 65000 } } : { preset };
}

/**
 * Evaluates only guides defined by the preset. Accept the single-guide alias seen
 * in producers, without accidentally using the second handle as the first one.
 * @param program - Compiled numeric definition.
 * @param warp - Authored values.
 * @param width - Local width.
 * @param height - Local height.
 * @returns Completed guide table.
 */
function guides(program: WarpProgram, warp: DrawingTextWarp, width: number, height: number): Map<string, number> {
  const overrides: Record<string, number> = {};
  for (const [name] of program[0]) {
    const alias = name === "adj" ? "adj1" : name === "adj1" ? "adj" : name;
    const value = warp.adjustments?.[name] ?? warp.adjustments?.[alias];
    if (value !== undefined && Number.isFinite(value)) overrides[name] = value;
  }
  return evaluateGuideList(program[0], program[1], width, height, overrides);
}

/**
 * Resolves DrawingML's ordered open paths in the text body's own frame.
 * @param warp - Geometry identity and explicit adjustment values.
 * @param width - Available width in local units.
 * @param height - Available height in local units.
 * @param sampling - Optional host sampling for default elliptical arcs.
 * @returns Measured paths, or undefined for a missing preset or an unusable frame.
 */
export function resolveDrawingTextWarp(warp: DrawingTextWarp, width: number, height: number,
  sampling?: DrawingWarpSampling): DrawingWarpGeometry | undefined {
  if (!Object.hasOwn(warpPrograms, warp.preset) || !(width > 0 && height > 0 && Number.isFinite(width + height))) return undefined;
  const program = warpPrograms[warp.preset]!;
  const values = guides(program, warp, width, height);
  const tolerance = Math.min(0.025, Math.max(width, height) / 8000);
  const sample = sampling && !Object.keys(warp.adjustments ?? {}).length ? sampling : undefined;
  const paths = program[2].map((commands, index) => {
    // A can's two half-ellipses converge to their diameters, unlike the
    // vanishing inner boundary of an arch whose radii both reach zero.
    if ((warp.preset === "textCanUp" || warp.preset === "textCanDown") && values.get("dy") === 0) {
      const y = commands === program[2][0] ? 0 : height;
      return measureWarpPath([{ kind: "move-to", point: { x: 0, y } }, { kind: "line-to", point: { x: width, y } }], tolerance);
    }
    const path = resolveGeometryPath({ width: null, height: null, commands, fill: "none", stroke: false }, values);
    const measured = measureWarpPath(path.segments, tolerance);
    return sample ? sampleEllipse(measured, index, sample) : measured;
  });
  return { kind: paths.length % 2 === 0 ? "envelope" : "path", paths };
}

/**
 * Classifies without flattening the preset. Full geometry is evaluated at the
 * final host extents because several guides depend on aspect ratio.
 * @param source - Original DrawingML preset.
 * @returns Shape descriptor or undefined when ordinary text should be retained.
 */
export function resolveDrawingWarpShape(source: DrawingTextWarp): DrawingWarpShape | undefined {
  if (!Object.hasOwn(warpPrograms, source.preset)) return undefined;
  const program = warpPrograms[source.preset]!;
  if (source.preset === "textPlain" && guides(program, source, 1, 1).get("a") === 50000) return undefined;
  if (program[2].length % 2 === 1) {
    const values = guides(program, source, 1, 1);
    const arc = program[2][0]![1]!;
    if (arc[0] !== "A") throw new Error("Expected a baseline arc");
    return { kind: "path", source, start: resolveGeometryValue(arc[3], values) * drawingAngleUnit,
      sweep: resolveGeometryValue(arc[4], values) * drawingAngleUnit };
  }
  let square: DrawingWarpGeometry | undefined;
  /** @param edge - Boundary index. @param u - Length fraction. @returns Normalized height. */
  function ordinate(edge: number, u: number): number {
    square ??= resolveDrawingTextWarp(source, 1, 1)!;
    return square.paths[edge]!.at(u).y;
  }
  return { kind: "envelope", source, top: u => ordinate(0, u), bottom: u => ordinate(1, u) };
}
