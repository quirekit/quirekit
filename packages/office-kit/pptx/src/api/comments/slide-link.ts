import { newGuid } from '../../internal/bounds.ts';
import { resolveTarget } from '../../internal/opc/index.ts';
import { CREATION_ID_URI, MODERN_COMMENTS_NS, P14_NS, PC_NS, REL_TYPES } from '../../internal/presentationml/index.ts';
import {
  NS, allChildElements, attr, elem, firstChildElement, getAttrValue, parseXml, qname,
  qnameEquals, serializeXml, walkElements, type XmlElement,
} from '../../internal/xml/index.ts';
import { INTERNAL_PACKAGE, SLIDE_DOCUMENT, SLIDE_PART_NAME, type SlideData } from '../_internal-symbols.ts';
import { commitSlideData, decode, encode } from '../fn/_helpers.ts';

const linkUri = '{6950BFC3-D8DA-4A85-94F7-54DA5524770B}';
const extList = qname('p', 'extLst', NS.pml);
const ext = qname('p', 'ext', NS.pml);
const uri = qname('', 'uri', '');
const relation = qname('p188', 'commentRel', MODERN_COMMENTS_NS);
const rId = qname('r', 'id', NS.officeDocRels);
const creation = qname('p14', 'creationId', P14_NS);
const value = qname('', 'val', '');

/**
 * @param parent - Slide or common slide data.
 * @param key - Extension identifier.
 * @returns Existing or newly appended extension, preserving all siblings.
 */
function extension(parent: XmlElement, key: string): XmlElement {
  let list = firstChildElement(parent, extList);
  if (!list) parent.children.push(list = elem(extList));
  let entry = allChildElements(list, ext).find(node => getAttrValue(node, uri)?.toUpperCase() === key);
  if (!entry) list.children.push(entry = elem(ext, { attrs: [attr(uri, key)] }));
  return entry;
}

/**
 * Keep the slide's explicit comment reference and its relationship synchronized.
 * @param slide - Owner of the comment part.
 * @param id - Relationship id, or null when deleting the last thread.
 */
export function linkModernComments(slide: SlideData, id: string | null): void {
  const root = slide[SLIDE_DOCUMENT].root;
  if (id !== null) {
    const entry = extension(root, linkUri);
    let link = firstChildElement(entry, relation);
    if (!link) entry.children.push(link = elem(relation));
    if (getAttrValue(link, rId) === id) return;
    link.attrs = [...link.attrs.filter(item => !qnameEquals(item.name, rId)), attr(rId, id)];
  } else {
    const list = firstChildElement(root, extList);
    if (!list) return;
    let changed = false;
    for (const entry of allChildElements(list, ext)) {
      if (getAttrValue(entry, uri)?.toUpperCase() !== linkUri || !firstChildElement(entry, relation)) continue;
      entry.children = entry.children.filter(node => node.kind !== 'element' || !qnameEquals(node.name, relation));
      if (!entry.children.length) list.children = list.children.filter(node => node !== entry);
      changed = true;
    }
    if (!changed) return;
    if (!list.children.length) root.children = root.children.filter(node => node !== list);
  }
  commitSlideData(slide);
}

/**
 * The creation id belongs to p:cSld. A copy must acquire its own identity,
 * while normal edits reuse the existing producer id.
 * @param slide - Commented slide.
 * @param renew - Whether the slide was just duplicated.
 * @returns Numeric identity for a slide moniker, or null on incomplete slides.
 */
export function slideCreationId(slide: SlideData, renew = false): number | null {
  const common = firstChildElement(slide[SLIDE_DOCUMENT].root, qname('p', 'cSld', NS.pml));
  if (!common) return null;
  const entry = extension(common, CREATION_ID_URI);
  let node = firstChildElement(entry, creation);
  if (!node) entry.children.push(node = elem(creation));
  const raw = getAttrValue(node, value);
  if (!renew && raw && /^\d+$/u.test(raw) && Number(raw) <= 0xffffffff) return Number(raw);
  const id = Number.parseInt(newGuid().slice(1, 9), 16);
  node.attrs = [...node.attrs.filter(item => !qnameEquals(item.name, value)), attr(value, String(id))];
  commitSlideData(slide);
  return id;
}

/**
 * Rebind slide monikers without rewriting shape, text range or author IDs.
 * @param slide - New slide after its dependencies have been cloned.
 * @param slideId - New numeric address in the presentation order.
 */
export function rebindCopiedComments(slide: SlideData, slideId: number): void {
  const pkg = slide[INTERNAL_PACKAGE];
  const owner = slide[SLIDE_PART_NAME];
  const link = pkg.getRels(owner)?.items.find(item => item.type === REL_TYPES.modernComment && item.targetMode !== 'External');
  if (!link) return;
  const part = pkg.getPart(resolveTarget(owner, link.target));
  if (!part) return;
  const doc = parseXml(decode(part.data));
  const id = slideCreationId(slide, true);
  linkModernComments(slide, link.id);
  if (id === null) return;
  walkElements(doc.root, node => {
    if (node.name.namespaceURI !== PC_NS || node.name.localName !== 'sldMk') return;
    node.attrs = node.attrs.map(field => {
      if (field.name.namespaceURI) return field;
      if (field.name.localName === 'cId') return attr(field.name, String(id));
      if (field.name.localName === 'sldId') return attr(field.name, String(slideId));
      return field;
    });
  });
  part.data = encode(serializeXml(doc));
}
