import { newGuid } from '../../internal/bounds.ts';
import {
  emptyRels,
  nextRelId,
  partName,
  resolveTarget,
  type PartName,
} from '../../internal/opc/index.ts';
import type { OpcPackage } from '../../internal/parts/index.ts';
import { MODERN_COMMENTS_NS, REL_TYPES } from '../../internal/presentationml/index.ts';
import {
  NS,
  allChildElements,
  attr,
  getAttrValue,
  parseXml,
  qname,
  serializeXml,
  walkElements,
  type XmlElement,
} from '../../internal/xml/index.ts';
import { PRES_PART_NAME, decode, encode } from '../fn/_helpers.ts';

/**
 * @param pkg - Presentation package.
 * @param owner - Relationship owner.
 * @param type - Relationship type.
 * @returns Related part if present.
 */
function related(pkg: OpcPackage, owner: PartName, type: string) {
  const rel = pkg.getRels(owner)?.items.find((r) => r.type === type && r.targetMode !== 'External');
  return rel ? pkg.getPart(resolveTarget(owner, rel.target)) : null;
}

/**
 * @param node - Author, comment or reply.
 * @param key - Unqualified attribute name.
 * @returns The attribute's string value.
 */
function field(node: XmlElement, key: string) {
  return getAttrValue(node, qname('', key, '')) ?? '';
}

/**
 * @param node - Target XML element.
 * @param key - Unqualified attribute.
 * @param value - Replacement value.
 */
function set(node: XmlElement, key: string, value: string) {
  node.attrs = node.attrs.filter((a) => a.name.namespaceURI || a.name.localName !== key);
  node.attrs.push(attr(qname('', key, ''), value));
}

/**
 * Stage a single identity namespace before publishing the copied graph. Only
 * referenced authors travel. A legacy parent may follow its replies in the XML.
 * @param source - Original package.
 * @param target - Receiving package.
 * @param slides - Selected source part names.
 * @param modern - Modern UUIDs or legacy author-local indices.
 * @returns A deferred writer keyed by the graph's part mapping.
 */
export function prepareComments(
  source: OpcPackage,
  target: OpcPackage,
  slides: Iterable<PartName>,
  modern: boolean,
) {
  const role = modern ? REL_TYPES.authors : REL_TYPES.commentAuthors;
  const sourceAuthors = related(source, PRES_PART_NAME, role);
  if (!sourceAuthors) return null;
  const previous = related(target, PRES_PART_NAME, role);
  const original = parseXml(decode(sourceAuthors.data));
  const registry = parseXml(decode((previous ?? sourceAuthors).data));
  if (!previous) registry.root.children = [];
  const ns = modern ? MODERN_COMMENTS_NS : NS.pml;
  const name = modern ? qname('p188', 'author', ns) : qname('p', 'cmAuthor', ns);
  const from = new Map(
    allChildElements(original.root, name).map((node) => [field(node, 'id'), node]),
  );
  const users = [...allChildElements(registry.root, name)];
  const assigned = new Map<string, XmlElement>();
  const changed = new Map<PartName, Uint8Array>();
  for (const slide of slides) {
    const part = related(source, slide, modern ? REL_TYPES.modernComment : REL_TYPES.comments);
    if (!part) continue;
    const doc = parseXml(decode(part.data));
    const indices = new Map<string, [string, string]>();
    const parents: XmlElement[] = [];
    walkElements(doc.root, (node) => {
      const { namespaceURI, localName } = node.name;
      if (
        !modern &&
        localName === 'parentCm' &&
        namespaceURI === 'http://schemas.microsoft.com/office/powerpoint/2012/main'
      ) {
        parents.push(node);
      }
      if (namespaceURI !== ns || (localName !== 'cm' && !(modern && localName === 'reply'))) return;
      const old = field(node, 'authorId');
      const profile = from.get(old);
      if (!profile) throw new Error('Missing imported comment author ' + old);
      let author = assigned.get(old);
      if (!author) {
        const keys = modern
          ? ['id', 'name', 'initials', 'providerId', 'userId']
          : ['name', 'initials'];
        author = users.find((u) => keys.every((k) => field(u, k) === field(profile, k)));
        if (!author) {
          author = profile;
          if (modern) {
            if (users.some((u) => field(u, 'id') === old)) set(author, 'id', newGuid());
          } else {
            const next = users.reduce((n, u) => Math.max(n, Number(field(u, 'id')) + 1), 0);
            set(author, 'id', String(next));
            set(author, 'lastIdx', '0');
          }
          registry.root.children.push(author);
          users.push(author);
        }
        assigned.set(old, author);
      }
      const id = field(author, 'id');
      set(node, 'authorId', id);
      if (modern) {
        set(node, 'id', newGuid());
      } else {
        const next = String(Number(field(author, 'lastIdx')) + 1);
        indices.set(old + ':' + field(node, 'idx'), [id, next]);
        set(author, 'lastIdx', next);
        set(node, 'idx', next);
      }
    });
    for (const parent of parents) {
      const pair = indices.get(field(parent, 'authorId') + ':' + field(parent, 'idx'));
      if (!pair) throw new Error('Missing imported comment parent');
      set(parent, 'authorId', pair[0]);
      set(parent, 'idx', pair[1]);
    }
    changed.set(part.name, encode(serializeXml(doc)));
  }
  if (!changed.size) return null;
  /**
   * @param copies - Original and destination part names after graph validation.
   */
  return (copies: ReadonlyMap<string, PartName>) => {
    for (const [original, bytes] of changed) {
      const name = copies.get(original.toLowerCase());
      const part = name ? target.getPart(name) : null;
      if (!part) throw new Error('Missing copied comment part');
      part.data = bytes;
    }
    const data = encode(serializeXml(registry));
    if (previous) {
      previous.data = data;
      return;
    }
    const base = modern ? '/ppt/authors' : '/ppt/commentAuthors';
    let path = partName(base + '.xml');
    for (let n = 1; target.getPart(path); n++) path = partName(base + n + '.xml');
    target.addPart(path, sourceAuthors.contentType, data);
    const rels = target.getRels(PRES_PART_NAME) ?? emptyRels();
    rels.items.push({
      id: nextRelId(rels.items.map((r) => r.id)),
      type: role,
      target: path,
      targetMode: 'Internal',
    });
    target.setRels(PRES_PART_NAME, rels);
  };
}
