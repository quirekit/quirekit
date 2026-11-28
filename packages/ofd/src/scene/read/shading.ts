import { parseSourceDeltas } from "../../preservation/text/placement";
import { sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import type { OFDSceneShading, OFDSceneShadingStop } from "../types";
import { sceneNumber } from "./helpers";

/** Most repetitions a `Repeat` or `Reflect` gradient is unrolled into before it is drawn as `Direct`. */
const maximumPeriods = 64;

/**
 * Reads an `AxialShd` or `RadialShd` declaration.
 * @param node - Shading element.
 * @param color - Resolves a segment's `Color`.
 * @param report - Preview recovery sink.
 * @returns The gradient, or undefined when it cannot be drawn, which is reported.
 */
export function readSceneShading(
  node: SourceElement,
  color: (node: SourceElement | undefined) => string,
  report?: (message: string) => void
): OFDSceneShading | undefined {
  const radial = node.localName === "RadialShd";
  const start = point(node, "StartPoint");
  const end = point(node, "EndPoint");
  const startRadius = radial ? sceneNumber(node, "StartRadius", 0) : 0;
  const endRadius = radial ? sceneNumber(node, "EndRadius", Number.NaN) : 0;
  const eccentricity = radial ? sceneNumber(node, "Eccentricity", 0) : 0;
  const segments = sourceChildren(node, "Segment");

  if (
    !start ||
    !end ||
    segments.length < 2 ||
    !(startRadius >= 0) ||
    !(endRadius >= 0) ||
    !(eccentricity >= 0 && eccentricity < 1)
  ) {
    report?.("渐变参数无效，已不显示这层颜色；原件保持不变。");
    return undefined;
  }
  // Phase 1: segment positions; omitted ones are spread evenly between their declared neighbours.
  const colors = segments.map(segment => color(sourceChild(segment, "Color")));
  const positions = spreadPositions(
    segments.map(segment =>
      segment.attributes.has("Position") ? sceneNumber(segment, "Position", 0) : undefined
    )
  );
  let stops: readonly OFDSceneShadingStop[] = colors.map((value, index) =>
    Object.freeze({ offset: positions[index]!, color: value })
  );
  // Phase 2: `Repeat` and `Reflect` repeat the segments every `MapUnit` along the axis.
  const mapType = node.attributes.get("MapType")?.value ?? "Direct";
  const unit = sceneNumber(node, "MapUnit", 0);

  if (mapType === "Repeat" || mapType === "Reflect") {
    const length = Math.max(
      Math.hypot(end.x - start.x, end.y - start.y),
      Math.abs(endRadius - startRadius)
    );
    const periods = unit > 0 ? length / unit : 0;
    if (periods > 0 && periods <= maximumPeriods) {
      stops = unroll(stops, periods, mapType === "Reflect");
    } else {
      report?.("重复渐变的周期无效或过密，已按单次渐变显示；原件保持不变。");
    }
  }

  const extend = sceneNumber(node, "Extend", 0);
  return Object.freeze({
    kind: radial ? ("radial" as const) : ("axial" as const),
    start,
    end,
    startRadius,
    endRadius,
    eccentricity,
    angle: radial ? sceneNumber(node, "Angle", 0) : 0,
    stops: Object.freeze(stops),
    extendStart: extend === 1 || extend === 3,
    extendEnd: extend === 2 || extend === 3
  });
}

/**
 * @param node - Shading element.
 * @param name - Point attribute.
 * @returns The point, or undefined when malformed.
 */
function point(
  node: SourceElement,
  name: string
): { readonly x: number; readonly y: number } | undefined {
  const values = parseSourceDeltas(node.attributes.get(name)?.value);
  return values?.length === 2 && values.every(Number.isFinite)
    ? Object.freeze({ x: values[0]!, y: values[1]! })
    : undefined;
}

/**
 * Fills omitted positions and keeps the sequence within [0, 1] and non-decreasing.
 * @param declared - Declared positions, undefined where omitted.
 * @returns Positions for every segment.
 */
function spreadPositions(declared: readonly (number | undefined)[]): number[] {
  const values = declared.map(value =>
    value === undefined ? undefined : Math.min(1, Math.max(0, value))
  );
  values[0] ??= 0;
  values[values.length - 1] ??= 1;

  for (let index = 1; index < values.length; index++) {
    if (values[index] !== undefined) {
      continue;
    }

    let next = index + 1;

    while (values[next] === undefined) {
      next++;
    }

    const from = values[index - 1]!;
    const step = (values[next]! - from) / (next - index + 1);

    for (let fill = index; fill < next; fill++) {
      values[fill] = from + step * (fill - index + 1);
    }
  }

  let floor = 0;
  return values.map(value => (floor = Math.max(floor, value!)));
}

/**
 * Repeats the stops over the axis, cutting the last period at the end with an interpolated colour.
 * @param stops - Stops of one period.
 * @param periods - Periods along the axis.
 * @param reflect - Whether odd periods reverse.
 * @returns Stops over [0, 1].
 */
function unroll(
  stops: readonly OFDSceneShadingStop[],
  periods: number,
  reflect: boolean
): OFDSceneShadingStop[] {
  const result: OFDSceneShadingStop[] = [];
  for (let period = 0; period < Math.ceil(periods); period++) {
    const ordered =
      reflect && period % 2
        ? [...stops].reverse().map(stop => ({ ...stop, offset: 1 - stop.offset }))
        : stops;
    for (const [index, stop] of ordered.entries()) {
      const offset = (period + stop.offset) / periods;
      if (offset <= 1) {
        result.push(Object.freeze({ offset, color: stop.color }));
        continue;
      }

      const previous = ordered[index - 1]!;
      const from = (period + previous.offset) / periods;
      result.push(
        Object.freeze({
          offset: 1,
          color: mix(previous.color, stop.color, (1 - from) / (offset - from))
        })
      );
      break;
    }
  }
  return result;
}

/**
 * @param from - `rgba()` colour.
 * @param to - `rgba()` colour.
 * @param ratio - Share of `to`.
 * @returns The mixed colour.
 */
function mix(from: string, to: string, ratio: number): string {
  const a = channels(from);
  const b = channels(to);
  const value = a.map((channel, index) => channel + (b[index]! - channel) * ratio);
  return `rgba(${value.slice(0, 3).map(Math.round).join(",")},${value[3]})`;
}

/**
 * @param color - `rgba()` colour.
 * @returns Its four channels.
 */
function channels(color: string): number[] {
  return (color.match(/-?[\d.e]+/gu) ?? []).map(Number);
}
