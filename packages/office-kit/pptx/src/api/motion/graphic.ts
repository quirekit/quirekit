import type { GraphicAnimationTarget } from './types.ts';
import { NS } from '../../internal/xml/index.ts';

/** @param id - Presentation point id. @returns Whether the id can be emitted as a DrawingML animation GUID. */
export function isDiagramGuid(id: string): boolean {
  return /^\{[A-F0-9]{8}(?:-[A-F0-9]{4}){3}-[A-F0-9]{12}\}$/u.test(id);
}

/**
 * Normalize native DrawingML selectors for both the public reader and the timeline.
 * Negative sentinel indices on an unused axis must never select a data point.
 * @param shapeId - Frame on the slide.
 * @param node - Direct child of the graphic selector.
 * @returns Scoped target, or null for ambiguous and malformed input.
 */
export function graphicAnimationTarget(shapeId: number, node: {
  name?: { namespaceURI: string; localName: string };
  attrs: readonly { name: { namespaceURI: string; localName: string }; value: string }[];
}): GraphicAnimationTarget | null {
  if (!Number.isSafeInteger(shapeId) || shapeId < 0 || node.name?.namespaceURI !== NS.dml) return null;
  /** @param name - Native attribute name. @returns Unqualified value. */
  const read = (name: string) => node.attrs.find(a => !a.name.namespaceURI && a.name.localName === name)?.value;
  if (node.name.localName === 'dgm') {
    const modelId = read('id');
    if (!modelId) return null;
    // Accept older producers' decimal model ids when reading. Native writes
    // require a GUID even if the diagram data model permits an integer.
    const decimal = /^\d{1,10}$/u.test(modelId) && Number(modelId) <= 2147483647;
    const guid = modelId.startsWith('{') ? modelId : '{' + modelId + '}';
    return decimal || isDiagramGuid(guid.toUpperCase()) ? { kind: 'diagram', shapeId, modelId } : null;
  }
  if (node.name.localName !== 'chart') return null;
  const build = read('bldStep');
  if (build !== 'gridLegend' && build !== 'series' && build !== 'category' && build !== 'ptInSeries' && build !== 'ptInCategory') return null;
  /** @param key - Series or category attribute. @returns A nonnegative index, or null. */
  const index = (key: string) => {
    const raw = read(key);
    return raw && /^\d+$/u.test(raw) && Number(raw) <= 2147483647 ? Number(raw) : null;
  };
  const series = build === 'category' || build === 'gridLegend' ? null : index('seriesIdx');
  const category = build === 'series' || build === 'gridLegend' ? null : index('categoryIdx');
  if (build !== 'gridLegend' && ((build !== 'category' && series === null) || (build !== 'series' && category === null))) return null;
  return { kind: 'chart', shapeId, build, series, category };
}

/** @param target - One sub-target. @returns Stable, shape-scoped lookup key for the timeline and its groups. */
export function graphicTargetKey(target: GraphicAnimationTarget): string {
  return target.kind === 'diagram' ? target.shapeId + ':d/' + target.modelId.toLowerCase()
    : [target.shapeId + ':c', target.build, target.series ?? '*', target.category ?? '*'].join('/');
}
