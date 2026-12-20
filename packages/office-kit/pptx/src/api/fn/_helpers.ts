// Cross-cutting helpers shared by the split fn modules.
//
// Helpers used by only one module live with that module. Anything
// referenced from two or more split files is centralized here.

import { serializeSlideDocument } from '../../internal/presentationml/timing/branches.ts';
import { syncDiagramTransforms } from '../../internal/diagram/compatibility/branches.ts';
import type { OpcPackage } from '../../internal/parts/index.ts';
import {
  REL_TYPES,
  alternateContentShapes,
  classifyShapeElement,
  readSlideLayoutPart,
  readSlidePart,
  readShapeTreeFromCsldRoot,
} from '../../internal/presentationml/index.ts';
import {
  NS,
  type XmlDocument,
  type XmlElement,
  type XmlNode,
  elem,
  firstChildElement,
  getAttrValue,
  isAlternateContent,
  parseXml,
  qname,
  serializeXml,
  walkElements,
} from '../../internal/xml/index.ts';
import { type PartName, dirname, partName } from '../../internal/opc/index.ts';
import {
  INTERNAL_PACKAGE,
  LAYOUT_DOCUMENT,
  LAYOUT_PART,
  LAYOUT_PART_NAME,
  SHAPE_ELEMENT,
  SHAPE_SLIDE,
  SHAPE_SNAPSHOT,
  SLIDE_DOCUMENT,
  SLIDE_PART,
  SLIDE_PART_NAME,
  SLIDE_SHAPES,
  type SlideData,
  type SlideLayoutData,
  type SlideShapeData,
} from '../_internal-symbols.ts';

const TEXT_DECODER = new TextDecoder();
const TEXT_ENCODER = new TextEncoder();
export const decode = (b: Uint8Array): string => TEXT_DECODER.decode(b);
export const encode = (s: string): Uint8Array => TEXT_ENCODER.encode(s);

/**
 * Parsed trees of part bytes for code that only reads them, kept while those
 * bytes stay the part's: writing a part replaces its bytes, so a changed part
 * is parsed again. Code that edits a tree parses its own copy.
 */
const readOnlyTrees = new WeakMap<Uint8Array, XmlDocument>();
export const parseReadOnlyXml = (data: Uint8Array): XmlDocument => {
  let doc = readOnlyTrees.get(data);
  if (doc === undefined) {
    doc = parseXml(decode(data));
    readOnlyTrees.set(data, doc);
  }
  return doc;
};

export const SLIDE_LAYOUT_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml';
export const SLIDE_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.presentationml.slide+xml';
export const PRES_PART_NAME = partName('/ppt/presentation.xml');

export const NAME_PRESENTATION = qname('p', 'presentation', NS.pml);
export const NAME_SLD_MASTER_ID_LST = qname('p', 'sldMasterIdLst', NS.pml);
export const NAME_SLD_ID_LST = qname('p', 'sldIdLst', NS.pml);
export const NAME_SLD_ID = qname('p', 'sldId', NS.pml);
export const NAME_CSLD = qname('p', 'cSld', NS.pml);
export const NAME_SP_TREE = qname('p', 'spTree', NS.pml);
export const ATTR_ID = qname('', 'id', '');
export const ATTR_R_ID = qname('r', 'id', NS.officeDocRels);

// The reference desktop app accepts sldIds in [256, 2³¹−1024]. See plan §Risks.
export const SLD_ID_MIN = 256;
export const SLD_ID_MAX = 2147482623;

// @internal — used by mutation functions to write SlideData state back
// into the package and rebuild the typed view. Free functions, no class
// dependency.

export const commitSlideData = (slide: SlideData): void => {
  const common = firstChildElement(slide[SLIDE_DOCUMENT].root, NAME_CSLD);
  const tree = common && firstChildElement(common, NAME_SP_TREE);
  if (tree) syncDiagramTransforms(tree);
  const xml = serializeSlideDocument(slide[SLIDE_DOCUMENT]);
  const part = slide[INTERNAL_PACKAGE].getPart(slide[SLIDE_PART_NAME]);
  if (!part) throw new Error(`slide part missing: ${slide[SLIDE_PART_NAME]}`);
  part.data = encode(xml);
};

/**
 * @param slide - Slide or an isolated master drawing being authored.
 * @returns Fresh shape snapshots from the owner's common slide data.
 */
function readDrawingOwner(slide: SlideData) {
  const root = slide[SLIDE_DOCUMENT].root;
  if (root.name.localName === 'sldMaster') return { root, shapes: readShapeTreeFromCsldRoot(root, 'sldMaster').shapes };
  return readSlidePart(root);
}

export const refreshSlideData = (slide: SlideData): void => {
  const fresh = readDrawingOwner(slide);
  slide[SLIDE_PART] = fresh;
  const shapes = slide[SLIDE_SHAPES];
  for (let i = 0; i < shapes.length; i++) {
    const next = fresh.shapes[i];
    const existing = shapes[i];
    if (!next || !existing) continue;
    existing[SHAPE_ELEMENT] = next.element;
    existing[SHAPE_SNAPSHOT] = next;
  }
};

export const commitLayoutData = (layout: SlideLayoutData): void => {
  const part = layout[INTERNAL_PACKAGE].getPart(layout[LAYOUT_PART_NAME]);
  if (!part) throw new Error(`slide layout part missing: ${layout[LAYOUT_PART_NAME]}`);
  part.data = encode(serializeXml(layout[LAYOUT_DOCUMENT]));
  layout[LAYOUT_PART] = readSlideLayoutPart(layout[LAYOUT_DOCUMENT].root);
};

// Rebuild shape handles entirely — used when the shape count changes
// (e.g. removeShape). Existing SlideShapeData identities are dropped;
// SHAPE_SLIDE back-pointers stay consistent because the SlideData
// reference is preserved.
export const rebuildShapesFromDocument = (slide: SlideData): void => {
  const fresh = readDrawingOwner(slide);
  slide[SLIDE_PART] = fresh;
  const shapes: SlideShapeData[] = [];
  for (const snap of fresh.shapes) {
    shapes.push({
      [SHAPE_SLIDE]: slide,
      [SHAPE_ELEMENT]: snap.element,
      [SHAPE_SNAPSHOT]: snap,
    });
  }
  slide[SLIDE_SHAPES] = shapes;
};

const NAME_TX_BODY = qname('p', 'txBody', NS.pml);

export const requireSpPr = (shape: SlideShapeData): XmlElement => {
  const kind = shape[SHAPE_SNAPSHOT].kind;
  if (kind !== 'shape' && kind !== 'picture' && kind !== 'connector') {
    throw new Error(`fill/stroke is not supported on ${kind} shapes`);
  }
  const spPrName = qname('p', 'spPr', NS.pml);
  const el = shape[SHAPE_ELEMENT];
  let spPr = firstChildElement(el, spPrName);
  if (spPr === null) {
    spPr = { kind: 'element', name: spPrName, attrs: [], prefixDecls: new Map(), children: [] };
    el.children.push(spPr);
  }
  return spPr;
};

export const requireTxBody = (shape: SlideShapeData): XmlElement => {
  if (shape[SHAPE_SNAPSHOT].kind !== 'shape') {
    throw new Error(
      `text operations require a shape kind; ${shape[SHAPE_SNAPSHOT].kind} is not text-bearing`,
    );
  }
  const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  if (txBody === null) {
    throw new Error(`shape "${shape[SHAPE_SNAPSHOT].name}" has no <p:txBody>`);
  }
  return txBody;
};

const NAME_BODY_PR = qname('a', 'bodyPr', NS.dml);
const NAME_LST_STYLE = qname('a', 'lstStyle', NS.dml);
const NAME_A_P = qname('a', 'p', NS.dml);

export const createTxBody = (): XmlElement =>
  elem(NAME_TX_BODY, {
    children: [elem(NAME_BODY_PR), elem(NAME_LST_STYLE), elem(NAME_A_P)],
  });

/**
 * Returns the shape's `<p:txBody>`, creating an empty one if absent.
 *
 * The reference desktop app always gives an autoshape a text body so it can hold text the
 * moment you click in and type. A shape authored without text (e.g.
 * `addSlideShape` with no `text`) has none, so setting text later would
 * otherwise fail — this makes every text-bearing shape editable. Unlike
 * `requireTxBody`, it never throws for a missing body; it still throws for a
 * non-text-bearing shape kind (picture / table / etc.).
 */
export const ensureTxBody = (shape: SlideShapeData): XmlElement => {
  if (shape[SHAPE_SNAPSHOT].kind !== 'shape') {
    throw new Error(
      `text operations require a shape kind; ${shape[SHAPE_SNAPSHOT].kind} is not text-bearing`,
    );
  }
  const existing = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  if (existing !== null) return existing;
  const txBody = createTxBody();
  // txBody is the last child of <p:sp>, after spPr / style.
  shape[SHAPE_ELEMENT].children.push(txBody);
  return txBody;
};

export const commitAndRefresh = (shape: SlideShapeData): void => {
  commitSlideData(shape[SHAPE_SLIDE]);
  refreshSlideData(shape[SHAPE_SLIDE]);
};

// A link's rel is owned by the `<a:hlinkClick>` that points at it, and nothing else
// in a slide can reach a `hyperlink` or `slide` rel. Left behind after the link is
// removed, a `slide` rel keeps a removed slide alive as a dependency (duplicateSlide
// then fails on it) and a `hyperlink` rel keeps the URL in the file.
const LINK_REL_TYPES: ReadonlySet<string> = new Set([REL_TYPES.hyperlink, REL_TYPES.slide]);

/** Drops the slide's link rels that no element references any more. */
export const releaseUnusedLinkRels = (slide: SlideData): void => {
  const pkg = slide[INTERNAL_PACKAGE];
  const rels = pkg.getRels(slide[SLIDE_PART_NAME]);
  if (rels === null) return;

  const referenced = new Set<string>();
  walkElements(slide[SLIDE_DOCUMENT].root, (element) => {
    for (const a of element.attrs) {
      if (a.name.namespaceURI === NS.officeDocRels) referenced.add(a.value);
    }
  });

  const kept = rels.items.filter((rel) => !LINK_REL_TYPES.has(rel.type) || referenced.has(rel.id));
  if (kept.length === rels.items.length) return;
  pkg.setRels(slide[SLIDE_PART_NAME], { items: kept });
};

export const requireSpTree = (slide: SlideData): XmlElement => {
  const cSld = firstChildElement(slide[SLIDE_DOCUMENT].root, NAME_CSLD);
  if (!cSld) throw new Error('slide has no <p:cSld>');
  const spTree = firstChildElement(cSld, NAME_SP_TREE);
  if (!spTree) throw new Error('slide has no <p:spTree>');
  return spTree;
};

/** One more than the largest `cNvPr` id in a shape tree: the next free shape id there. */
export const nextShapeIdInTree = (spTree: XmlElement): number => {
  let maxId = 0;
  const walk = (el: XmlElement): void => {
    if (el.name.namespaceURI === NS.pml && el.name.localName === 'cNvPr') {
      const id = Number(getAttrValue(el, qname('', 'id', '')));
      if (id > maxId) maxId = id;
    }
    for (const child of el.children) if (child.kind === 'element') walk(child);
  };
  walk(spTree);
  return Math.max(maxId, 1) + 1;
};

export const nextShapeId = (slide: SlideData): number => nextShapeIdInTree(requireSpTree(slide));

/**
 * `count` unused part names `${stem}N.xml`, numbered after the highest `N`
 * already in the package (the reference desktop app numbers new masters, layouts and themes
 * the same way).
 */
export const allocatePartNames = (pkg: OpcPackage, stem: string, count: number): PartName[] => {
  let max = 0;
  const prefix = stem.toLowerCase();
  for (const part of pkg.parts) {
    const name = part.name.toLowerCase();
    if (!name.startsWith(prefix) || !name.endsWith('.xml')) continue;
    const n = Number(name.slice(prefix.length, -'.xml'.length));
    if (Number.isInteger(n) && n > max) max = n;
  }
  return Array.from({ length: count }, (_, i) => partName(`${stem}${max + 1 + i}.xml`));
};

/** The relationship `Target` that reaches part `to` from part `from`. */
export const relativeTarget = (from: PartName, to: PartName): string => {
  const fromDir = dirname(from).split('/').filter(Boolean);
  const toParts = to.split('/').filter(Boolean);
  let common = 0;
  while (common < fromDir.length && fromDir[common] === toParts[common]) common++;
  return [...fromDir.slice(common).map(() => '..'), ...toParts.slice(common)].join('/');
};

export const appendAndReturnNewShape = (slide: SlideData, child: XmlElement): SlideShapeData => {
  const spTree = requireSpTree(slide);
  spTree.children.push(child);
  commitSlideData(slide);
  const previousLength = slide[SLIDE_SHAPES].length;
  rebuildShapesFromDocument(slide);
  const created = slide[SLIDE_SHAPES][previousLength];
  if (!created) throw new Error('appendShape: post-condition failed');
  return created;
};

export const setOpcDefault = (pkg: OpcPackage, extension: string, contentType: string): void => {
  const has = pkg.contentTypes.defaults.some((d) => d.extension.toLowerCase() === extension);
  if (!has) pkg.contentTypes.defaults.push({ extension, contentType });
};

/** Locate the owning slide/group container without descending into shape content. */
/**
 * Whether `node` is a shape in a shape tree's child list: a shape element, or
 * an `mc:AlternateContent` holding one in its branches (the shape the reader
 * enumerates is in one of them).
 */
export const isShapeSlot = (node: XmlNode): node is XmlElement =>
  node.kind === 'element' &&
  (classifyShapeElement(node) !== null ||
    (isAlternateContent(node) && alternateContentShapes(node).length > 0));

/** The shape elements a slot holds: the slot itself, or every branch's shape. */
export const shapesInSlot = (slot: XmlElement): XmlElement[] =>
  isAlternateContent(slot) ? alternateContentShapes(slot) : [slot];

/** Maps each shape element held by `container`'s slots to that slot. */
export const shapeSlotsIn = (container: XmlElement): Map<XmlElement, XmlElement> => {
  const slots = new Map<XmlElement, XmlElement>();
  for (const child of container.children) {
    if (!isShapeSlot(child)) continue;
    for (const shape of shapesInSlot(child)) slots.set(shape, child);
  }
  return slots;
};

const isGroupElement = (node: XmlNode): node is XmlElement =>
  node.kind === 'element' && node.name.namespaceURI === NS.pml && node.name.localName === 'grpSp';

/**
 * The container (`p:spTree` or `p:grpSp`) holding the shape and the slot it
 * occupies there: the shape element, or the `mc:AlternateContent` wrapping it.
 * Structural edits (remove, reorder, group, copy) move the slot, so the
 * wrapper and its other branches go along with the shape.
 */
export const findShapeSlot = (
  shape: SlideShapeData,
): { parent: XmlElement; slot: XmlElement } | null => {
  const stack = [requireSpTree(shape[SHAPE_SLIDE])];
  const target = shape[SHAPE_ELEMENT];
  while (stack.length) {
    const parent = stack.pop()!;
    for (const child of parent.children) {
      if (!isShapeSlot(child)) continue;
      const held = shapesInSlot(child);
      if (held.includes(target)) return { parent, slot: child };
      stack.push(...held.filter(isGroupElement));
    }
  }
  return null;
};
