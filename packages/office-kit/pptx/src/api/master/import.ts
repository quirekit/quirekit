import { emptyRels, nextRelId, type PartName } from '../../internal/opc/index.ts';
import type { OpcPackage } from '../../internal/parts/index.ts';
import { copyPartGraphs } from '../../internal/parts/duplicate-graph.ts';
import { REL_TYPES } from '../../internal/presentationml/index.ts';
import { NS, allChildElements, attr, elem, firstChildElement, parseXml, qname } from '../../internal/xml/index.ts';
import { INTERNAL_PACKAGE, type PresentationData } from '../_internal-symbols.ts';
import { ATTR_ID, ATTR_R_ID, NAME_SLD_MASTER_ID_LST, PRES_PART_NAME, allocatePartNames, relativeTarget } from '../fn/_helpers.ts';
import { commitPartDoc, readPartDoc } from '../fn/_part-placeholders.ts';
import { allocateMasterLayoutIds, getSlideMasterLayouts, requireMaster } from '../fn/slide-masters.ts';
import { getSlideSize } from '../fn/slide-size.ts';

/**
 * A design may carry custom tags on a master, layout or individual shape.
 * Only standalone PresentationML tag lists qualify as passive metadata.
 * @param pkg - Staged destination package.
 * @param path - Copied metadata part name.
 * @param type - Declared content type.
 * @returns Whether this is a leaf tag list.
 */
function isDesignTagList(pkg: OpcPackage, path: PartName, type: string): boolean {
  if (!/^\/ppt\/tags\/[^/]+\.xml$/iu.test(path)
      || type !== 'application/vnd.openxmlformats-officedocument.presentationml.tags+xml'
      || pkg.getRels(path)?.items.length) return false;
  const { root } = parseXml(new TextDecoder().decode(pkg.getPart(path)!.data));
  return root.name.namespaceURI === NS.pml && root.name.localName === 'tagLst'
    && root.children.every(node => node.kind !== 'element'
      || (node.name.namespaceURI === NS.pml && node.name.localName === 'tag'));
}

/**
 * Copy a design and its related layouts, media and themes without importing slide content.
 * @param target - Destination deck.
 * @param source - Template deck. Can also be the destination when duplicating a design.
 * @param master - Selected part in the source.
 * @returns The newly registered independent master part.
 */
export function importSlideMaster(target: PresentationData, source: PresentationData, master: string): string {
  const name = requireMaster(source, master);
  const a = getSlideSize(source), b = getSlideSize(target);
  if (!a || !b || a.width !== b.width || a.height !== b.height) throw new RangeError('Use a template with the same slide size.');
  const layouts = getSlideMasterLayouts(source, name);
  if (!layouts.length) throw new Error('The template has no layouts.');
  return target[INTERNAL_PACKAGE].stage(pkg => {
    const pres = readPartDoc(pkg, PRES_PART_NAME);
    const ids = allocateMasterLayoutIds(pkg, pres.doc.root, layouts.length + 1);
    const dest = allocatePartNames(pkg, '/ppt/slideMasters/slideMaster', 1)[0]!;
    const copies = copyPartGraphs(source[INTERNAL_PACKAGE], pkg, new Map([[name, dest]]));
    // Do not pull slides, attached workbooks or macros into a presentation through
    // a design's transitive dependencies. Unrecognized graphs fail as a unit.
    for (const path of copies.values()) {
      const type = pkg.getPart(path)?.contentType ?? '';
      const allowed = isDesignTagList(pkg, path, type) || (/^\/ppt\/media\//iu.test(path) ? /^(image|audio|video)\//iu.test(type)
        : /^\/ppt\/(?:slideLayouts|theme|slideMasters)\//iu.test(path) &&
          /^application\/vnd\.openxmlformats-officedocument\.(?:presentationml\.slide(?:Layout|Master)|theme(?:Override)?)\+xml$/iu.test(type));
      if (!allowed ||
          (path !== dest && /^\/ppt\/slideMasters\//iu.test(path)))
        throw new Error('Template references content outside its design.');
    }
    const copy = readPartDoc(pkg, dest);
    const list = firstChildElement(copy.doc.root, qname('p', 'sldLayoutIdLst', NS.pml));
    const entries = list ? allChildElements(list, qname('p', 'sldLayoutId', NS.pml)) : [];
    if (entries.length !== layouts.length) throw new Error('Template has broken layout references.');
    entries.forEach((entry, index) => {
      entry.attrs = entry.attrs.filter(item => item.name.namespaceURI || item.name.localName !== 'id');
      entry.attrs.push(attr(ATTR_ID, String(ids[index + 1])));
    });
    copy.doc.root.attrs = copy.doc.root.attrs.filter(item => item.name.namespaceURI || item.name.localName !== 'preserve');
    copy.doc.root.attrs.push(attr(qname('', 'preserve', ''), '1'));
    commitPartDoc(copy);

    const rels = pkg.getRels(PRES_PART_NAME) ?? emptyRels();
    const id = nextRelId(rels.items.map(item => item.id));
    rels.items.push({ id, type: REL_TYPES.slideMaster, target: relativeTarget(PRES_PART_NAME, dest), targetMode: 'Internal' });
    pkg.setRels(PRES_PART_NAME, rels);
    let masters = firstChildElement(pres.doc.root, NAME_SLD_MASTER_ID_LST);
    if (!masters) pres.doc.root.children.unshift(masters = elem(NAME_SLD_MASTER_ID_LST));
    masters.children.push(elem(qname('p', 'sldMasterId', NS.pml), { attrs: [attr(ATTR_ID, String(ids[0])), attr(ATTR_R_ID, id)] }));
    commitPartDoc(pres);
    return dest;
  });
}
