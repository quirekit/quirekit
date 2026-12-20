import { NS, firstChildElement, isAlternateContent, qname, type XmlElement } from '../../xml/index.ts';
import { get, node } from '../xml.ts';

/** @param name - Local PresentationML name. @returns Its qualified name. */
export const p = (name: string) => qname('p', name, NS.pml);

/** @param name - Local DrawingML name. @returns Its qualified name. */
export const a = (name: string) => qname('a', name, NS.dml);

export const groupName = 'QuireKit SmartArt';

/**
 * Restrict compatibility writes to the single-frame envelope authored here.
 * Never take ownership of another producer's image or alternate group.
 * @param slot - Shape tree child.
 * @returns Native frame and its derived presentation group, if present.
 */
export function diagramBranches(slot: XmlElement) {
  if (!isAlternateContent(slot)) return null;
  const choice = firstChildElement(slot, qname('mc', 'Choice', NS.mc));
  const fallback = firstChildElement(slot, qname('mc', 'Fallback', NS.mc));
  if (!choice || !fallback || get(choice, 'Requires') !== 'dgm' ||
    (choice.prefixDecls.get('dgm') ?? slot.prefixDecls.get('dgm')) !== NS.diagram) return null;
  const frame = firstChildElement(choice, p('graphicFrame'));
  const group = firstChildElement(fallback, p('grpSp'));
  const props = group && firstChildElement(group, p('nvGrpSpPr'));
  const info = props && firstChildElement(props, p('cNvPr'));
  if (!frame || !group || get(info, 'name') !== groupName) return null;
  const graphic = firstChildElement(frame, a('graphic'));
  if (get(graphic && firstChildElement(graphic, a('graphicData')), 'uri') !== NS.diagram) return null;
  return { frame, group };
}

/**
 * Keep the fallback's child space fixed while the user moves or scales its frame.
 * @param frame - Slide-local native graphic frame.
 * @param group - Compatibility group.
 * @param previous - Original child extents when refreshing only the labels.
 */
export function syncTransform(frame: XmlElement, group: XmlElement, previous?: XmlElement | null): void {
  const props = firstChildElement(group, p('grpSpPr'));
  const source = firstChildElement(frame, p('xfrm'));
  const off = source && firstChildElement(source, a('off'));
  const size = source && firstChildElement(source, a('ext'));
  if (!props || !source || !off || !size) return;
  const original = firstChildElement(props, a('xfrm'));
  const inner = previous ?? (original && firstChildElement(original, a('chExt'))) ?? size;
  const dest = node('a:xfrm', {}, [
    node('a:off', { x: get(off, 'x'), y: get(off, 'y') }),
    node('a:ext', { cx: get(size, 'cx'), cy: get(size, 'cy') }),
    node('a:chOff', { x: 0, y: 0 }),
    node('a:chExt', { cx: get(inner, 'cx'), cy: get(inner, 'cy') }),
  ]);
  dest.attrs = source.attrs.filter(({ name }) => !name.namespaceURI && ['rot', 'flipH', 'flipV'].includes(name.localName));
  if (original) props.children[props.children.indexOf(original)] = dest;
  else props.children.unshift(dest);
}

/**
 * Visit shape slots only. Text runs and the potentially large cached drawing
 * below each branch are outside this walk.
 * @param container - Slide, master or layout shape tree, or a nested group.
 */
export function syncDiagramTransforms(container: XmlElement): void {
  for (const slot of container.children) {
    if (slot.kind !== 'element') continue;
    if (slot.name.namespaceURI === NS.pml && slot.name.localName === 'grpSp') syncDiagramTransforms(slot);
    else if (isAlternateContent(slot)) {
      const pair = diagramBranches(slot);
      if (pair) syncTransform(pair.frame, pair.group);
    }
  }
}
