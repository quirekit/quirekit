import type { QuirePathCommand } from "../display-list";
import type { QuirePoint } from "../geometry";
import { coverQuirePolygons } from "./coverage";
import { sampleQuireGradient } from "./gradient";
import { dashQuirePolylines, flattenQuirePath } from "./polyline";
import { outlineQuireStroke, splitQuireCompoundStroke } from "./stroke";
import type { QuirePaintColorParser, QuirePaintPicture } from "./types";

/** Pixels per coordinate unit of a shadow without blur. */
const sharpest = 4;
/** Pixels the blur's standard deviation spans; more adds nothing visible. */
const softPixels = 4;
const mostPixels = 4_000_000;

/** Area painted with one color. */
interface PaintedArea {
  /** Polygons of the area. */
  readonly polygons: readonly (readonly QuirePoint[])[];
  /** Rule deciding what lies inside. */
  readonly rule: "evenodd" | "nonzero";
  /** Alpha from 0 through 1 at a point. */
  readonly alpha: (point: QuirePoint) => number;
}

/**
 * Paints the shadow a path casts as a picture, the fill and the stroke casting it together.
 *
 * @param command - Path command.
 * @param parse - Color parser.
 * @returns Picture to place beneath the path, or undefined when it casts none.
 */
export function drawQuirePathShadow(command: QuirePathCommand, parse: QuirePaintColorParser): QuirePaintPicture | undefined {
  const { shadow } = command, color = shadow && parse(shadow.color);
  if (!shadow || !color || color.alpha === 0) return undefined;
  const areas = readPaintedAreas(command, parse), points = areas.flatMap(area => area.polygons).flat();
  if (points.length === 0) return undefined;
  const deviation = Math.max(0, shadow.blur) / 2, margin = deviation * 3 + 1;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const { x, y } of points) {
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  left -= margin; top -= margin; right += margin; bottom += margin;
  const wanted = deviation === 0 ? sharpest : Math.min(sharpest, Math.max(0.5, softPixels / deviation));
  const scale = Math.min(wanted, Math.sqrt(mostPixels / ((right - left) * (bottom - top))));
  const width = Math.ceil((right - left) * scale), height = Math.ceil((bottom - top) * scale);
  let silhouette = new Float32Array(width * height);
  for (const { polygons, rule, alpha } of areas) {
    const coverage = coverQuirePolygons(polygons, { x: left, y: top, scale, width, height }, rule);
    coverage.forEach((covered, index) => {
      if (covered === 0) return;
      const own = covered * alpha({ x: left + (index % width + 0.5) / scale, y: top + (Math.floor(index / width) + 0.5) / scale });
      silhouette[index] = own + silhouette[index]! * (1 - own);
    });
  }
  if (deviation > 0) silhouette = blur(silhouette, width, height, deviation * scale);
  const data = new Uint8Array(width * height * 4), strength = color.alpha * Math.min(1, Math.max(0, command.opacity ?? 1)) * 255;
  silhouette.forEach((alpha, index) => data.set([color.red, color.green, color.blue, Math.round(alpha * strength)], index * 4));
  return { rect: { x: left + shadow.offsetX, y: top + shadow.offsetY, width: width / scale, height: height / scale }, width, height, data };
}

/** @param command - Path command. @param parse - Color parser. @returns Areas of its fill and its stroke. */
function readPaintedAreas(command: QuirePathCommand, parse: QuirePaintColorParser): PaintedArea[] {
  const areas: PaintedArea[] = [], fill = command.fillStyle === undefined ? undefined : parse(command.fillStyle);
  if (command.fillGradient || command.fillPattern || (fill && fill.alpha > 0)) {
    const sample = command.fillGradient && !command.fillPattern ? sampleQuireGradient(command.fillGradient, parse) : undefined;
    const alpha = command.fillPattern ? 1 : fill?.alpha ?? 1;
    areas.push({ polygons: flattenQuirePath(command.segments).map(line => line.points), rule: command.fillRule ?? "nonzero",
      alpha: sample ? point => sample(point).alpha : () => alpha });
  }
  const stroke = command.strokeStyle === undefined ? undefined : parse(command.strokeStyle);
  if (stroke && stroke.alpha > 0) {
    areas.push({ rule: "nonzero", alpha: () => stroke.alpha, polygons: splitQuireCompoundStroke(command)
      .filter(part => part.strokeStyle !== undefined)
      .flatMap(part => dashQuirePolylines(flattenQuirePath(part.segments), part.lineDash)
        .flatMap(line => outlineQuireStroke(line, { width: part.lineWidth ?? 1, join: part.lineJoin, miterLimit: part.miterLimit, cap: part.lineCap }))) });
  }
  return areas;
}

/**
 * Blurs with a Gaussian, first along the rows and then along the columns.
 *
 * @param source - Alpha values.
 * @param width - Pixels in a row.
 * @param height - Rows.
 * @param deviation - Standard deviation in pixels.
 * @returns Blurred values.
 */
function blur(source: Float32Array, width: number, height: number, deviation: number): Float32Array<ArrayBuffer> {
  const radius = Math.ceil(deviation * 3);
  const kernel = Array.from({ length: radius + 1 }, (_, distance) => Math.exp(-(distance ** 2) / (2 * deviation ** 2)));
  const total = kernel.reduce((sum, weight, distance) => sum + weight * (distance === 0 ? 1 : 2), 0);
  /** @param from - Values. @param step - Distance between neighbors. @param length - Values in a run. @returns Values blurred along the run. */
  const pass = (from: Float32Array, step: number, length: number): Float32Array<ArrayBuffer> => {
    const to = new Float32Array(from.length);
    from.forEach((value, index) => {
      if (value === 0) return;
      const position = Math.floor(index / step) % length;
      for (let distance = -Math.min(radius, position); distance <= Math.min(radius, length - 1 - position); distance += 1) {
        to[index + distance * step]! += value * kernel[Math.abs(distance)]! / total;
      }
    });
    return to;
  };
  return pass(pass(source, 1, width), width, height);
}
