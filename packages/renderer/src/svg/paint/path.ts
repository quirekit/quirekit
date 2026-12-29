import type { QuireFacetedGradientPaint, QuireGradientPaint, QuirePathCommand } from "../../core/display-list";
import { splitQuireCompoundStroke } from "../../core/portable-paint";
import { describeSvgFillPattern } from "./fill-pattern";
import { formatSvgNumber, formatSvgPathData, sanitizeSvgId } from "../format";
import type { SvgNodeDescription } from "../node";

/**
 * @param command - Path command.
 * @returns Whether the command needs definitions beyond one plain path element.
 */
export function hasSvgPathPaintEffects(command: QuirePathCommand): boolean {
  return command.fillGradient !== undefined || command.fillPattern !== undefined
    || command.strokeCompound !== undefined || command.shadow !== undefined;
}

/**
 * Describes a path with gradient or pattern fill, compound stroke or shadow as one group.
 *
 * The fill and each line of the stroke are separate paths; the shadow filter wraps the whole
 * group so the shape casts one shadow.
 *
 * @param command - Path command with paint effects.
 * @returns Group element description.
 */
export function describeSvgPathPaint(command: QuirePathCommand): SvgNodeDescription {
  const id = sanitizeSvgId(command.id), d = formatSvgPathData(command.segments);
  const defs: SvgNodeDescription[] = [], children: SvgNodeDescription[] = [];
  if (command.fillStyle !== undefined) {
    let fill = command.fillStyle;
    if (command.fillPattern !== undefined) {
      defs.push(describeSvgFillPattern(`${id}-pattern`, command.fillPattern));
      fill = `url(#${id}-pattern)`;
    } else if (command.fillGradient !== undefined) {
      defs.push(describeGradient(`${id}-gradient`, command.fillGradient));
      fill = `url(#${id}-gradient)`;
    }
    children.push({ tag: "path", attrs: { d, fill, ...(command.fillRule && { "fill-rule": command.fillRule }) } });
  }
  for (const line of splitQuireCompoundStroke(command)) if (line.strokeStyle !== undefined) {
    children.push({ tag: "path", attrs: { d: line === command ? d : formatSvgPathData(line.segments), fill: "none", ...readStrokeAttributes(line),
      stroke: line.strokeStyle, "stroke-width": formatSvgNumber(line.lineWidth ?? 1) } });
  }
  const shadow = command.shadow;
  if (shadow !== undefined) {
    defs.push({ tag: "filter", attrs: { id: `${id}-shadow`, filterUnits: "userSpaceOnUse", ...formatRect(command) },
      children: [{ tag: "feDropShadow", attrs: { dx: formatSvgNumber(shadow.offsetX), dy: formatSvgNumber(shadow.offsetY),
        stdDeviation: formatSvgNumber(shadow.blur / 2), "flood-color": shadow.color } }] });
  }
  const opacity = command.opacity === undefined || command.opacity === 1 ? {} : { opacity: formatSvgNumber(Math.min(1, Math.max(0, command.opacity))) };
  return { tag: "g", attrs: { "data-quirekit-command-id": command.id, ...opacity, ...(shadow === undefined ? {} : { filter: `url(#${id}-shadow)` }) },
    children: [{ tag: "defs", attrs: {}, children: defs }, ...children] };
}

/** @param id - Paint element id. @param gradient - Gradient paint. @returns Gradient or pattern element description in user space. */
export function describeGradient(id: string, gradient: QuireGradientPaint): SvgNodeDescription {
  if (gradient.kind === "faceted") return describeFacetedGradient(id, gradient);
  const stops = gradient.stops.map(stop => ({ tag: "stop", attrs: { offset: formatSvgNumber(Math.min(1, Math.max(0, stop.offset))), "stop-color": stop.color } }));
  return gradient.kind === "linear"
    ? { tag: "linearGradient", attrs: { id, gradientUnits: "userSpaceOnUse", x1: formatSvgNumber(gradient.from.x), y1: formatSvgNumber(gradient.from.y),
      x2: formatSvgNumber(gradient.to.x), y2: formatSvgNumber(gradient.to.y) }, children: stops }
    : { tag: "radialGradient", attrs: { id, gradientUnits: "userSpaceOnUse", cx: formatSvgNumber(gradient.center.x), cy: formatSvgNumber(gradient.center.y),
      r: formatSvgNumber(Math.max(gradient.radius, 0.001)) }, children: stops };
}

/**
 * Describes a faceted gradient as a pattern of polygons, each with a linear gradient of its own.
 * Edges are not antialiased, so that pieces meet without a line between them; the painted shape keeps its smooth edge.
 *
 * @param id - Pattern element id.
 * @param gradient - Faceted gradient.
 * @returns Pattern element description in user space.
 */
function describeFacetedGradient(id: string, gradient: QuireFacetedGradientPaint): SvgNodeDescription {
  const points = gradient.facets.flatMap(facet => facet.points), xs = points.map(point => point.x), ys = points.map(point => point.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { tag: "pattern", attrs: { id, patternUnits: "userSpaceOnUse", x: formatSvgNumber(x), y: formatSvgNumber(y),
    width: formatSvgNumber(Math.max(...xs) - x), height: formatSvgNumber(Math.max(...ys) - y) },
  children: [{ tag: "g", attrs: { "shape-rendering": "crispEdges", transform: `translate(${formatSvgNumber(-x)} ${formatSvgNumber(-y)})` },
    children: gradient.facets.flatMap(({ points: corners, from, to }, index) => {
      const plain = from.x === to.x && from.y === to.y, paint = `${id}-${index}`;
      return [...(plain ? [] : [describeGradient(paint, { kind: "linear", from, to, stops: gradient.stops })]),
        { tag: "polygon", attrs: { points: corners.map(point => `${formatSvgNumber(point.x)},${formatSvgNumber(point.y)}`).join(" "),
          fill: plain ? gradient.stops[0]?.color ?? "none" : `url(#${paint})` } }];
    }) }] };
}

/** @param command - Path command. @returns Stroke attributes other than color and width. */
function readStrokeAttributes(command: QuirePathCommand): Record<string, string> {
  return {
    ...(command.lineCap === undefined ? {} : { "stroke-linecap": command.lineCap }),
    ...(command.lineJoin === undefined ? {} : { "stroke-linejoin": command.lineJoin }),
    ...(command.miterLimit === undefined ? {} : { "stroke-miterlimit": formatSvgNumber(command.miterLimit) }),
    ...(command.lineDash === undefined || command.lineDash.length === 0 ? {} : { "stroke-dasharray": command.lineDash.map(formatSvgNumber).join(" ") })
  };
}

/** @param command - Path command. @returns Region attributes covering its paint bounds. */
function formatRect(command: QuirePathCommand): Record<string, string> {
  const { x, y, width, height } = command.rect;
  return { x: formatSvgNumber(x), y: formatSvgNumber(y), width: formatSvgNumber(width), height: formatSvgNumber(height) };
}
