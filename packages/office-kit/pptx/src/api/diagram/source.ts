import { PACKAGE_ROOT, ownerOfRels, partName, resolveTarget, type PartName } from '../../internal/opc/index.ts';
import { REL_TYPES } from '../../internal/presentationml/index.ts';
import { cacheType, descendants, dsp, get } from '../../internal/diagram/xml.ts';
import { NS, getAttrValue, qname } from '../../internal/xml/index.ts';
import { INTERNAL_PACKAGE, SHAPE_ELEMENT, SHAPE_SLIDE, SLIDE_DOCUMENT, SLIDE_PART_NAME, type SlideData, type SlideShapeData } from '../_internal-symbols.ts';
import { readPartDoc } from '../fn/_part-placeholders.ts';

/**
 * Read the data independently of its optional drawing. A broken drawing can
 * still leave a usable outline, but never relax validation for mutations.
 * @param shape - Native frame.
 * @param writing - Check exclusive ownership of the relationship.
 * @returns Validated data model and its local resolver.
 */
export function diagramData(shape: SlideShapeData, writing = false) {
  const frame = shape[SHAPE_ELEMENT];
  if (frame.name.localName !== 'graphicFrame') return null;
  const links = descendants(frame, NS.diagram, 'relIds');
  if (links.length !== 1) return null;
  const slide = shape[SHAPE_SLIDE], owner = slide[SLIDE_PART_NAME], pkg = slide[INTERNAL_PACKAGE];
  /** @param from - Part owning the rel. @param id - Relationship id. @param type - Expected type. @returns Validated diagram part. */
  function related(from: PartName, id: string, type: string) {
    const matches = pkg.getRels(from)?.items.filter(r => r.id === id) ?? [];
    const item = matches[0];
    if (matches.length !== 1 || !item || item.type !== type || item.targetMode !== 'Internal') throw new Error('Invalid SmartArt relationship.');
    const name = item.target.startsWith('/') ? partName(item.target) : resolveTarget(from, item.target);
    if (!/^\/ppt\/diagrams\/[^/]+\.xml$/iu.test(name)) throw new Error('Expected a native diagram part.');
    return readPartDoc(pkg, name);
  }
  const key = qname('r', 'dm', NS.officeDocRels);
  const dataId = getAttrValue(links[0]!, key) ?? '';
  if (writing && descendants(slide[SLIDE_DOCUMENT].root, NS.diagram, 'relIds').filter(r => getAttrValue(r, key) === dataId).length !== 1)
    throw new Error('Multiple frames use this SmartArt relationship.');
  const data = related(owner, dataId, REL_TYPES.diagramData);
  const root = data.doc.root;
  if (root.name.namespaceURI !== NS.diagram || root.name.localName !== 'dataModel') throw new Error('Invalid SmartArt data model.');
  return { data, root, pkg, slide, owner, dataId, related };
}

/** @param shape - Native drawing. @param writing - Check that this frame owns the parts before editing. @returns Its data model and optional drawing, using only declared internal parts. */
export function diagramSource(shape: SlideShapeData, writing = false) {
  const model = diagramData(shape, writing);
  if (!model) return null;
  const { data, root, pkg, slide, owner, dataId, related } = model;
  const extensions = descendants(root, dsp, 'dataModelExt');
  if (extensions.length > 1) throw new Error('Ambiguous SmartArt cache.');
  if (!extensions.length) {
    if (writing) requireExclusive(slide, [data.part.name]);
    return { data, cache: null };
  }
  const id = get(extensions[0], 'relId') || getAttrValue(extensions[0]!, qname('r', 'id', NS.officeDocRels)) || '';
  const local = pkg.getRels(data.part.name)?.items.some(r => r.id === id && r.type === cacheType);
  const cache = related(local ? data.part.name : owner, id, cacheType);
  if (cache.doc.root.name.namespaceURI !== dsp || cache.doc.root.name.localName !== 'drawing') throw new Error('Invalid SmartArt drawing cache.');
  if (writing) {
    requireExclusive(slide, [data.part.name, cache.part.name]);
    // Separate data models on one slide can still point at the same slide-local drawing.
    if (!local) for (const link of pkg.getRels(owner)?.items ?? []) {
      if (link.type !== REL_TYPES.diagramData || link.targetMode !== 'Internal' || link.id === dataId) continue;
      const other = related(owner, link.id, REL_TYPES.diagramData);
      if (pkg.getRels(other.part.name)?.items.some(r => r.id === id && r.type === cacheType)) continue;
      if (descendants(other.doc.root, dsp, 'dataModelExt').some(ext =>
        (get(ext, 'relId') || getAttrValue(ext, qname('r', 'id', NS.officeDocRels))) === id))
        throw new Error('Multiple diagrams use this drawing cache.');
    }
  }
  return { data, cache };
}

/**
 * Resolve only this slide's diagram dependencies. A cache can be linked either
 * from the slide or from its data model. No diagram XML needs to be parsed.
 * @param slide - Owning slide.
 * @returns Internal part names used to invalidate rendered diagrams.
 */
export function getSlideDiagramPartNames(slide: SlideData): readonly string[] {
  const pkg = slide[INTERNAL_PACKAGE];
  const names = new Set<PartName>();
  /** @param owner - Relationship source. @param allowData - Only slide relationships may start another lookup. */
  function collect(owner: PartName, allowData: boolean): void {
    for (const item of pkg.getRels(owner)?.items ?? []) {
      const data = allowData && item.type === REL_TYPES.diagramData;
      if (item.targetMode !== 'Internal' || (!data && item.type !== cacheType)) continue;
      try {
        const name = item.target.startsWith('/') ? partName(item.target) : resolveTarget(owner, item.target);
        if (!names.has(name) && name.startsWith('/ppt/diagrams/')) {
          names.add(name);
          if (data) collect(name, false);
        }
      } catch { /* Keep malformed links opaque, just as the read path does. */ }
    }
  }
  collect(slide[SLIDE_PART_NAME], true);
  return [...names];
}

/**
 * Edits change a data model and possibly a drawing. Verify the package graph
 * once per mutation, keeping this work off the read and preview paths.
 * @param slide - Owning slide.
 * @param targets - Parts being changed.
 */
function requireExclusive(slide: SlideData, targets: PartName[]): void {
  const pkg = slide[INTERNAL_PACKAGE];
  const watched = new Set(targets.map(name => name.toLowerCase()));
  const seen = new Set<string>();
  for (const part of pkg.parts) {
    if (!part.name.endsWith('.rels')) continue;
    const owner = ownerOfRels(part.name);
    const links = owner ? pkg.getRels(owner) : pkg.rootRels();
    for (const link of links?.items ?? []) {
      if (link.targetMode !== 'Internal') continue;
      const target = resolveTarget(owner ?? PACKAGE_ROOT, link.target).toLowerCase();
      if (!watched.has(target)) continue;
      if (seen.has(target)) throw new Error('Cannot edit a SmartArt part shared with another object.');
      seen.add(target);
    }
  }
  if (seen.size !== watched.size) throw new Error('Missing SmartArt relationship.');
}

/**
 * Change only definitions created for this frame. Unknown producer-specific rules
 * and layouts shared by multiple frames must survive a content or reflow edit.
 * @param shape - Frame to relayout.
 * @param name - Existing model layout suffix.
 * @returns An exclusively owned QuireKit layout part.
 */
export function ownedLayout(shape: SlideShapeData, name: string) {
  const slide = shape[SHAPE_SLIDE], owner = slide[SLIDE_PART_NAME], pkg = slide[INTERNAL_PACKAGE];
  const key = qname('r', 'lo', NS.officeDocRels);
  const frame = descendants(shape[SHAPE_ELEMENT], NS.diagram, 'relIds')[0]!;
  const id = getAttrValue(frame, key);
  const links = pkg.getRels(owner)?.items.filter(link => link.id === id) ?? [];
  const link = links[0];
  if (!id || !name.startsWith('quire-') || !link || links.length !== 1 || link.type !== REL_TYPES.diagramLayout ||
    link.targetMode !== 'Internal' || descendants(slide[SLIDE_DOCUMENT].root, NS.diagram, 'relIds').filter(n => getAttrValue(n, key) === id).length !== 1)
    throw new Error('Choose a native diagram with its own QuireKit layout.');
  const target = resolveTarget(owner, link.target);
  requireExclusive(slide, [target]);
  const { part, doc } = readPartDoc(pkg, target);
  if (doc.root.name.namespaceURI !== NS.diagram || doc.root.name.localName !== 'layoutDef' ||
    get(doc.root, 'uniqueId') !== 'urn:quirekit:smartart:layout/' + name) throw new Error('Unexpected SmartArt layout definition.');
  return part;
}
