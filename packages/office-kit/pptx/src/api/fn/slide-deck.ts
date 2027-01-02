// Deck manipulation: add, remove, reorder, duplicate, import, merge.

import {
  type PartName,
  basename,
  emptyRels,
  nextRelId,
  partName,
  relsPartNameFor,
  resolveTarget,
} from '../../internal/opc/index.ts';
import type { OpcPackage } from '../../internal/parts/index.ts';
import { copyPartGraphs, duplicatePartGraph } from '../../internal/parts/duplicate-graph.ts';
import { REL_TYPES, buildSlideFromLayout } from '../../internal/presentationml/index.ts';
import {
  NS,
  type XmlDocument,
  type XmlElement,
  allChildElements,
  childElements,
  attr,
  elem,
  firstChildElement,
  getAttrValue,
  parseXml,
  qname,
  serializeXml,
} from '../../internal/xml/index.ts';
import {
  INTERNAL_PACKAGE,
  LAYOUT_PART,
  LAYOUT_PART_NAME,
  type PresentationData,
  SLIDE_DOCUMENT,
  SLIDE_PART_NAME,
  type SlideData,
  type SlideLayoutData,
} from '../_internal-symbols.ts';
import {
  ATTR_ID,
  ATTR_R_ID,
  NAME_CSLD,
  NAME_PRESENTATION,
  NAME_SLD_ID,
  NAME_SLD_ID_LST,
  NAME_SLD_MASTER_ID_LST,
  NAME_SP_TREE,
  PRES_PART_NAME,
  SLD_ID_MAX,
  SLD_ID_MIN,
  SLIDE_CONTENT_TYPE,
  commitSlideData,
  refreshSlideData,
  decode,
  encode,
} from './_helpers.ts';
import {
  findSlideLayoutByType,
  getSlideLayoutType,
  getSlideLayouts,
  getSlideLayoutPlaceholders,
} from './layouts.ts';
import { prepareComments } from '../comments/transfer.ts';
import { rebindCopiedComments } from '../comments/slide-link.ts';
import { buildSlideData, getSlides, refreshSlideOrder } from './slide-query.ts';
import { setSlideBody, setSlideTitle } from './embedded.ts';
import { removeCustomShowSlideReferences } from './custom-shows.ts';

// ---------------------------------------------------------------------------
// Deck manipulation.

const ensureSldIdLst = (presentationRoot: XmlElement): XmlElement => {
  const existing = firstChildElement(presentationRoot, NAME_SLD_ID_LST);
  if (existing !== null) return existing;
  const fresh = elem(NAME_SLD_ID_LST);
  const masterLst = firstChildElement(presentationRoot, NAME_SLD_MASTER_ID_LST);
  if (masterLst === null) {
    presentationRoot.children.unshift(fresh);
    return fresh;
  }
  const idx = presentationRoot.children.indexOf(masterLst);
  presentationRoot.children.splice(idx + 1, 0, fresh);
  return fresh;
};

const allocateSldId = (sldIdLst: XmlElement): number => {
  let max = SLD_ID_MIN - 1;
  for (const sldId of allChildElements(sldIdLst, NAME_SLD_ID)) {
    const raw = getAttrValue(sldId, ATTR_ID);
    if (raw === null) continue;
    const n = Number.parseInt(raw, 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  const next = Math.max(SLD_ID_MIN, max + 1);
  if (next > SLD_ID_MAX) {
    throw new Error(`sldId allocator exhausted (next would be ${next}, max ${SLD_ID_MAX})`);
  }
  return next;
};

const allocateSlideN = (pkg: OpcPackage): number => {
  let next = 1;
  for (const p of pkg.parts) {
    const m = p.name.match(/^\/ppt\/slides\/slide(\d+)\.xml$/);
    if (m?.[1] !== undefined) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n >= next) next = n + 1;
    }
  }
  return next;
};

const requirePresentationDoc = (pkg: OpcPackage): XmlDocument => {
  const presPart = pkg.getPart(PRES_PART_NAME);
  if (!presPart) throw new Error('presentation.xml is missing');
  const doc = parseXml(decode(presPart.data));
  if (
    doc.root.name.namespaceURI !== NAME_PRESENTATION.namespaceURI ||
    doc.root.name.localName !== 'presentation'
  ) {
    throw new Error('presentation.xml root is not <p:presentation>');
  }
  return doc;
};

/**
 * Convenience over `addSlide` that picks a layout automatically:
 *
 *   1. The layout with `<p:sldLayout type="blank">`, if present.
 *   2. Otherwise, the first available layout (alphabetical by
 *      part name).
 *
 * Throws when the package carries no layouts at all (which would
 * be a structurally-broken deck).
 */
export const addBlankSlide = (pres: PresentationData): SlideData => {
  const blank = findSlideLayoutByType(pres, 'blank');
  if (blank) return addSlide(pres, { layout: blank });
  const layouts = getSlideLayouts(pres);
  if (layouts.length === 0) {
    throw new Error('addBlankSlide: package has no slide layouts to inherit from');
  }
  return addSlide(pres, { layout: layouts[0]! });
};

/**
 * Sugar over `addSlide` + `setSlideTitle` + `setSlideBody` for the
 * "title + body" pattern. Picks the `obj` (Title and Content)
 * layout when present, falling back to the first layout with a
 * body placeholder.
 *
 * Throws if no layout in the package offers a body slot.
 */
export const addContentSlide = (
  pres: PresentationData,
  opts: { title?: string; body?: string },
): SlideData => {
  const objLayout = findSlideLayoutByType(pres, 'obj');
  const layout =
    objLayout ??
    getSlideLayouts(pres).find((l) =>
      getSlideLayoutPlaceholders(l).some((p) => p.type === null || p.type === 'body'),
    );
  if (!layout) {
    throw new Error('addContentSlide: no layout with a body placeholder found');
  }
  const slide = addSlide(pres, { layout });
  if (opts.title !== undefined) setSlideTitle(slide, opts.title);
  if (opts.body !== undefined) setSlideBody(slide, opts.body);
  return slide;
};

/**
 * Sugar over `addSlide` + `setSlideTitle` for the section-divider
 * pattern. Picks `<p:sldLayout type="secHead">` when present (the
 * the reference desktop app's "Section Header" layout); otherwise falls back to a
 * `title`-typed layout or the first available layout.
 */
export const addSectionHeaderSlide = (pres: PresentationData, title: string): SlideData => {
  const layout =
    findSlideLayoutByType(pres, 'secHead') ??
    findSlideLayoutByType(pres, 'title') ??
    getSlideLayouts(pres)[0];
  if (!layout) {
    throw new Error('addSectionHeaderSlide: package has no slide layouts to inherit from');
  }
  const slide = addSlide(pres, { layout });
  setSlideTitle(slide, title);
  return slide;
};

/**
 * Sugar over `addSlide` + `setSlideTitle` for the common
 * "title slide + set heading" pattern. Picks the `title` layout
 * first, then falls back to the first non-blank layout.
 *
 * Throws when the package carries no layouts at all.
 */
export const addTitleSlide = (pres: PresentationData, title: string): SlideData => {
  const titleLayout =
    findSlideLayoutByType(pres, 'title') ?? findSlideLayoutByType(pres, 'obj') ?? null;
  const layout =
    titleLayout ??
    getSlideLayouts(pres).find((l) => getSlideLayoutType(l) !== 'blank') ??
    getSlideLayouts(pres)[0];
  if (!layout) {
    throw new Error('addTitleSlide: package has no slide layouts to inherit from');
  }
  const slide = addSlide(pres, { layout });
  setSlideTitle(slide, title);
  return slide;
};

/**
 * Adds a new slide bound to `layout`. Returns the new `SlideData`.
 *
 * Allocates a fresh part name, sldId, and rId; clones layout
 * placeholders into the slide; writes `[Content_Types].xml`, the
 * slide's `.rels`, presentation's `.rels`, and `<p:sldIdLst>`. The
 * deck cache is updated while existing slide handles remain valid.
 * The layout must belong to this presentation.
 */
export const addSlide = (pres: PresentationData, options: { layout: SlideLayoutData }): SlideData =>
  insertSlides(pres, [options], Infinity)[0]!;

function insertSlides(
  pres: PresentationData,
  options: ReadonlyArray<{ layout: SlideLayoutData }>,
  atIndex: number,
): SlideData[] {
  if (!options.length) return [];
  const pkg = pres[INTERNAL_PACKAGE];
  // Validate every layout before writing any part of a batch.
  const trees = options.map(({ layout }) => {
    if (layout[INTERNAL_PACKAGE] !== pkg)
      throw new Error('slide layout belongs to another presentation');
    const csld = firstChildElement(layout[LAYOUT_PART].root, NAME_CSLD);
    const tree = csld && firstChildElement(csld, NAME_SP_TREE);
    if (!tree) throw new Error(`layout ${layout[LAYOUT_PART_NAME]} missing <p:spTree>`);
    return tree;
  });
  const existing = getSlides(pres);
  const index = Math.max(0, Math.min(Math.trunc(atIndex), existing.length));
  const presDoc = requirePresentationDoc(pkg);
  const presPart = pkg.getPart(PRES_PART_NAME)!;
  const sldIdLst = ensureSldIdLst(presDoc.root);
  const firstId = allocateSldId(sldIdLst);
  if (firstId + options.length - 1 > SLD_ID_MAX) throw new Error('sldId allocator exhausted');
  const firstPartNumber = allocateSlideN(pkg);
  const presRels = pkg.getRels(PRES_PART_NAME) ?? emptyRels();
  const relIds = nextRelId(
    presRels.items.map((rel) => rel.id),
    options.length,
  );
  const entries: XmlElement[] = [];
  const added = options.map(({ layout }, offset) => {
    const slideN = firstPartNumber + offset;
    const newSlidePartName = partName(`/ppt/slides/slide${slideN}.xml`);
    const slideBytes = encode(serializeXml(buildSlideFromLayout(trees[offset]!)));
    pkg.addPart(newSlidePartName, SLIDE_CONTENT_TYPE, slideBytes);
    const slideRels = emptyRels();
    slideRels.items.push({
      id: nextRelId([]),
      type: REL_TYPES.slideLayout,
      target: `../slideLayouts/${basename(layout[LAYOUT_PART_NAME])}`,
      targetMode: 'Internal',
    });
    pkg.setRels(newSlidePartName, slideRels);
    const id = relIds[offset]!;
    presRels.items.push({
      id,
      type: REL_TYPES.slide,
      target: `slides/slide${slideN}.xml`,
      targetMode: 'Internal',
    });
    entries.push(
      elem(NAME_SLD_ID, { attrs: [attr(ATTR_ID, String(firstId + offset)), attr(ATTR_R_ID, id)] }),
    );
    return buildSlideData(pkg, newSlidePartName, slideBytes);
  });
  // Allocate IDs and serialize shared parts once, even when an outline operation
  // creates a slide for each selected paragraph.
  const beforeEntry = allChildElements(sldIdLst, NAME_SLD_ID)[index];
  const position = beforeEntry ? sldIdLst.children.indexOf(beforeEntry) : sldIdLst.children.length;
  sldIdLst.children = [
    ...sldIdLst.children.slice(0, position),
    ...entries,
    ...sldIdLst.children.slice(position),
  ];
  pkg.setRels(PRES_PART_NAME, presRels);
  presPart.data = encode(serializeXml(presDoc));
  pres._slidesCache = [...existing.slice(0, index), ...added, ...existing.slice(index)];
  return added;
}

/**
 * Drops relationships in other parts that point at `removed`, and the
 * hyperlink elements and outline entries that carried them.
 *
 * A slide-jump click action stores a `slide` relationship on the *referring*
 * slide. Removing the target leaves that relationship pointing at a deleted
 * part, which the reference desktop app rejects and which makes a later `duplicateSlide` of
 * the referring slide fail on the missing dependency.
 */
const dropRelsPointingAtSlide = (pkg: OpcPackage, removed: PartName): void => {
  for (const part of pkg.parts) {
    if (part.name === removed || part.name.endsWith('.rels')) continue;
    const rels = pkg.getRels(part.name);
    if (!rels) continue;

    const dangling = new Set(
      rels.items
        .filter((rel) => {
          if (rel.type !== REL_TYPES.slide || rel.targetMode === 'External') return false;
          const target = rel.target.startsWith('/')
            ? partName(rel.target)
            : resolveTarget(part.name, rel.target);
          return target === removed;
        })
        .map((rel) => rel.id),
    );
    if (dangling.size === 0) continue;

    rels.items = rels.items.filter((rel) => !dangling.has(rel.id));
    pkg.setRels(part.name, rels);

    const doc = parseXml(decode(part.data));
    stripSlideReferences(doc.root, dangling);
    part.data = encode(serializeXml(doc));
  }
};

/** Removes hyperlinks and outline entries that refer to deleted slides. */
const stripSlideReferences = (element: XmlElement, relIds: ReadonlySet<string>): void => {
  element.children = element.children.filter((child) => {
    if (child.kind !== 'element') return true;
    const isHlink =
      child.name.namespaceURI === NS.dml &&
      (child.name.localName === 'hlinkClick' || child.name.localName === 'hlinkHover');
    const isOutlineEntry =
      element.name.namespaceURI === NS.pml &&
      element.name.localName === 'sldLst' &&
      child.name.namespaceURI === NS.pml &&
      child.name.localName === 'sld';
    if (!isHlink && !isOutlineEntry) return true;
    const rId = getAttrValue(child, ATTR_R_ID);
    return rId === null || !relIds.has(rId);
  });
  for (const child of childElements(element)) stripSlideReferences(child, relIds);
};

/**
 * Removes the given slide from the deck. Removes the `<p:sldId>`, the
 * `presentation.xml.rels` entry, and the slide part + its `.rels` part.
 * Links to this slide from other slides are cleared to prevent accidental
 * retargeting when a slide part name is reused.
 *
 * Parts the slide referenced (media, charts and their workbooks, the notes
 * slide, tags) are left in place because other slides may share them; call
 * `compactPackage` afterwards to drop the ones nothing references any more.
 * The freed `sldId` is NOT reused on subsequent `addSlide` calls (the
 * reference desktop app's quirk, see plan §Risks).
 */
export const removeSlide = (pres: PresentationData, slide: SlideData): void => {
  const pkg = pres[INTERNAL_PACKAGE];
  const slidePartName = slide[SLIDE_PART_NAME];
  if (slide[INTERNAL_PACKAGE] !== pkg) {
    throw new Error('removeSlide: slide must belong to this presentation');
  }
  if (pkg.getPart(slidePartName) === null) {
    throw new Error(`removeSlide: ${slidePartName} not present in package`);
  }

  const presRels = pkg.getRels(PRES_PART_NAME);
  if (!presRels) throw new Error('presentation.xml has no rels');
  const removedRel = presRels.items.find(
    (r) =>
      r.type === REL_TYPES.slide &&
      r.targetMode !== 'External' &&
      resolveTarget(PRES_PART_NAME, r.target) === slidePartName,
  );
  if (!removedRel) {
    throw new Error(`presentation.xml.rels missing entry for slide ${slidePartName}`);
  }
  presRels.items = presRels.items.filter((r) => r.id !== removedRel.id);
  pkg.setRels(PRES_PART_NAME, presRels);

  const presPart = pkg.getPart(PRES_PART_NAME);
  if (!presPart) throw new Error('presentation.xml missing');
  const presDoc = parseXml(decode(presPart.data));
  const sldIdLst = firstChildElement(presDoc.root, NAME_SLD_ID_LST);
  if (sldIdLst !== null) {
    sldIdLst.children = sldIdLst.children.filter((c) => {
      if (c.kind !== 'element') return true;
      if (c.name.namespaceURI !== NS.pml || c.name.localName !== 'sldId') return true;
      return getAttrValue(c, ATTR_R_ID) !== removedRel.id;
    });
  }
  // A custom show stores slide references in presentation.xml. Keep the
  // sequence valid when its slide is removed, while retaining the show name
  // and id for callers that use it as a saved presentation setting.
  removeCustomShowSlideReferences(presDoc.root, removedRel.id);
  presPart.data = encode(serializeXml(presDoc));

  // Remove inbound slide links before their part name or relationship id can be
  // reused. Edit the live document so retained shape/cell handles stay in sync.
  for (const source of getSlides(pres)) {
    if (source[SLIDE_PART_NAME] === slidePartName) continue;
    const rels = pkg.getRels(source[SLIDE_PART_NAME]);
    if (!rels) continue;
    const removedIds = new Set(
      rels.items
        .filter(
          (rel) =>
            rel.type === REL_TYPES.slide &&
            rel.targetMode !== 'External' &&
            resolveTarget(source[SLIDE_PART_NAME], rel.target) === slidePartName,
        )
        .map((rel) => rel.id),
    );
    if (!removedIds.size) continue;
    const removeLinks = (node: XmlElement): void => {
      node.children = node.children.filter((child) => {
        if (child.kind !== 'element') return true;
        if (
          child.name.namespaceURI === NS.dml &&
          ['hlinkClick', 'hlinkMouseOver', 'hlinkHover'].includes(child.name.localName) &&
          removedIds.has(getAttrValue(child, ATTR_R_ID) ?? '')
        )
          return false;
        removeLinks(child);
        return true;
      });
    };
    removeLinks(source[SLIDE_DOCUMENT].root);
    rels.items = rels.items.filter((rel) => !removedIds.has(rel.id));
    pkg.setRels(source[SLIDE_PART_NAME], rels);
    commitSlideData(source);
    refreshSlideData(source);
  }

  pkg.removePart(relsPartNameFor(slidePartName));
  pkg.removePart(slidePartName);
  dropRelsPointingAtSlide(pkg, slidePartName);
  // Rebuild from the deck's own order rather than dropping the cache: the
  // surviving slides keep the handles the caller (and the editor) still holds.
  refreshSlideOrder(pres);
};

/**
 * Reorders every slide in the deck via a custom comparator. The
 * comparator is invoked with two `SlideData` handles and returns the
 * usual `Array.prototype.sort` ordering (-1 / 0 / 1).
 *
 *   sortSlides(pres, (a, b) => getSlideTitle(a)?.localeCompare(getSlideTitle(b) ?? '') ?? 0);
 *
 * Internally walks `<p:sldIdLst>` and re-emits its `<p:sldId>` children
 * in the new order. Slide parts and rels are untouched — only the
 * order in which the reference desktop app plays them changes.
 */
export const sortSlides = (
  pres: PresentationData,
  compareFn: (a: SlideData, b: SlideData) => number,
): void => {
  const pkg = pres[INTERNAL_PACKAGE];
  const presPart = pkg.getPart(PRES_PART_NAME);
  if (!presPart) throw new Error('presentation.xml missing');
  const doc = parseXml(decode(presPart.data));
  const sldIdLst = firstChildElement(doc.root, NAME_SLD_ID_LST);
  if (!sldIdLst) return; // nothing to reorder

  const slides = getSlides(pres);
  const presRels = pkg.getRels(PRES_PART_NAME);
  if (!presRels) return;

  const rIdByPart = new Map<PartName, string>();
  for (const rel of presRels.items) {
    if (rel.type === REL_TYPES.slide && rel.targetMode === 'Internal') {
      rIdByPart.set(resolveTarget(PRES_PART_NAME, rel.target), rel.id);
    }
  }
  const sldIdElements = sldIdLst.children.filter(
    (c): c is XmlElement =>
      c.kind === 'element' && c.name.namespaceURI === NS.pml && c.name.localName === 'sldId',
  );
  const elementByRId = new Map(sldIdElements.map((el) => [getAttrValue(el, ATTR_R_ID), el]));
  const sortedSlides = [...slides].sort(compareFn);
  const newOrder: XmlElement[] = [];
  for (const slide of sortedSlides) {
    const matchedRId = rIdByPart.get(slide[SLIDE_PART_NAME]);
    if (matchedRId === undefined) continue;
    const el = elementByRId.get(matchedRId);
    if (el) newOrder.push(el);
  }

  // Replace the children, preserving any non-sldId children (whitespace
  // or comments — unlikely but defensive).
  const nonSldIdChildren = sldIdLst.children.filter(
    (c) =>
      !(c.kind === 'element' && c.name.namespaceURI === NS.pml && c.name.localName === 'sldId'),
  );
  sldIdLst.children = [...nonSldIdChildren, ...newOrder];
  presPart.data = encode(serializeXml(doc));
  refreshSlideOrder(pres);
};

/**
 * Reverses the slide order across the whole deck. Built on
 * `sortSlides` for predictable rels behavior.
 */
export const reverseSlides = (pres: PresentationData): void => {
  const indexBy = new Map<SlideData, number>();
  for (const [i, slide] of getSlides(pres).entries()) indexBy.set(slide, i);
  sortSlides(pres, (a, b) => (indexBy.get(b) ?? 0) - (indexBy.get(a) ?? 0));
};

/**
 * Swaps the positions of the slides at `indexA` and `indexB`.
 * No-op when the indices are equal. Throws on out-of-range indices.
 * Implemented on top of `moveSlide` for predictable rels behavior.
 */
export const swapSlides = (pres: PresentationData, indexA: number, indexB: number): void => {
  if (indexA === indexB) return;
  const slides = getSlides(pres);
  const a = slides[indexA];
  const b = slides[indexB];
  if (!a) throw new RangeError(`swapSlides: indexA ${indexA} out of range (have ${slides.length})`);
  if (!b) throw new RangeError(`swapSlides: indexB ${indexB} out of range (have ${slides.length})`);
  // Move the lower-index slide to the higher index first so the
  // remaining slide stays at its original index.
  const [lo, hi] = indexA < indexB ? [indexA, indexB] : [indexB, indexA];
  moveSlide(pres, slides[lo]!, hi);
  // After the first move, the slide originally at hi is now at hi-1.
  const refreshed = getSlides(pres);
  moveSlide(pres, refreshed[hi - 1]!, lo);
};

/**
 * Reorders a slide. The slide's identity (part, rels, sldId) is
 * unchanged — only `<p:sldIdLst>`'s child order changes.
 */
export const moveSlide = (pres: PresentationData, slide: SlideData, toIndex: number): void => {
  const pkg = pres[INTERNAL_PACKAGE];
  const presRels = pkg.getRels(PRES_PART_NAME);
  if (!presRels) throw new Error('presentation.xml has no rels');
  const slideRel = presRels.items.find(
    (r) =>
      r.type === REL_TYPES.slide &&
      r.targetMode === 'Internal' &&
      resolveTarget(PRES_PART_NAME, r.target) === slide[SLIDE_PART_NAME],
  );
  if (!slideRel) throw new Error(`moveSlide: slide ${slide[SLIDE_PART_NAME]} has no rel`);

  const presPart = pkg.getPart(PRES_PART_NAME);
  if (!presPart) throw new Error('presentation.xml missing');
  const presDoc = parseXml(decode(presPart.data));
  const sldIdLst = firstChildElement(presDoc.root, NAME_SLD_ID_LST);
  if (!sldIdLst) throw new Error('presentation.xml has no <p:sldIdLst>');

  const sldIdElements = sldIdLst.children.filter(
    (c): c is XmlElement =>
      c.kind === 'element' && c.name.namespaceURI === NS.pml && c.name.localName === 'sldId',
  );
  const target = sldIdElements.find((e) => getAttrValue(e, ATTR_R_ID) === slideRel.id);
  if (!target) throw new Error(`moveSlide: <p:sldId> for ${slideRel.id} not found`);

  const remaining = sldIdLst.children.filter((c) => c !== target);
  const remainingSldIds = remaining.filter(
    (c): c is XmlElement =>
      c.kind === 'element' && c.name.namespaceURI === NS.pml && c.name.localName === 'sldId',
  );
  const clamped = Math.max(0, Math.min(toIndex, remainingSldIds.length));
  if (clamped === remainingSldIds.length) {
    remaining.push(target);
  } else {
    const before = remainingSldIds[clamped];
    const insertAt = before === undefined ? remaining.length : remaining.indexOf(before);
    remaining.splice(insertAt, 0, target);
  }
  sldIdLst.children = remaining;
  presPart.data = encode(serializeXml(presDoc));
  refreshSlideOrder(pres);
};

/**
 * Duplicates a slide. Returns the new `SlideData` appended to deck order.
 *
 * Charts, embedded workbooks, notes and other owned dependencies are copied.
 * Layouts, masters, themes, media and links to other slides remain shared.
 * Unknown dependency bodies are retained without interpreting their content.
 */
export const duplicateSlide = (pres: PresentationData, slide: SlideData): SlideData => {
  const pkg = pres[INTERNAL_PACKAGE];
  if (slide[INTERNAL_PACKAGE] !== pkg)
    throw new Error('duplicateSlide: slide belongs to another presentation');
  const sourcePartName = slide[SLIDE_PART_NAME];
  const sourcePart = pkg.getPart(sourcePartName);
  if (!sourcePart) throw new Error(`duplicateSlide: source ${sourcePartName} not found`);

  const presPart = pkg.getPart(PRES_PART_NAME);
  if (!presPart) throw new Error('presentation.xml missing');
  const presDoc = parseXml(decode(presPart.data));
  const sldIdLst = ensureSldIdLst(presDoc.root);
  const newSldId = allocateSldId(sldIdLst);

  const slideN = allocateSlideN(pkg);
  const newSlidePartName = partName(`/ppt/slides/slide${slideN}.xml`);
  duplicatePartGraph(
    pkg,
    sourcePartName,
    newSlidePartName,
    new Set([
      REL_TYPES.slideLayout,
      REL_TYPES.slideMaster,
      REL_TYPES.notesMaster,
      REL_TYPES.handoutMaster,
      REL_TYPES.theme,
      REL_TYPES.slide,
      REL_TYPES.image,
      REL_TYPES.media,
      REL_TYPES.video,
      REL_TYPES.audio,
    ]),
  );

  const presRels = pkg.getRels(PRES_PART_NAME) ?? emptyRels();
  const newRId = nextRelId(presRels.items.map((r) => r.id));
  presRels.items.push({
    id: newRId,
    type: REL_TYPES.slide,
    target: `slides/slide${slideN}.xml`,
    targetMode: 'Internal',
  });
  pkg.setRels(PRES_PART_NAME, presRels);

  sldIdLst.children.push(
    elem(NAME_SLD_ID, {
      attrs: [attr(ATTR_ID, String(newSldId)), attr(ATTR_R_ID, newRId)],
    }),
  );
  presPart.data = encode(serializeXml(presDoc));

  if (pres._slidesCache !== null) {
    const added = buildSlideData(pkg, newSlidePartName, pkg.getPart(newSlidePartName)!.data);
    rebindCopiedComments(added, newSldId);
    pres._slidesCache = [...pres._slidesCache, added];
    return added;
  }
  const slides = getSlides(pres);
  const dup = slides[slides.length - 1];
  if (!dup) throw new Error('duplicateSlide: post-condition failed');
  rebindCopiedComments(dup, newSldId);
  return dup;
};

/**
 * Inserts slides at a 0-based index, clamped to the presentation bounds.
 * A list of layout options inserts a contiguous batch in the same order,
 * allocating IDs and updating shared package parts once. Existing slide handles
 * remain valid. All layouts must belong to the target presentation.
 */
export function addSlideAt(
  pres: PresentationData,
  atIndex: number,
  options: ReadonlyArray<{ layout: SlideLayoutData }>,
): SlideData[];
export function addSlideAt(
  pres: PresentationData,
  atIndex: number,
  options: { layout: SlideLayoutData },
): SlideData;
export function addSlideAt(
  pres: PresentationData,
  atIndex: number,
  options: { layout: SlideLayoutData } | ReadonlyArray<{ layout: SlideLayoutData }>,
): SlideData | SlideData[] {
  if (Number.isNaN(atIndex)) throw new RangeError('slide index must not be NaN');
  if ('layout' in options) return insertSlides(pres, [options], atIndex)[0]!;
  return insertSlides(pres, options, atIndex);
}

/**
 * Convenience over `duplicateSlide` + `moveSlide`. Duplicates `slide`
 * and inserts the duplicate at `atIndex` instead of at the end.
 */
export const duplicateSlideAt = (
  pres: PresentationData,
  atIndex: number,
  slide: SlideData,
): SlideData => {
  const dup = duplicateSlide(pres, slide);
  moveSlide(pres, dup, atIndex);
  const slides = getSlides(pres);
  const clamped = Math.max(0, Math.min(atIndex, slides.length - 1));
  return slides[clamped]!;
};

/**
 * Imports a slide into `targetPres`. When `targetLayout` is supplied, rebinds
 * the slide to it. Otherwise preserves the source layout, master and theme.
 * Copies the complete relationship graph, including charts, workbooks, notes,
 * media and unknown extension parts. Shared dependencies and cycles retain
 * their relationships; external hyperlinks are preserved. Missing dependencies
 * fail before writing any imported parts.
 * @param targetPres - Destination document.
 * @param sourceSlide - Source page.
 * @param targetLayout - Optional destination layout.
 * @returns The new slide appended to the target presentation.
 */
export const importSlide = (
  targetPres: PresentationData,
  sourceSlide: SlideData,
  targetLayout?: SlideLayoutData,
): SlideData => {
  return importSelection(targetPres,[sourceSlide],[targetLayout])[0]!;
};

/**
 * Allocate every destination before following links. A master or workbook
 * shared by several pages is copied once, even if the page order changes.
 * @param targetPres - Destination presentation.
 * @param pages - Ordered slides from one package.
 * @param layouts - Corresponding target layouts or undefined for source format.
 * @returns Newly published slides.
 */
function importSelection(
  targetPres: PresentationData,
  pages: readonly SlideData[],
  layouts: readonly (SlideLayoutData | undefined)[],
): readonly SlideData[] {
  if (!pages.length) return [];
  const sourcePkg = pages[0]![INTERNAL_PACKAGE];
  const targetPkg = targetPres[INTERNAL_PACKAGE];
  const presPart = targetPkg.getPart(PRES_PART_NAME);
  if (!presPart) throw new Error('presentation.xml missing in target');
  const presDoc = parseXml(decode(presPart.data));
  const sldIdLst = ensureSldIdLst(presDoc.root);
  const firstId = allocateSldId(sldIdLst);
  if (firstId + pages.length - 1 > SLD_ID_MAX) throw new Error('Slide IDs exhausted');
  const firstNumber = allocateSlideN(targetPkg);
  const roots = new Map<PartName,PartName>();
  const bindings = new Map<PartName,PartName>();
  for (const [i, page] of pages.entries()) {
    const path = page[SLIDE_PART_NAME];
    if (roots.has(path) || page[INTERNAL_PACKAGE] !== sourcePkg || !sourcePkg.getPart(path)) {
      throw new Error('Expected distinct slides from one source package');
    }
    roots.set(path,partName('/ppt/slides/slide' + (firstNumber+i) + '.xml'));
    const layout = layouts[i]?.[LAYOUT_PART_NAME];
    if (!layout) continue;
    if (!targetPkg.getPart(layout)) throw new Error('importSlide: layout ' + layout + ' not in target package');
    const rel = sourcePkg.getRels(path)?.items.find(r => r.type === REL_TYPES.slideLayout);
    if (rel) bindings.set(resolveTarget(path,rel.target),layout);
  }
  for (const path of roots.keys()) {
    for (const rel of sourcePkg.getRels(path)?.items ?? []) {
      if (rel.type !== REL_TYPES.slide || rel.targetMode === 'External') continue;
      const linked = resolveTarget(path,rel.target);
      if (roots.has(linked)) continue;
      const old = sourcePkg.getPart(linked)?.data;
      const current = targetPkg.getPart(linked)?.data;
      if (!old || !current || old.length !== current.length || !old.every((byte,i) => byte === current[i])) {
        throw new Error('Include the linked slide in the selection');
      }
      bindings.set(linked,linked);
    }
  }
  const comments = [false,true].map(modern => prepareComments(sourcePkg,targetPkg,roots.keys(),modern));
  const copies = copyPartGraphs(sourcePkg,targetPkg,roots,new Set(),bindings);
  for (const write of comments) write?.(copies);
  // One source layout can be mapped differently for individual slides by the caller.
  for (const [i, path] of [...roots.values()].entries()) {
    const layout = layouts[i]?.[LAYOUT_PART_NAME];
    if (!layout) continue;
    const rels = targetPkg.getRels(path) ?? emptyRels();
    const index = rels.items.findIndex(rel => rel.type === REL_TYPES.slideLayout);
    if (index < 0) {
      rels.items.push({id:nextRelId(rels.items.map(r=>r.id)), type:REL_TYPES.slideLayout, target:layout, targetMode:'Internal'});
    } else {
      rels.items[index] = {...rels.items[index]!,target:layout};
    }
    targetPkg.setRels(path,rels);
  }
  // presentation → slide rel + sldIdLst entry.
  const presRels = targetPkg.getRels(PRES_PART_NAME) ?? emptyRels();
  // Imported masters must be discoverable from presentation.xml as well as layouts.
  const masterName = qname('p', 'sldMasterId', NS.pml);
  const masters = [...copies.values()].filter((name) =>
    targetPkg.getPart(name)?.contentType.endsWith('slideMaster+xml'),
  );
  if (masters.length) {
    let masterList = firstChildElement(presDoc.root, NAME_SLD_MASTER_ID_LST);
    if (!masterList) {
      masterList = elem(NAME_SLD_MASTER_ID_LST);
      presDoc.root.children.unshift(masterList);
    }
    const used = new Set(
      allChildElements(masterList, masterName).map((item) => Number(getAttrValue(item, ATTR_ID))),
    );
    let id = 2147483648;
    for (const master of masters) {
      while (used.has(id)) id++;
      used.add(id);
      const relId = nextRelId(presRels.items.map((rel) => rel.id));
      presRels.items.push({
        id: relId,
        type: REL_TYPES.slideMaster,
        target: master,
        targetMode: 'Internal',
      });
      masterList.children.push(
        elem(masterName, { attrs: [attr(ATTR_ID, String(id)), attr(ATTR_R_ID, relId)] }),
      );
    }
  }
  for (const [i, path] of [...roots.values()].entries()) {
    const id = nextRelId(presRels.items.map(r=>r.id));
    presRels.items.push({id, type:REL_TYPES.slide, target:path, targetMode:'Internal'});
    sldIdLst.children.push(elem(NAME_SLD_ID, {
      attrs:[attr(ATTR_ID,String(firstId+i)),attr(ATTR_R_ID,id)],
    }));
  }
  targetPkg.setRels(PRES_PART_NAME,presRels);
  presPart.data = encode(serializeXml(presDoc));
  refreshSlideOrder(targetPres);
  const added = getSlides(targetPres).slice(-pages.length);
  for (const [i, slide] of added.entries()) rebindCopiedComments(slide,firstId+i);
  return added;
}

/**
 * Append a selection in one graph transaction, keeping links between imported slides.
 * @param targetPres - Destination presentation.
 * @param sourcePres - Source presentation.
 * @param targetLayout - Layout override per slide, omitted for the source appearance.
 * @param selection - Ordered source selection. Defaults to every slide.
 * @returns Newly published slides.
 */
export const mergePresentations = (
  targetPres: PresentationData,
  sourcePres: PresentationData,
  targetLayout?: SlideLayoutData | ((sourceSlide: SlideData,index:number)=>SlideLayoutData | undefined),
  selection: readonly SlideData[] = getSlides(sourcePres),
): ReadonlyArray<SlideData> => {
  if (selection.some(slide=>slide[INTERNAL_PACKAGE]!==sourcePres[INTERNAL_PACKAGE])) throw new Error('Slide belongs to another presentation');
  return importSelection(targetPres,selection,selection.map((slide,index)=>typeof targetLayout==='function'?targetLayout(slide,index):targetLayout));
};
