import type { ChartPreviewAxis } from "@quirekit/chart";
import type { Element } from "@xmldom/xmldom";
import { children, readIndex } from "../../opc/xml";
import { chartNamespace } from "../namespaces";

const positions = { t: "top", b: "bottom", l: "left", r: "right" } as const;

/** @param node - Optional native chart element. @param name - Direct ChartML child.
 * @returns The matched element in the chart namespace. */
export function chartChild(node: Element | undefined, name: string): Element | undefined {
  return node && children(node, name).find(element => element.namespaceURI === chartNamespace);
}

/** @param node - Optional value holder. @param key - Child with a val attribute. @returns Its lexical value. */
export function chartValue(node: Element | undefined, key: string): string | null | undefined {
  return chartChild(node, key)?.getAttribute("val");
}

/** @param node - Chart axis or legend. @param key - Position element. @returns Authored placement. */
export function chartPosition(node: Element | undefined, key: string): ChartPreviewAxis["position"] {
  const value = chartValue(node, key);
  return value && Object.hasOwn(positions, value) ? positions[value as keyof typeof positions] : undefined;
}

/** @param series - Series elements collected from one or more plot groups.
 * @returns Authored global order when every series has a unique order, otherwise source order. */
export function chartSeriesInOrder(series: readonly Element[]): readonly Element[] {
  const orders = series.map(node => readIndex(chartChild(node, "order"), "val"));
  if (orders.includes(undefined) || new Set(orders).size !== series.length) return series;
  return series.map((node, index) => ({ node, order: orders[index]! })).sort((a, b) => a.order - b.order).map(({ node }) => node);
}
