import type { ChartPreviewAxis, ChartPreviewNumberFormat } from "@quirekit/chart";
import type { Element } from "@xmldom/xmldom";
import { children, isTrue, readIndex } from "../../../opc/xml";
import { chartNamespace } from "../../namespaces";
import { chartChild, chartPosition, chartValue } from "../properties";
import type { CartesianAxisPair } from "./types";

/** @param axis - A supported axis declaration. @returns Whether its coordinates are discrete categories. */
function isCategory(axis: Element): boolean {
  return axis.localName === "catAx" || axis.localName === "dateAx";
}

/** @param area - Native plot area. @param plots - Supported groups in source order.
 * @returns Their exact category and value axis pairs, or null if the binding is ambiguous. */
export function readCartesianAxisPairs(area: Element, plots: readonly Element[]): readonly CartesianAxisPair[] | null {
  const axes = children(area).filter(node => node.namespaceURI === chartNamespace && (isCategory(node) || node.localName === "valAx"));
  if (plots.length === 1 && !chartChild(plots[0], "axId")) {
    const categories = axes.filter(isCategory), values = axes.filter(axis => !isCategory(axis));
    return categories.length <= 1 && values.length <= 1 ? [{ category: categories[0], value: values[0] }] : null;
  }

  // IDs identify the coordinate system independently of the order of definitions in the part.
  const byId = new Map<number, Element>();
  for (const axis of axes) {
    const id = readIndex(chartChild(axis, "axId"), "val");
    if (id === undefined || byId.has(id)) return null;
    byId.set(id, axis);
  }
  const pairs: CartesianAxisPair[] = [];
  for (const plot of plots) {
    const ids = children(plot, "axId").filter(node => node.namespaceURI === chartNamespace);
    const bound = ids.map(node => byId.get(readIndex(node, "val") ?? -1));
    const category = bound.find(axis => axis && isCategory(axis));
    const value = bound.find(axis => axis?.localName === "valAx");
    if (ids.length !== 2 || !category || !value) return null;
    if (plots.length > 1 && [category, value].some(axis => {
      const cross = chartChild(axis, "crossAx");
      if (!cross) return false;
      const other = byId.get(readIndex(cross, "val") ?? -1);
      return !other || isCategory(other) === isCategory(axis);
    })) return null;
    pairs.push({ category, value });
  }
  return pairs;
}

/** @param nodes - Axis nodes in order of first use. @param horizontal - Direction of the axis.
 * @returns A side for each axis, separating simultaneous labels when producers reuse one position. */
export function chartAxisPositions(nodes: readonly (Element | undefined)[], horizontal: boolean): ChartPreviewAxis["position"][] {
  const first = horizontal ? "bottom" : "left", second = horizontal ? "top" : "right";
  const positions = nodes.map(node => chartPosition(node, "axPos"));
  if (nodes.length < 2) return positions;
  const explicit = positions.map(position => position === first || position === second ? position : undefined);
  const [leading, trailing] = explicit;
  if (leading && trailing && leading !== trailing) return explicit;
  if (!leading && trailing) return [trailing === first ? second : first, trailing];
  if (leading && !trailing) return [leading, leading === first ? second : first];

  const atMax = nodes.map(node => chartValue(node, "crosses") === "max");
  return atMax[0] && !atMax[1] ? [second, first] : [first, second];
}

/** @param node - Value holder. @param name - Numeric property. @returns Finite native value if specified. */
function finiteValue(node: Element | undefined, name: string): number | undefined {
  const value = chartValue(node, name)?.trim();
  return value && Number.isFinite(Number(value)) ? Number(value) : undefined;
}

/** @param source - Source tick format. @returns Representable labels with no change to their data units. */
function numberFormat(source: string | null | undefined): ChartPreviewNumberFormat | undefined {
  const match = /^(0|#,##0)(?:\.(0{1,8}))?(%)?$/u.exec(source ?? "");
  if (!match) return;
  return { decimals: match[2]?.length ?? 0, useGrouping: match[1] === "#,##0", ...(match[3] && { percent: true }) };
}

/** @param node - Native axis declaration. @param position - Resolved placement.
 * @param categories - Data labels for a discrete scale. @param stackedPercent - Whether the renderer uses normalized percent units.
 * @param combination - Whether independent scales should use separate plot edges.
 * @returns Static preview with axis-local visibility, geometry and numeric presentation. */
export function readCartesianAxis(node: Element | undefined, position: ChartPreviewAxis["position"],
  categories: readonly string[] | undefined, stackedPercent: boolean, combination: boolean): ChartPreviewAxis {
  const scaling = chartChild(node, "scaling");
  const deleted = isTrue(chartValue(node, "delete"));
  const min = finiteValue(scaling, "min"), max = finiteValue(scaling, "max");
  const step = finiteValue(node, "majorUnit");
  const multiplier = stackedPercent ? 100 : 1;
  const format = categories === undefined ? numberFormat(chartChild(node, "numFmt")?.getAttribute("formatCode")) : undefined;
  // Only pass explicit intervals when both endpoints bound the amount of renderer work.
  const boundsFit = min === undefined || max === undefined || (min < max && Number.isFinite((max - min) * multiplier));
  const bounded = boundsFit && min !== undefined && max !== undefined && step !== undefined
    && step > 0 && Number.isFinite(step * multiplier) && max - step < max && (max - min) / step <= 64;
  return {
    ...(categories && { categories }), ...(position && { position }),
    ...(combination && { atEdge: true }),
    visible: !deleted && chartValue(node, "tickLblPos") !== "none",
    gridlines: !deleted && !!chartChild(node, "majorGridlines"),
    reversed: chartValue(scaling, "orientation") === "maxMin",
    ...(min !== undefined && Number.isFinite(min * multiplier) && boundsFit && { min: min * multiplier }),
    ...(max !== undefined && Number.isFinite(max * multiplier) && boundsFit && { max: max * multiplier }),
    ...(bounded && { interval: step * multiplier }),
    ...(stackedPercent && { percent: true }), ...(format && { numberFormat: format })
  };
}
