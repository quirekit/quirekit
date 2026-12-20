import { NS } from '../../internal/xml/index.ts';
import { descendants, get } from '../../internal/diagram/xml.ts';
import type { DiagramBox } from '../../internal/diagram/types.ts';
import { SHAPE_SLIDE, SHAPE_SNAPSHOT, type SlideShapeData } from '../_internal-symbols.ts';
import { findSlideTimingElement } from '../fn/_animation-timing.ts';
import { getSmartArtBuildIds } from './preview.ts';

/**
 * Keep presentation ids bound to their data points across moves and reflow.
 * Reject ambiguous projections or removal of an animated point before publishing.
 * @param shape - Frame in the original package.
 * @param boxes - Proposed layout from a detached data model.
 * @returns Existing one-to-one presentation ids, keyed by surviving data id.
 */
export function retainedPresentationIds(shape: SlideShapeData, boxes: DiagramBox[]) {
  const ids = new Map<string, string>();
  const timing = findSlideTimingElement(shape[SHAPE_SLIDE]);
  if (!timing) return ids;
  const targets = descendants(timing, NS.pml, 'spTgt')
    .filter(target => get(target, 'spid') === String(shape[SHAPE_SNAPSHOT].id))
    .flatMap(target => descendants(target, NS.dml, 'dgm'));
  if (!targets.length) return ids;

  const referenced = new Set(targets.map(target => get(target, 'id')));
  const { nodes } = getSmartArtBuildIds(shape);
  for (const box of boxes) {
    // Desktop layouts may add an unpainted container for each visible node.
    const points = nodes.get(box.id)?.filter(id => referenced.has(id));
    if (points?.length === 1) ids.set(box.id, points[0]!);
  }
  const preserved = new Set(ids.values());
  if (targets.some(target => !preserved.has(get(target, 'id'))))
    throw new Error('Remove the animation of this SmartArt point or connector before changing the diagram structure.');
  return ids;
}
