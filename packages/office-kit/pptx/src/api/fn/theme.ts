// Theme + fonts.

import {
  NS,
  type XmlElement,
  attr,
  elem,
  firstChildElement,
  getAttrValue,
  parseXml,
  qname,
  serializeXml,
} from '../../internal/xml/index.ts';
import { parseSrgbHex } from '../../internal/drawingml/index.ts';
import { type PartName, partName, resolveTarget } from '../../internal/opc/index.ts';
import type { OpcPackage, Part } from '../../internal/parts/index.ts';
import { REL_TYPES } from '../../internal/presentationml/index.ts';
import { INTERNAL_PACKAGE, type PresentationData } from '../_internal-symbols.ts';
import { allocatePartNames, relativeTarget, ATTR_R_ID, NAME_SLD_MASTER_ID_LST, PRES_PART_NAME, decode, encode } from './_helpers.ts';

// ---------------------------------------------------------------------------
// Theme.

/**
 * The named color scheme on a presentation's theme. Each slot is a
 * `#RRGGBB` string — `sysClr` slots are flattened to their cached
 * `lastClr` value.
 */
export interface PresentationTheme {
  readonly name: string;
  readonly dark1: string;
  readonly light1: string;
  readonly dark2: string;
  readonly light2: string;
  readonly accent1: string;
  readonly accent2: string;
  readonly accent3: string;
  readonly accent4: string;
  readonly accent5: string;
  readonly accent6: string;
  readonly hyperlink: string;
  readonly followedHyperlink: string;
}

const THEME_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.theme+xml';

const NAME_THEME_ELEMENTS = qname('a', 'themeElements', NS.dml);
const NAME_CLR_SCHEME = qname('a', 'clrScheme', NS.dml);
const NAME_SRGB_CLR = qname('a', 'srgbClr', NS.dml);
const NAME_SYS_CLR = qname('a', 'sysClr', NS.dml);
const ATTR_VAL = qname('', 'val', '');
const ATTR_NAME = qname('', 'name', '');
const ATTR_TYPEFACE = qname('', 'typeface', '');

// `<a:clrScheme>` child order is a fixed XSD sequence
// (`CT_ColorScheme`) — every slot below is required, in this order, on
// any valid theme part. Maps `PresentationTheme` field names to the
// local name of the scheme slot they read/write.
const CLR_SCHEME_SLOTS: ReadonlyArray<readonly [keyof Omit<PresentationTheme, 'name'>, string]> = [
  ['dark1', 'dk1'],
  ['light1', 'lt1'],
  ['dark2', 'dk2'],
  ['light2', 'lt2'],
  ['accent1', 'accent1'],
  ['accent2', 'accent2'],
  ['accent3', 'accent3'],
  ['accent4', 'accent4'],
  ['accent5', 'accent5'],
  ['accent6', 'accent6'],
  ['hyperlink', 'hlink'],
  ['followedHyperlink', 'folHlink'],
];

const readSchemeSlot = (parent: XmlElement, local: string): string => {
  const slot = firstChildElement(parent, qname('a', local, NS.dml));
  if (!slot) return '';
  const srgb = firstChildElement(slot, NAME_SRGB_CLR);
  if (srgb) {
    const v = getAttrValue(srgb, qname('', 'val', ''));
    if (v) return `#${v.toUpperCase()}`;
  }
  const sys = firstChildElement(slot, NAME_SYS_CLR);
  if (sys) {
    const last = getAttrValue(sys, qname('', 'lastClr', ''));
    if (last) return `#${last.toUpperCase()}`;
  }
  return '';
};

/**
 * Returns the deck's color scheme as `#RRGGBB` strings, or `null` if
 * the package carries no theme. Each accent slot maps directly to the
 * `accent1`–`accent6` chart palette defaults.
 *
 * The deck's theme is the one its first slide master references. A
 * package usually holds more themes than that — notes and handout
 * masters carry their own, and Google Slides exports name the notes
 * theme `theme1.xml` ahead of the slide theme `theme2.xml` — so the
 * slide master relationship decides, not the part name. An explicit master
 * selects its own theme for slide rendering or master view.
 */
export const getPresentationTheme = (pres: PresentationData, master?: string): PresentationTheme | null =>
  themeFromPackage(pres[INTERNAL_PACKAGE], master ? partName(master) : undefined);

// Readers share parsed immutable part bytes; writers parse their own document.
// Replacing a part's bytes naturally invalidates the weakly held snapshot.
const readRoots = new WeakMap<Uint8Array, XmlElement>();
const readRoot = (bytes: Uint8Array): XmlElement => {
  let root = readRoots.get(bytes);
  if (!root) {
    root = parseXml(decode(bytes)).root;
    readRoots.set(bytes, root);
  }
  return root;
};

const resolveRelTarget = (from: PartName, target: string): PartName =>
  target.startsWith('/') ? partName(target) : resolveTarget(from, target);

/** The theme part `from` relates to, or `null` when it has no theme rel. */
const themePartRelatedTo = (pkg: OpcPackage, from: PartName): Part | null => {
  const rel = pkg
    .getRels(from)
    ?.items.find((r) => r.type === REL_TYPES.theme && r.targetMode === 'Internal');
  if (!rel) return null;
  const part = pkg.getPart(resolveRelTarget(from, rel.target));
  return part !== null && part.contentType === THEME_CONTENT_TYPE ? part : null;
};

/** @param pkg - Source parts. @param master - Optional explicit scope. @returns The writable theme, never another master's fallback. */
function selectedTheme(pkg: OpcPackage, master?: string): Part | undefined {
  if (master === undefined) return deckThemePart(pkg);
  const owner = partName(master);
  const declared = pkg.getRels(PRES_PART_NAME)?.items.some(rel =>
    rel.type === REL_TYPES.slideMaster && rel.targetMode === 'Internal' && resolveRelTarget(PRES_PART_NAME, rel.target) === owner);
  if (!declared) throw new Error('Unknown slide master.');
  return themePartRelatedTo(pkg, owner) ?? undefined;
}

/**
 * Split themes shared by masters only after a successful edit. Preserve the relationship
 * id on the owning master and resolve any linked theme resources from their original directory.
 * @param pkg - Package to change.
 * @param master - Explicit owner or the default first master.
 * @param bytes - Validated replacement markup.
 * @internal
 */
export function commitTheme(pkg: OpcPackage, master: string | undefined, bytes: Uint8Array): void {
  const part = selectedTheme(pkg, master);
  if (!part) throw new Error('Missing slide master theme.');
  const owner = master === undefined ? firstSlideMasterPartName(pkg) : partName(master);
  const shared = owner && pkg.getRels(PRES_PART_NAME)?.items.some(rel => {
    if (rel.type !== REL_TYPES.slideMaster || rel.targetMode !== 'Internal') return false;
    const other = resolveRelTarget(PRES_PART_NAME, rel.target);
    return other !== owner && themePartRelatedTo(pkg, other) === part;
  });
  if (!owner || !shared) {
    part.data = bytes;
    return;
  }
  const rels = pkg.getRels(owner);
  if (!rels || themePartRelatedTo(pkg, owner) !== part) throw new Error('Cannot isolate the master theme.');
  const name = allocatePartNames(pkg, '/ppt/theme/theme', 1)[0]!;
  const links = pkg.getRels(part.name);
  if (links) links.items = links.items.map(link => link.targetMode !== 'Internal' ? link : {
    ...link, target: relativeTarget(name, resolveRelTarget(part.name, link.target)),
  });
  rels.items = rels.items.map(rel => rel.type !== REL_TYPES.theme || rel.targetMode !== 'Internal'
    ? rel : { ...rel, target: relativeTarget(owner, name) });
  pkg.addPart(name, part.contentType, bytes);
  if (links) pkg.setRels(name, links);
  pkg.setRels(owner, rels);
}

/** The first slide master's part name, in `<p:sldMasterIdLst>` order. */
const firstSlideMasterPartName = (pkg: OpcPackage): PartName | null => {
  const presPart = pkg.getPart(PRES_PART_NAME);
  const presRels = pkg.getRels(PRES_PART_NAME);
  if (presPart === null || presRels === null) return null;
  const masterLst = firstChildElement(readRoot(presPart.data), NAME_SLD_MASTER_ID_LST);
  const firstId = masterLst?.children.find((c) => c.kind === 'element');
  const rId = firstId?.kind === 'element' ? getAttrValue(firstId, ATTR_R_ID) : null;
  const rel =
    presRels.items.find(
      (r) => r.type === REL_TYPES.slideMaster && (rId === null || r.id === rId),
    ) ?? presRels.items.find((r) => r.type === REL_TYPES.slideMaster);
  return rel ? resolveRelTarget(PRES_PART_NAME, rel.target) : null;
};

/**
 * The theme part the slides render with — see {@link getPresentationTheme}
 * for why the slide master's relationship decides. Falls back to the
 * presentation part's own theme rel, then to the first theme part by
 * name for hand-built packages that wire neither. Shared by every theme
 * reader/writer so they agree on which theme a deck exposes.
 */
const deckThemePart = (pkg: OpcPackage): Part | undefined => {
  const masterName = firstSlideMasterPartName(pkg);
  const viaMaster = masterName === null ? null : themePartRelatedTo(pkg, masterName);
  if (viaMaster) return viaMaster;
  const viaPresentation = themePartRelatedTo(pkg, PRES_PART_NAME);
  if (viaPresentation) return viaPresentation;
  return pkg.parts
    .filter((p) => p.contentType === THEME_CONTENT_TYPE)
    .sort((a, b) => a.name.localeCompare(b.name))[0];
};

/** Owning-part theme, falling back to the presentation theme. Treat the cached XML as read-only. @internal */
export const themeRootFromPackage = (pkg: OpcPackage, from?: PartName): XmlElement | null => {
  const themePart = (from ? themePartRelatedTo(pkg, from) : null) ?? deckThemePart(pkg);
  return themePart ? readRoot(themePart.data) : null;
};

/** @internal */
export const themeFromPackage = (pkg: OpcPackage, from?: PartName): PresentationTheme | null => {
  const root = themeRootFromPackage(pkg, from);
  if (!root) return null;
  const themeElements = firstChildElement(root, NAME_THEME_ELEMENTS);
  if (!themeElements) return null;
  const clrScheme = firstChildElement(themeElements, NAME_CLR_SCHEME);
  if (!clrScheme) return null;
  return {
    name: getAttrValue(clrScheme, qname('', 'name', '')) ?? '',
    dark1: readSchemeSlot(clrScheme, 'dk1'),
    light1: readSchemeSlot(clrScheme, 'lt1'),
    dark2: readSchemeSlot(clrScheme, 'dk2'),
    light2: readSchemeSlot(clrScheme, 'lt2'),
    accent1: readSchemeSlot(clrScheme, 'accent1'),
    accent2: readSchemeSlot(clrScheme, 'accent2'),
    accent3: readSchemeSlot(clrScheme, 'accent3'),
    accent4: readSchemeSlot(clrScheme, 'accent4'),
    accent5: readSchemeSlot(clrScheme, 'accent5'),
    accent6: readSchemeSlot(clrScheme, 'accent6'),
    hyperlink: readSchemeSlot(clrScheme, 'hlink'),
    followedHyperlink: readSchemeSlot(clrScheme, 'folHlink'),
  };
};

/**
 * The theme's font scheme, flattened to the typefaces the runs in a
 * deck inherit by default. `major*` is the heading font (slide
 * titles, chart titles); `minor*` is the body font.
 *
 * Each field carries the Latin / East-Asian / Complex-Script
 * typeface name as written on the theme. Empty values are
 * normalized to `null`.
 */
export interface PresentationFonts {
  readonly majorLatin: string | null;
  readonly majorEastAsian: string | null;
  readonly majorComplexScript: string | null;
  readonly minorLatin: string | null;
  readonly minorEastAsian: string | null;
  readonly minorComplexScript: string | null;
}

/** @internal Reads a theme root's font scheme without selecting a package theme. */
export const fontsFromThemeRoot = (root: XmlElement | null): PresentationFonts | null => {
  if (!root) return null;
  const themeElements = firstChildElement(root, NAME_THEME_ELEMENTS);
  if (!themeElements) return null;
  const fontScheme = firstChildElement(themeElements, qname('a', 'fontScheme', NS.dml));
  if (!fontScheme) return null;
  const majorFont = firstChildElement(fontScheme, qname('a', 'majorFont', NS.dml));
  const minorFont = firstChildElement(fontScheme, qname('a', 'minorFont', NS.dml));
  return {
    majorLatin: readTypeface(majorFont, 'latin'),
    majorEastAsian: readTypeface(majorFont, 'ea'),
    majorComplexScript: readTypeface(majorFont, 'cs'),
    minorLatin: readTypeface(minorFont, 'latin'),
    minorEastAsian: readTypeface(minorFont, 'ea'),
    minorComplexScript: readTypeface(minorFont, 'cs'),
  };
};

const readTypeface = (parent: XmlElement | null, local: string): string | null => {
  if (!parent) return null;
  const el = firstChildElement(parent, qname('a', local, NS.dml));
  if (!el) return null;
  const v = getAttrValue(el, qname('', 'typeface', ''));
  if (!v) return null;
  return v;
};

/**
 * Returns the deck theme's font scheme, or `null` when the package
 * carries no theme. This is the presentation-level fallback; shape text
 * resolution uses `fontsFromThemeRoot` with the shape's owning master theme.
 */
export const getPresentationFonts = (pres: PresentationData, master?: string): PresentationFonts | null =>
  fontsFromThemeRoot(themeRootFromPackage(pres[INTERNAL_PACKAGE], master ? partName(master) : undefined));

/**
 * Overwrites the named slots of the deck theme's color
 * scheme (`<a:clrScheme>`), leaving every other slot untouched. Slot
 * values are `#RRGGBB` (or 3-digit `#RGB`) strings; every branded
 * `srgbClr`/`sysClr` slot is normalized to a plain `<a:srgbClr>` on
 * write, since a theme slot is never a scheme-color reference.
 *
 * Pass a master part name to scope the edit. Defaults to the first master.
 *
 * Throws if the presentation has no theme part, or if a provided color
 * isn't a valid `#RRGGBB` string.
 */
export const setPresentationTheme = (
  pres: PresentationData,
  theme: Partial<Omit<PresentationTheme, 'name'>> & { name?: string },
  master?: string,
): void => {
  const pkg = pres[INTERNAL_PACKAGE];
  const themePart = selectedTheme(pkg, master);
  if (!themePart) throw new Error('setPresentationTheme: presentation has no theme part');
  const doc = parseXml(decode(themePart.data));
  const themeElements = firstChildElement(doc.root, NAME_THEME_ELEMENTS);
  if (!themeElements) throw new Error('setPresentationTheme: theme part has no <a:themeElements>');
  const clrScheme = firstChildElement(themeElements, NAME_CLR_SCHEME);
  if (!clrScheme) throw new Error('setPresentationTheme: theme part has no <a:clrScheme>');

  if (theme.name !== undefined) {
    clrScheme.attrs = clrScheme.attrs.filter((a) => a.name.localName !== 'name');
    clrScheme.attrs.push(attr(ATTR_NAME, theme.name));
  }

  for (const [field, local] of CLR_SCHEME_SLOTS) {
    const value = theme[field];
    if (value === undefined) continue;
    const hex = parseSrgbHex(value);
    if (hex === null) {
      throw new Error(
        `setPresentationTheme: "${field}" must be a #RRGGBB or #RGB color, got ${JSON.stringify(value)}`,
      );
    }
    const slotName = qname('a', local, NS.dml);
    const idx = clrScheme.children.findIndex(
      (c) => c.kind === 'element' && c.name.namespaceURI === NS.dml && c.name.localName === local,
    );
    if (idx < 0) {
      throw new Error(`setPresentationTheme: clrScheme is missing <a:${local}>`);
    }
    clrScheme.children[idx] = elem(slotName, {
      children: [elem(NAME_SRGB_CLR, { attrs: [attr(ATTR_VAL, hex)] })],
    });
  }

  commitTheme(pkg, master, encode(serializeXml(doc)));
};

/**
 * Typeface overrides for {@link setPresentationFonts}. Unlike
 * `PresentationFonts` (the read side, where an empty typeface value
 * flattens to `null`), every field here is a plain string — the
 * underlying `<a:latin>` / `<a:ea>` / `<a:cs>` elements are mandatory on
 * a valid theme, so there's no "clear this typeface" operation.
 */
export interface PresentationFontsInput {
  readonly majorLatin?: string;
  readonly majorEastAsian?: string;
  readonly majorComplexScript?: string;
  readonly minorLatin?: string;
  readonly minorEastAsian?: string;
  readonly minorComplexScript?: string;
}

const setTypeface = (fontCollection: XmlElement, local: string, typeface: string): void => {
  const el = firstChildElement(fontCollection, qname('a', local, NS.dml));
  if (!el) throw new Error(`setPresentationFonts: fontScheme is missing <a:${local}>`);
  el.attrs = el.attrs.filter((a) => a.name.localName !== 'typeface');
  el.attrs.push(attr(ATTR_TYPEFACE, typeface));
};

/**
 * Overwrites the named typefaces of the deck theme's font scheme
 * (major = headings, minor = body), leaving unset fields untouched. As
 * with `setPresentationTheme`, pass a master part name to scope the edit.
 *
 * Throws if the presentation has no theme part.
 */
export const setPresentationFonts = (
  pres: PresentationData,
  fonts: PresentationFontsInput,
  master?: string,
): void => {
  const pkg = pres[INTERNAL_PACKAGE];
  const themePart = selectedTheme(pkg, master);
  if (!themePart) throw new Error('setPresentationFonts: presentation has no theme part');
  const doc = parseXml(decode(themePart.data));
  const themeElements = firstChildElement(doc.root, NAME_THEME_ELEMENTS);
  if (!themeElements) throw new Error('setPresentationFonts: theme part has no <a:themeElements>');
  const fontScheme = firstChildElement(themeElements, qname('a', 'fontScheme', NS.dml));
  if (!fontScheme) throw new Error('setPresentationFonts: theme part has no <a:fontScheme>');
  const majorFont = firstChildElement(fontScheme, qname('a', 'majorFont', NS.dml));
  if (!majorFont) throw new Error('setPresentationFonts: fontScheme has no <a:majorFont>');
  const minorFont = firstChildElement(fontScheme, qname('a', 'minorFont', NS.dml));
  if (!minorFont) throw new Error('setPresentationFonts: fontScheme has no <a:minorFont>');

  if (fonts.majorLatin !== undefined) setTypeface(majorFont, 'latin', fonts.majorLatin);
  if (fonts.majorEastAsian !== undefined) setTypeface(majorFont, 'ea', fonts.majorEastAsian);
  if (fonts.majorComplexScript !== undefined)
    setTypeface(majorFont, 'cs', fonts.majorComplexScript);
  if (fonts.minorLatin !== undefined) setTypeface(minorFont, 'latin', fonts.minorLatin);
  if (fonts.minorEastAsian !== undefined) setTypeface(minorFont, 'ea', fonts.minorEastAsian);
  if (fonts.minorComplexScript !== undefined)
    setTypeface(minorFont, 'cs', fonts.minorComplexScript);

  commitTheme(pkg, master, encode(serializeXml(doc)));
};
