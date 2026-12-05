import type { Element } from "@xmldom/xmldom";
import { child, children, readIndex } from "../opc/xml";

const maxCachedPoints = 4096;

/** @param data - Chart series data holder. @returns Local category, value or name cache in point-index order. */
export function chartCache(data: Element | undefined): readonly (string | null)[] | null {
  if (!data) return [];
  const reference = child(data, "numRef") ?? child(data, "strRef");
  const cache = reference ? child(reference, "numCache") ?? child(reference, "strCache")
    : child(data, "numLit") ?? child(data, "strLit");
  if (!cache) return child(data, "multiLvlStrRef") ? null : [];
  const count = readIndex(child(cache, "ptCount"), "val") ?? 0;
  const points = children(cache, "pt");
  if (count > maxCachedPoints || points.length > maxCachedPoints) return null;
  const values: (string | null)[] = Array.from({ length: count }, () => null);
  for (const point of points) {
    const index = readIndex(point, "idx");
    if (index === undefined || index >= maxCachedPoints) return null;
    while (values.length <= index) values.push(null);
    values[index] = child(point, "v")?.textContent ?? null;
  }
  return values;
}

/** @param series - Source series. @param zero - Plot blank cells as zero.
 * @returns Authored numeric cache, retaining gaps and rejecting unbounded data. */
export function chartValues(series: Element, zero: boolean): readonly (number | null)[] | null {
  return chartNumericCache(child(series, "val"), zero);
}

/** @param holder - Category or coordinate data holder. @param zero - Whether a missing value displays as zero.
 * @returns Native numeric points at their original indexes. */
export function chartNumericCache(holder: Element | undefined, zero = false): readonly (number | null)[] | null {
  const values = chartCache(holder);
  return values && values.map(value => {
    if (value === null || value.trim() === "") return zero ? 0 : null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  });
}

/** @param cache - Explicit categories by source point index. @param count - Number of plotted values.
 * @returns Exact category labels, or the implicit 1-based index sequence when omitted. */
export function chartCategories(cache: readonly (string | null)[], count: number): readonly string[] {
  return Array.from({ length: Math.max(cache.length, count) }, (_, index) =>
    cache.length === 0 ? String(index + 1) : cache[index] ?? "");
}

/** @param series - Source series. @returns Literal or cached series label. */
export function chartSeriesName(series: Element): string {
  const name = child(series, "tx");
  return (name && (child(name, "v")?.textContent ?? chartCache(name)?.[0])) ?? "";
}
