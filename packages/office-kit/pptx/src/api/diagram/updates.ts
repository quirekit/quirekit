import { diagramBranches } from '../../internal/diagram/compatibility/branches.ts';
import { diagramSlot } from '../../internal/diagram/compatibility/group.ts';
import { outline } from '../../internal/diagram/tree.ts';
import { rename } from '../../internal/diagram/labels.ts';
import { labelChanges } from '../../internal/diagram/text/ranges.ts';
import type { SmartArtTextEdit } from '../../internal/diagram/types.ts';
import { dgm, dsp, descendants, get } from '../../internal/diagram/xml.ts';
import { firstChildElement, serializeXml, type XmlElement } from '../../internal/xml/index.ts';
import { SHAPE_ELEMENT, SHAPE_SLIDE, type SlideShapeData } from '../_internal-symbols.ts';
import { commitSlideData, encode, findShapeSlot, nextShapeId } from '../fn/_helpers.ts';
import { diagramSource } from './source.ts';

/**
 * @param shape - Native diagram to update.
 * @param edits - Literal edits measured before the first mutation.
 * @returns Document id and an operation publishing only after every label maps successfully.
 */
export function prepareLabels(shape: SlideShapeData, edits: readonly SmartArtTextEdit[]) {
  const source = diagramSource(shape, true);
  if (!source) throw new Error('Select a native SmartArt diagram.');
  const tree = outline(source.data.doc.root);
  for (const { ranges, ...change } of labelChanges(edits)) {
    rename(tree, source.cache?.doc.root, { op: 'text', ...change }, ranges);
  }
  return { id: tree.rootId, publish: () => publishDiagram(shape, source, tree, true) };
}

/**
 * Resolve every native label and its cached drawing before updating the first frame.
 * @param changes - One entry per frame, with offsets in the original labels.
 */
export function replaceSmartArtText(changes: ReadonlyMap<SlideShapeData, readonly SmartArtTextEdit[]>): void {
  const updates = Array.from(changes, ([shape, edits]) => prepareLabels(shape, edits));
  for (const update of updates) update.publish();
}

/**
 * @param shape - Graphic frame owning the detached parts.
 * @param source - Validated data and cache.
 * @param tree - Current native outline.
 * @param labelsOnly - Preserve existing geometry and child coordinates.
 */
export function publishDiagram(shape: SlideShapeData, source: NonNullable<ReturnType<typeof diagramSource>>,
  tree: ReturnType<typeof outline>, labelsOnly: boolean): void {
  const { data, cache } = source;
  // Neither part is published until both serializations succeed.
  const bytes = encode(serializeXml(data.doc));
  const drawing = cache && (!labelsOnly || descendants(cache.doc.root, dsp, 'sp').length) && encode(serializeXml(cache.doc));
  const layoutId = get(tree.doc && firstChildElement(tree.doc, dgm('prSet')), 'loTypeId');
  if (cache && drawing && layoutId.startsWith('urn:quirekit:smartart:layout/quire-'))
    refreshPortableGroup(shape, cache.doc.root, labelsOnly);
  if (cache && drawing) cache.part.data = drawing;
  data.part.data = bytes;
}

/**
 * Refresh a derived fallback, or upgrade a bare frame created before portable groups.
 * @param shape - QuireKit diagram.
 * @param cache - Detached drawing after editing.
 * @param labelsOnly - Preserve child coordinate space when the layout did not change.
 */
function refreshPortableGroup(shape: SlideShapeData, cache: XmlElement, labelsOnly: boolean): void {
  const found = findShapeSlot(shape);
  if (!found) throw new Error('Missing SmartArt frame.');
  const { parent, slot } = found;
  const frame = shape[SHAPE_ELEMENT];
  const previous = diagramBranches(slot);
  if (slot !== frame && previous?.frame !== frame) return;
  const slide = shape[SHAPE_SLIDE];
  const replacement = diagramSlot(frame, cache, nextShapeId(slide), previous?.group, labelsOnly);
  const index = parent.children.indexOf(slot);
  parent.children[index] = replacement;
  try { commitSlideData(slide); }
  catch (error) {
    parent.children[index] = slot;
    throw error;
  }
}
