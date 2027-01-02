import { NS, type XmlElement, firstChildElement, getAttrValue, qname } from '../../internal/xml/index.ts';
import { type SlideData } from '../_internal-symbols.ts';
import { isShapeSlot } from './_helpers.ts';
import { removeMediaTimingNodes } from './_media-timing.ts';
import { planShapeAnimationRemoval } from './slide-animation-edit.ts';

/**
 * @param el Shape or group being removed.
 * @param into Includes nested shapes so their timing is removed too.
 */
export const collectShapeIds = (el: XmlElement, into: Set<number>): void => {
  if (el.name.namespaceURI === NS.pml && el.name.localName === 'cNvPr') {
    const id = Number.parseInt(getAttrValue(el, qname('', 'id', '')) ?? '', 10);
    if (Number.isFinite(id)) into.add(id);
    return;
  }
  for (const c of el.children) {
    if (c.kind === 'element') collectShapeIds(c, into);
  }
};

/**
 * @param group Existing or planned group.
 * @returns Coordinate transform of the outer frame and child space.
 */
function transform(group: XmlElement): XmlElement {
  const props = firstChildElement(group, qname('p', 'grpSpPr', NS.pml));
  const xfrm = props && firstChildElement(props, qname('a', 'xfrm', NS.dml));
  if (!xfrm) throw new Error('groupShapes: missing group transform');
  return xfrm;
}

/**
 * @param slide Owning slide.
 * @param group Existing group whose links, animations and outer frame must survive.
 * @param plan Validated shapes and tight bounds of their new coordinate space.
 */
export function replaceGroupContents(slide: SlideData, group: XmlElement, plan: XmlElement): void {
  const frame = transform(group);
  const space = transform(plan);
  const coordinates = ['chOff', 'chExt'].map((name) => {
    const key = qname('a', name, NS.dml);
    const before = firstChildElement(frame, key);
    const after = firstChildElement(space, key);
    if (!before || !after) throw new Error('groupShapes: incomplete child coordinates');
    return { before, after };
  });
  const removed = new Set<number>();
  for (const slot of group.children.filter(isShapeSlot)) collectShapeIds(slot, removed);
  const dropAnimations = planShapeAnimationRemoval(slide, removed);

  // Resolve all fallible checks before touching the live tree. The group itself
  // remains at its original sibling index, including when followed by extLst.
  const contents = group.children.filter((node): boolean => !isShapeSlot(node));
  const end = contents.findIndex((node) => node.kind === 'element' && node.name.localName === 'extLst');
  contents.splice(end < 0 ? contents.length : end, 0, ...plan.children.filter(isShapeSlot));
  group.children = contents;
  for (const { before, after } of coordinates) frame.children[frame.children.indexOf(before)] = after;
  dropAnimations();
  removeMediaTimingNodes(slide, removed);
}
