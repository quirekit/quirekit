import { diagramLayout } from '../../internal/diagram/arrange.ts';
import { layoutDefinition } from '../../internal/diagram/definitions.ts';
import { outline } from '../../internal/diagram/tree.ts';
import { rename } from '../../internal/diagram/labels.ts';
import { restructure } from '../../internal/diagram/structure.ts';
import { rebuildDrawing } from '../../internal/diagram/cache.ts';
import type { SmartArtModel, SmartArtEdit } from '../../internal/diagram/types.ts';
import { dsp, descendants, runs } from '../../internal/diagram/xml.ts';
import { textContent } from '../../internal/xml/index.ts';
import { SHAPE_SLIDE, type SlideShapeData } from '../_internal-symbols.ts';
import { getShapeBounds } from '../fn/shape-read-base.ts';
import { encode, decode } from '../fn/_helpers.ts';
import { prepareLabels, publishDiagram } from './updates.ts';
import { retainedPresentationIds } from './animated.ts';
import { attachDrawing } from './drawing.ts';
import { diagramSource, ownedLayout } from './source.ts';

/** @param shape - Graphic frame. @returns The native outline, or null for unrelated or opaque graphics. */
export function getShapeSmartArt(shape: SlideShapeData): SmartArtModel | null {
  try {
    const source = diagramSource(shape);
    if (!source) return null;
    const { nodes, canReflow, layout, family, data } = outline(source.data.doc.root);
    const labels: SmartArtModel['labels'] = [];
    for (const [id, point] of data) runs(point).forEach((run, index) => {
      labels.push({ label: labels.length + 1, text: textContent(run), id, run: index + 1 });
    });
    const hasDrawing = !!source.cache && descendants(source.cache.doc.root, dsp, 'sp').length > 0;
    return { nodes, labels, layout, family, canReflow: canReflow && !!getShapeBounds(shape), hasDrawing };
  } catch { return null; }
}

/** @param shape - Graphic frame. @returns The exact cache, if one was linked to this diagram. */
export function getSmartArtDrawing(shape: SlideShapeData): string | null {
  try {
    const cache = diagramSource(shape)?.cache;
    return cache && descendants(cache.doc.root, dsp, 'sp').length ? decode(cache.part.data) : null;
  } catch { return null; }
}

/**
 * @param shape - Existing native SmartArt frame.
 * @param change - A label replacement, hierarchy edit or explicit reflow.
 * @returns The changed point's stable id, or the document id for reflow or batch replacement.
 */
export function editSmartArt(shape: SlideShapeData, change: SmartArtEdit): string {
  if (change.op === 'replace') {
    const update = prepareLabels(shape, change.edits);
    update.publish();
    return update.id;
  }
  const source = diagramSource(shape, true);
  if (!source) throw new Error('Select a native SmartArt diagram.');
  const { data, cache } = source;
  const tree = outline(data.doc.root);
  const replacement = change.op === 'layout' ? {
    part: ownedLayout(shape, tree.layout), bytes: encode(layoutDefinition(change.layout)),
  } : undefined;
  let id: string;
  if (change.op === 'text') {
    rename(tree, cache?.doc.root, change);
    id = change.id;
  } else {
    const bounds = getShapeBounds(shape);
    if (!bounds) throw new Error('Cannot determine the SmartArt frame.');
    const result = restructure(tree, change);
    const boxes = diagramLayout(result.updated.nodes, bounds.w, bounds.h, result.updated.family!);
    const ids = retainedPresentationIds(shape, boxes);
    if (!cache) {
      attachDrawing(shape[SHAPE_SLIDE], data, result.updated, boxes, ids);
      if (replacement) replacement.part.data = replacement.bytes;
      return result.id;
    }
    rebuildDrawing(result.updated, cache.doc.root, boxes, ids);
    id = result.id;
  }
  publishDiagram(shape, source, tree, change.op === 'text');
  if (replacement) replacement.part.data = replacement.bytes;
  return id;
}
