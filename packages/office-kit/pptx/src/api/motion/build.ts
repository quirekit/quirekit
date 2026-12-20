import type { AnimationOptions } from '../../internal/presentationml/index.ts';
import { NS, attr, cloneElement, elem, qname, type XmlElement } from '../../internal/xml/index.ts';
import { descendants } from '../../internal/diagram/xml.ts';
import { type SlideShapeData, SHAPE_SNAPSHOT } from '../_internal-symbols.ts';
import { getShapeChartSpec } from '../fn/charts.ts';
import { getShapeSmartArt } from '../diagram/edit.ts';
import { getSmartArtBuildIds, getSmartArtPrimitives } from '../diagram/preview.ts';
import { isDiagramGuid } from './graphic.ts';
import { child, element } from './tree.ts';

/** @param name - DrawingML selector. @param values - Native values. @returns One DrawingML element. */
const drawing = (name: string, values: Record<string, string>) => elem(qname('a', name, NS.dml), {
  attrs: Object.entries(values).map(([key, value]) => attr(qname('', key, ''), value)),
});

/**
 * Resolve only unambiguous native targets. The editor offers the build under
 * the same conditions as the writer, including for imported diagrams.
 * @param shape - Candidate frame.
 * @returns Ordered presentation ids, or null when the mapping cannot be written.
 */
export function getSmartArtAnimationPoints(shape: SlideShapeData): readonly string[] | null {
  const model = getShapeSmartArt(shape);
  if (!model?.nodes.length || model.nodes.length > 512 || (!model.canReflow && !model.hasDrawing)) return null;
  const ids = getSmartArtBuildIds(shape).nodes;
  const cached = model.hasDrawing ? new Set(getSmartArtPrimitives(shape).map(item => item.modelId)) : null;
  const seen = new Set<string>();
  for (const node of model.nodes) {
    const candidates = (ids.get(node.id) ?? []).filter(id => !cached || cached.has(id));
    const id = candidates[0];
    if (!id || !isDiagramGuid(id) || candidates.length !== 1 || seen.has(id)) return null;
    seen.add(id);
  }
  return [...seen];
}

/**
 * Each native build shares one build-list entry, with independent time nodes per mark.
 * @param shape - Validated frame.
 * @param options - Requested grouping and effect.
 * @returns Native selectors in click order, or null for a regular shape animation.
 */
export function graphicBuild(shape: SlideShapeData, options: AnimationOptions) {
  const { chartBuild, diagramBuild } = options;
  if (!chartBuild && !diagramBuild) return null;
  if ((chartBuild && diagramBuild) || (options.build && options.build !== 'asOneObject'))
    throw new RangeError('Choose a single graphic build without a text build.');
  if (!['appear', 'disappear', 'fadeIn', 'fadeOut', 'flyIn', 'flyOut', 'wipeIn', 'wipeOut', 'shapeIn', 'shapeOut'].includes(options.effect))
    throw new RangeError('Choose an entrance or exit supported by graphic builds.');
  if (diagramBuild) {
    const points = diagramBuild === 'one' && getSmartArtAnimationPoints(shape);
    if (!points) throw new RangeError('Each animated SmartArt node needs a unique drawable presentation point.');
    const selectors = points.map(id => drawing('dgm', { id }));
    return { selectors, kind: 'bldDgm', value: diagramBuild };
  }

  const chart = getShapeChartSpec(shape);
  if (!chartBuild || !['series', 'category', 'seriesEl', 'categoryEl'].includes(chartBuild) ||
      !chart || (chart.kind !== 'column' && chart.kind !== 'bar')) throw new RangeError('Select a column or bar chart.');
  const series = chart.series.length, categories = chart.categories.length;
  const individual = chartBuild.endsWith('El'), bySeries = chartBuild.startsWith('series');
  const count = individual ? series * categories : bySeries ? series : categories;
  if (!series || !categories || count > 512 || chart.series.some(item => item.values.length !== categories))
    throw new RangeError('Use a rectangular chart with 1–512 build steps.');
  /** @param bldStep - Target kind. @param s - Series index. @param c - Category index. @returns One mark selector. */
  const point = (bldStep: string, s: number, c: number) =>
    drawing('chart', { bldStep, seriesIdx: String(s), categoryIdx: String(c) });
  const selectors = [point('gridLegend', -3, -3)];
  for (let i = 0; i < count; i++) {
    if (!individual) selectors.push(bySeries ? point('series', i, -4) : point('category', -4, i));
    else selectors.push(bySeries ? point('ptInSeries', Math.floor(i / categories), i % categories)
      : point('ptInCategory', i % series, Math.floor(i / series)));
  }
  return { selectors, kind: 'bldChart', value: chartBuild };
}

/**
 * Specialize a detached effect before the normal click-group merger allocates ids.
 * @param fresh - Single-effect timing tree.
 * @param build - Requested graphic group.
 * @param index - Zero-based mark.
 * @param shape - Original frame.
 */
export function applyGraphicBuild(fresh: XmlElement, build: NonNullable<ReturnType<typeof graphicBuild>>, index: number, shape: SlideShapeData): void {
  const list = child(fresh, 'bldLst');
  const marks = descendants(fresh, NS.pml, 'spTgt');
  if (!list || !marks.length) throw new RangeError('Effect does not support a graphic build.');
  for (const target of marks) target.children = [element('graphicEl', {}, [cloneElement(build.selectors[index]!)])];
  list.children = [element('bldGraphic', { spid: String(shape[SHAPE_SNAPSHOT].id), grpId: '0' }, [
    element('bldSub', {}, [drawing(build.kind, { bld: build.value })]),
  ])];
}
