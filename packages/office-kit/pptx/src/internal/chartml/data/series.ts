import { NS, allChildElements, attr, childElements, elem, firstChildElement, getAttrValue, qname, type XmlElement } from '../../xml/index.ts';
import type { ReadChartSpec } from '../types.ts';
import type { ChartDataSeries, SeriesBinding } from './types.ts';

const val = qname('', 'val', '');
/** @param local - Chart element name. @returns Namespace-aware name. */
const tag = (local: string) => qname('c', local, NS.chart);

/**
 * Match a whole edit before assigning renamed columns. A new label must never steal
 * an existing same-name series from a later column.
 * @param previous - File order.
 * @param next - Submitted series, with optional explicit provenance.
 * @returns Source position per column or null for an insert.
 */
function sources(previous: readonly ChartDataSeries[], next: readonly ChartDataSeries[]) {
  if (next.some(item => item.sourceIndex !== undefined)) {
    const used = new Set<number>();
    return next.map(({ sourceIndex: index }) => {
      if (index === null) return null;
      if (index === undefined || !Number.isInteger(index) || !previous[index] || used.has(index)) {
        throw new Error('setChartData: invalid or repeated source series');
      }
      used.add(index);
      return index;
    });
  }
  const names = new Map(previous.map((s, i) => [s.name, i]));
  if (names.size !== previous.length) throw new Error('setChartData: ambiguous original series names');
  const mapped = next.map(s => names.get(s.name));
  const used = new Set(mapped);
  const remaining = previous.map((_, i) => i).filter(i => !used.has(i));
  // With both renames and insertions, a moved match may occupy the position of a
  // renamed source. Require explicit indices instead of discarding that source's style.
  if (next.length !== previous.length && mapped.includes(undefined) &&
      remaining.some(i => i < next.length && mapped[i] !== undefined)) {
    throw new Error('setChartData: ambiguous series change, specify sourceIndex');
  }
  let cursor = 0;
  return mapped.map((index, i) => {
    if (index !== undefined) return index;
    if (next.length === previous.length) return remaining[cursor++]!;
    if (previous[i] && !used.has(i)) return i;
    return null;
  });
}

/** @param series - Chart series. @param name - Index or order. @returns The numeric attribute. */
function readNumber(series: XmlElement, name: string): number {
  const field = firstChildElement(series, tag(name));
  return field ? Number(getAttrValue(field, val) ?? 0) : 0;
}

/** @param group - Plot group of the new series. @param id - Unused identity. @returns Minimal series without copied formatting or references. */
function createSeries(group: XmlElement, id: number) {
  /** @param local - Element name. @returns A name using the original namespace prefix. */
  const name = (local: string) => qname(group.name.prefix, local, NS.chart);
  return elem(name('ser'), {
    children: ['idx', 'order'].map(field => elem(name(field), { attrs: [attr(val, String(id))] })),
  });
}

/**
 * @param root - Local chart XML, not yet committed.
 * @param current - Current chart in native plot order.
 * @param series - New data.
 * @returns Bindings ordered exactly like the resulting XML and workbook.
 */
export function bindSeries(root: XmlElement, current: ReadChartSpec, series: readonly ChartDataSeries[]): SeriesBinding[] {
  const chart = firstChildElement(root, tag('chart'));
  const plot = chart && firstChildElement(chart, tag('plotArea'));
  if (!plot) throw new Error('setChartData: missing plot');
  const original = childElements(plot).flatMap(group => allChildElements(group, tag('ser')).map(element => ({ group, element })));
  if (!original.length || original.length !== current.series.length) throw new Error('setChartData: unrecognized plot groups');

  const indices = series === current.series ? series.map((_, i) => i) : sources(current.series, series);
  const primary = original.find((_, i) => !current.series[i]!.secondaryAxis)?.group;
  if (!primary) throw new Error('setChartData: missing primary axis');
  let id = original.reduce((max, s) => Math.max(max, readNumber(s.element, 'idx')), -1);
  const bindings = indices.map((index, position): SeriesBinding => {
    const data = series[position]!;
    if (index !== null) return { ...original[index]!, previous: current.series[index]!, data };
    if (!Number.isSafeInteger(++id) || id > 0xffffffff) throw new Error('setChartData: no series id available');
    return { group: primary, element: createSeries(primary, id), data };
  });

  // The traditional name-based API accepts permuted data without changing the plot order.
  if (indices.length === original.length && !indices.includes(null) && series[0]?.sourceIndex === undefined) {
    const byElement = new Map(bindings.map(item => [item.element, item]));
    return original.map(item => byElement.get(item.element)!);
  }
  if (indices.length === original.length && indices.every((index, i) => index === i)) return bindings;
  if (!bindings.some(b => b.group === primary)) throw new Error('setChartData: cannot remove the primary plot');

  // A series keeps its plot kind and axis. Only new series enter the primary group.
  const groups = new Map<XmlElement, SeriesBinding[]>(original.map(item => [item.group, []]));
  for (const item of bindings) groups.get(item.group)!.push(item);
  let order = 0;
  for (const [group, items] of groups) {
    if (!items.length) {
      plot.children = plot.children.filter(child => child !== group);
      continue;
    }
    const old = new Set(allChildElements(group, tag('ser')));
    const start = group.children.indexOf(old.values().next().value!);
    group.children = group.children.filter(node => node.kind !== 'element' || !old.has(node));
    for (const item of items) {
      const position = firstChildElement(item.element, tag('order'));
      if (!position) throw new Error('setChartData: missing series order');
      position.attrs = [attr(val, String(order++))];
    }
    group.children.splice(start, 0, ...items.map(item => item.element));
  }
  return [...groups.values()].flat();
}
