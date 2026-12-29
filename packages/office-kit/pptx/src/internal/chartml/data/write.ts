import { NS, firstChildElement, qname, text, type XmlElement } from '../../xml/index.ts';
import { layoutChartSheet, type SeriesSheetRefs } from '../sheet-layout.ts';
import type { ChartKind, ReadChartSpec } from '../types.ts';
import { chartElem, isNumericChannel, setChannel } from './channels.ts';
import { bindSeries } from './series.ts';
import type { ChartData, SeriesBinding } from './types.ts';

/** @param node - Chart parent. @param name - Direct child. @returns Matching chart element. */
const child = (node: XmlElement, name: string) => firstChildElement(node, qname('c', name, NS.chart));

/** @param current - Original chart. @param data - New data. @param kind - Target kind. */
export function validateData(current: ReadChartSpec, data: ChartData, kind: ChartKind) {
  const xy = kind === 'scatter' || kind === 'bubble';
  const series = data.series ?? current.series;
  const categories = data.categories ?? current.categories;
  if (kind === 'stock' || kind === 'surface' || (xy && !series.length)) {
    throw new Error(`setChartData: the data of a ${kind} chart cannot be replaced with these series`);
  }
  if (!series.length || (!xy && !categories.length)) throw new Error('setChartData: categories and series must not be empty');
  if (xy && categories.length) throw new Error('setChartData: XY charts do not take category labels');
  if ((kind === 'pie' || kind === 'doughnut') && series.length !== 1) {
    throw new Error(`setChartData: a ${kind} chart takes exactly one series`);
  }
  if (data.series && new Set(series.map(s => s.name)).size !== series.length) {
    throw new Error('setChartData: series names must be distinct');
  }
  for (const s of series) {
    if (!xy && s.values.length !== categories.length) {
      throw new Error(`setChartData: series "${s.name}" has ${s.values.length} values for ${categories.length} categories`);
    }
    if (s.xLabels && (s.xValues || s.xLabels.length !== s.values.length || s.xLabels.some(label => typeof label !== 'string'))) {
      throw new Error('setChartData: inconsistent text X channel');
    }
    if (!s.values.length || xy !== !!(s.xValues || s.xLabels) || (kind === 'bubble') !== !!s.bubbleSizes) {
      throw new Error('setChartData: wrong channels for this chart');
    }
    for (const channel of [s.values, s.xValues, s.bubbleSizes]) {
      if (channel && (channel.length !== s.values.length || channel.some(v => v !== null && !Number.isFinite(v)))) {
        throw new Error('setChartData: inconsistent or non-finite point values');
      }
    }
  }
}

/** @param binding - Mapped native series. @param refs - Positions in the embedded workbook, when present. */
function writeName({element, data, previous}: SeriesBinding, refs?: SeriesSheetRefs) {
  let tx = child(element, 'tx');
  if (!tx && data.name === previous?.name) return;
  if (!tx) {
    tx = chartElem(element, 'tx');
    const order = child(element, 'order');
    if (!order) throw new Error('setChartData: missing series order');
    element.children.splice(element.children.indexOf(order) + 1, 0, tx);
  }
  const rename = data.name !== previous?.name;
  if (child(tx, 'strRef') || (!previous && refs)) {
    if (!child(tx, 'strRef')) tx.children = [chartElem(tx, 'strRef')];
    setChannel(tx, refs?.name ?? null, rename ? [data.name] : null);
  } else if (rename) {
    tx.children = [chartElem(tx, 'v', {children: [text(data.name)]})];
  }
}

/**
 * Create only absent channels, using the existing prefix and the schema order of the series.
 * @param element - Native series element.
 * @param name - Data channel name.
 * @param numeric - Numeric or string cache.
 * @param address - Worksheet range for embedded data.
 * @param points - New points, or null to retain the cache.
 */
function writeChannel(element: XmlElement, name: string, numeric: boolean, address: string | undefined,
  points: readonly (string | number | null)[] | null) {
  let channel = child(element, name);
  if (!channel) {
    if (!points) return;
    const type = numeric ? 'num' : 'str';
    channel = chartElem(element, name, {children:[chartElem(element, type + (address ? 'Ref' : 'Lit'))]});
    const before = child(element, name === 'xVal' ? 'yVal' : name === 'cat' ? 'val' : 'extLst');
    element.children.splice(before ? element.children.indexOf(before) : element.children.length, 0, channel);
  }
  setChannel(channel, address ?? null, points?.map(v => v === null ? null : String(v)) ?? null);
}

/**
 * @param root - Detached chart XML.
 * @param current - Plots and channels read from that XML.
 * @param data - User changes.
 * @param embedded - Whether the package owns the workbook.
 * @returns A matching grid only for an embedded workbook.
 */
export function editChartData(root: XmlElement, current: ReadChartSpec, data: ChartData, embedded: boolean) {
  validateData(current, data, current.kind);
  const categories = data.categories ?? current.categories;
  if (data.categories && current.categoryGroupLevels) {
    throw new Error('setChartData: the categories of a chart with several category levels cannot be replaced');
  }
  const bindings = bindSeries(root, current, data.series ?? current.series);
  const numeric = bindings.some(({element}) => {
    const cat = child(element, 'cat');
    return cat && isNumericChannel(cat);
  });
  if (numeric && data.categories?.some(c => !Number.isFinite(Number(c)) || !c.trim())) {
    throw new Error('setChartData: this chart has numeric (date) categories; pass numbers');
  }
  // Derive all absolute ranges from the final native group order, including unequal XY lengths.
  const layout = embedded ? layoutChartSheet({...current, categories, series: bindings.map(item => item.data)}) : null;
  bindings.forEach((binding, index) => {
    const {element, data: row, previous} = binding;
    const refs = layout?.series[index];
    writeName(binding, refs);
    const x = row.xLabels ?? row.xValues;
    if (x) {
      const channel = child(element, 'xVal');
      if (channel && (isNumericChannel(channel) !== !!row.xValues || child(channel, 'multiLvlStrRef'))) {
        throw new Error('setChartData: cannot change the X channel type');
      }
      writeChannel(element, 'xVal', !row.xLabels, refs?.xValues, x);
      writeChannel(element, 'yVal', true, refs?.values, row.values);
      if (row.bubbleSizes) writeChannel(element, 'bubbleSize', true, refs?.bubbleSizes, row.bubbleSizes);
    } else {
      if (previous && !child(element, 'val')) throw new Error('setChartData: a series of this chart has no values');
      writeChannel(element, 'cat', numeric, layout?.categories, data.categories || !previous ? categories : null);
      writeChannel(element, 'val', true, refs?.values, data.series ? row.values : null);
    }
  });
  return layout?.grid;
}
