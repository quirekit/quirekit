import { readAutoNumber } from '../../internal/drawingml/numbering.ts';
import { paragraphText, textBodyText } from '../../internal/drawingml/text-body.ts';
import { validateTextRange } from '../../internal/drawingml/text-body-edit.ts';
import { applyHyperlinkToProperties } from '../../internal/drawingml/hyperlink.ts';
import { boundedInt } from '../../internal/bounds.ts';
import { readDrawingmlPercentage } from './_drawingml-percentage.ts';
import { readBulletStyleLayer } from './bullet-style.ts';
// Per-run text accessors.

import { parseRPrLikeElement, resolveDrawingColor } from './shape-color.ts';
import {
  equationZoneOf,
  mathPlainText,
  mathZoneEquations,
  readMathNodes,
  type MathNodes,
} from './_omml-read.ts';
import {
  alignToken,
  type BulletStyle,
  type ParagraphAlignment,
  type ParagraphAlignmentToken,
  type ReadTextFormat,
  applyBulletToParagraph,
  parseAlignmentToken,
  updateBulletIndentForLevel,
} from '../../internal/drawingml/index.ts';
import { emptyRels, nextRelId, partName, resolveTarget } from '../../internal/opc/index.ts';
import { REL_TYPES } from '../../internal/presentationml/index.ts';
import {
  NS,
  type XmlElement,
  attr,
  elem,
  firstChildElement,
  getAttrValue,
  insertChildByRank,
  qname,
} from '../../internal/xml/index.ts';
import {
  CELL_ELEMENT,
  CELL_TABLE,
  type TableCellData,
  INTERNAL_PACKAGE,
  type PresentationData,
  SHAPE_ELEMENT,
  SHAPE_SLIDE,
  SHAPE_SNAPSHOT,
  SLIDE_PART_NAME,
  type SlideShapeData,
} from '../_internal-symbols.ts';
import { commitAndRefresh, releaseUnusedLinkRels, requireTxBody } from './_helpers.ts';
import { getPresentationTheme } from './theme.ts';
import type { ParagraphTabStop } from './shape-paragraph.ts';
import { findCNvPr, NAME_HLINK_CLICK_FN, type ShapeClickAction } from './embedded.ts';
import { readClickAction } from './shape-click-action.ts';

const NAME_TX_BODY = qname('p', 'txBody', NS.pml);

// ---------------------------------------------------------------------------
// Per-run text accessors.
//
// Lets callers reach into a shape's text body to read or format a
// specific paragraph or run. `applyFormatToAllRuns` covers the bulk-edit
// case; these helpers cover "make this one word red."

const NAME_A_P = qname('a', 'p', NS.dml);
const NAME_A_R = qname('a', 'r', NS.dml);
export const NAME_A_RPR = qname('a', 'rPr', NS.dml);
const NAME_A_T = qname('a', 't', NS.dml);
const NAME_A_END_PARA_RPR = qname('a', 'endParaRPr', NS.dml);

const paragraphsOf = (txBody: XmlElement): XmlElement[] =>
  txBody.children.filter(
    (c): c is XmlElement =>
      c.kind === 'element' &&
      c.name.namespaceURI === NAME_A_P.namespaceURI &&
      c.name.localName === 'p',
  );

export const runsOf = (paragraph: XmlElement): XmlElement[] =>
  paragraph.children.filter(
    (c): c is XmlElement =>
      c.kind === 'element' &&
      c.name.namespaceURI === NAME_A_R.namespaceURI &&
      c.name.localName === 'r',
  );

/** Shared DrawingML text body for shape and table-cell paragraph operations. */
export const requireParagraphTextBody = (target: SlideShapeData | TableCellData): XmlElement => {
  if (!(CELL_ELEMENT in target)) return requireTxBody(target);
  const body = firstChildElement(target[CELL_ELEMENT], qname('a', 'txBody', NS.dml));
  if (!body) throw new Error('table cell has no <a:txBody>');
  return body;
};

export const requireParagraph = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
): XmlElement => {
  const txBody = requireParagraphTextBody(shape);
  const paragraphs = paragraphsOf(txBody);
  const paragraph = paragraphs[paragraphIndex];
  if (!paragraph) {
    throw new RangeError(
      `paragraph index ${paragraphIndex} out of range (have ${paragraphs.length})`,
    );
  }
  return paragraph;
};

export const requireRun = (
  shape: SlideShapeData,
  paragraphIndex: number,
  runIndex: number,
): XmlElement => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const runs = runsOf(paragraph);
  const run = runs[runIndex];
  if (!run) {
    throw new RangeError(
      `run index ${runIndex} out of range in paragraph ${paragraphIndex} (have ${runs.length})`,
    );
  }
  return run;
};

export const ensureRPr = (run: XmlElement): XmlElement => {
  const existing = firstChildElement(run, NAME_A_RPR);
  if (existing !== null) return existing;
  // `<a:rPr>` is the first child of `<a:r>` per the schema.
  const fresh = elem(NAME_A_RPR);
  run.children.unshift(fresh);
  return fresh;
};

const readRunText = (run: XmlElement): string => {
  const tEl = firstChildElement(run, NAME_A_T);
  if (tEl === null) return '';
  let out = '';
  for (const child of tEl.children) {
    if (child.kind === 'text' || child.kind === 'cdata') out += child.data;
  }
  return out;
};

const writeRunText = (run: XmlElement, value: string): void => {
  let tEl = firstChildElement(run, NAME_A_T);
  if (tEl === null) {
    tEl = elem(NAME_A_T);
    run.children.push(tEl);
  }
  tEl.children = [{ kind: 'text', data: value }];
};

/** Number of paragraphs; zero for an autoshape without a text body. Throws for non-text shapes. */
export const getShapeParagraphCount = (shape: SlideShapeData): number => {
  if (shape[SHAPE_SNAPSHOT].kind !== 'shape') requireTxBody(shape);
  const body = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'txBody', NS.pml));
  return body ? paragraphsOf(body).length : 0;
};

/**
 * One inline element in a paragraph as ordered: a literal text run
 * (`<a:r>`), a field substitution (`<a:fld>` — slide number, date, etc.),
 * a line break (`<a:br>`), or an equation (`<a14:m>`, also inside an
 * `mc:AlternateContent` choice; one element per `<m:oMath>`). Renderers walk this list instead of the
 * strict `<a:r>`-only `getShapeRunCount` / `getShapeRunText` pair when
 * they need to reproduce the paragraph's full visible content.
 *
 * `text` is the cached value (`<a:t>` content for `r` and `fld`; `''`
 * for `br`; the run text of the equation for `math`). `format` is the literal `<a:rPr>` on the element when
 * present; use `getShapeRunFormatEffective` to walk inheritance.
 *
 * Field kinds (`fld.type`): typical ECMA-376 `ST_TextFieldType` tokens
 * are `slidenum`, `datetime` (variants `1`..`13`), `presentationDate`,
 * `headerfooter`, `footer`, etc. Unrecognised tokens come through
 * unchanged so renderers can decide whether to substitute live values.
 */
export type ShapeParagraphElement =
  | { readonly kind: 'r'; readonly text: string; readonly format: ReadTextFormat | null }
  | {
      readonly kind: 'fld';
      readonly text: string;
      readonly format: ReadTextFormat | null;
      readonly type: string | null;
    }
  | { readonly kind: 'br'; readonly format: ReadTextFormat | null }
  | {
      readonly kind: 'math';
      /** The equation's run text in document order, for search and plain-text use. */
      readonly text: string;
      /** `true` for a display equation (`<m:oMathPara>`), `false` for inline. */
      readonly display: boolean;
      readonly math: MathNodes;
      /** Always `null`: `<a14:m>` has no `<a:rPr>`; each text node carries its own. */
      readonly format: null;
    };

/**
 * Returns the inline children of a paragraph in document order — runs,
 * field placeholders, and line breaks. Used by renderers that need to
 * reproduce the paragraph faithfully (the `<a:r>`-only run accessors
 * silently drop fields and breaks). Omit the index to read all paragraphs in
 * one pass.
 */
export function getShapeParagraphElements(
  shape: SlideShapeData,
): ReadonlyArray<ReadonlyArray<ShapeParagraphElement>>;
export function getShapeParagraphElements(
  shape: SlideShapeData,
  paragraphIndex: number,
): ReadonlyArray<ShapeParagraphElement>;
export function getShapeParagraphElements(
  shape: SlideShapeData,
  paragraphIndex?: number,
): ReadonlyArray<ShapeParagraphElement> | ReadonlyArray<ReadonlyArray<ShapeParagraphElement>> {
  return paragraphIndex === undefined
    ? paragraphsOf(requireTxBody(shape)).map(readParagraphElements)
    : readParagraphElements(requireParagraph(shape, paragraphIndex));
}

/**
 * Reads the literal format of a paragraph's end mark (`<a:endParaRPr>`), or
 * `null` when the paragraph carries none. It is the only format a paragraph
 * with no runs carries. The write side is `setShapeParagraphs`' `endFormat`.
 */
export const getParagraphEndFormat = (
  shape: SlideShapeData,
  paragraphIndex: number,
): ReadTextFormat | null => readParagraphEndFormat(requireParagraph(shape, paragraphIndex));

/**
 * Shared by the shape reader above and the table-cell paragraph reader.
 *
 * @internal
 */
export const readParagraphEndFormat = (paragraph: XmlElement): ReadTextFormat | null => {
  const endParaRPr = firstChildElement(paragraph, NAME_A_END_PARA_RPR);
  return endParaRPr === null ? null : parseRPrLikeElement(endParaRPr);
};

/**
 * Walks a single `<a:p>` element and returns its inline children in
 * document order. Shared by the shape-text reader above and the table-cell
 * text reader: both use the identical DrawingML run/field/break grammar, so
 * only the way the paragraph element is located differs.
 *
 * @internal
 */
export const readParagraphElements = (
  paragraph: XmlElement,
): ReadonlyArray<ShapeParagraphElement> => {
  const out: ShapeParagraphElement[] = [];
  const readT = (parent: XmlElement): string => {
    const tEl = firstChildElement(parent, NAME_A_T);
    if (!tEl) return '';
    let acc = '';
    for (const c of tEl.children) {
      if (c.kind === 'text' || c.kind === 'cdata') acc += c.data;
    }
    return acc;
  };
  const readFmt = (parent: XmlElement): ReadTextFormat | null => {
    const rPr = firstChildElement(parent, NAME_A_RPR);
    if (!rPr) return null;
    return parseRPrLikeElement(rPr);
  };
  for (const child of paragraph.children) {
    if (child.kind !== 'element') continue;
    const zone = equationZoneOf(child);
    if (zone !== null) {
      for (const { display, oMath } of mathZoneEquations(zone)) {
        out.push({
          kind: 'math',
          text: mathPlainText(oMath),
          display,
          math: readMathNodes(oMath),
          format: null,
        });
      }
      continue;
    }
    if (child.name.namespaceURI !== NS.dml) continue;
    if (child.name.localName === 'r') {
      out.push({ kind: 'r', text: readT(child), format: readFmt(child) });
    } else if (child.name.localName === 'fld') {
      const type = getAttrValue(child, qname('', 'type', ''));
      out.push({ kind: 'fld', text: readT(child), format: readFmt(child), type });
    } else if (child.name.localName === 'br') {
      out.push({ kind: 'br', format: readFmt(child) });
    }
  }
  return out;
};

/**
 * Number of text runs in the given paragraph. Throws on out-of-range
 * paragraph index or non-text shapes.
 */
export const getShapeRunCount = (shape: SlideShapeData, paragraphIndex: number): number =>
  runsOf(requireParagraph(shape, paragraphIndex)).length;

/** Visible text of a single run. */
export const getShapeRunText = (
  shape: SlideShapeData,
  paragraphIndex: number,
  runIndex: number,
): string => readRunText(requireRun(shape, paragraphIndex, runIndex));

/**
 * Sets `<a:hlinkClick>` on a single run. Per-run counterpart to
 * `setShapeHyperlink` (which targets every run in the shape). Pass
 * `null` to clear the link on that run alone — other runs are
 * untouched. Allocates or reuses a hyperlink rel on the slide
 * exactly like the shape-level setter.
 */
export const setShapeRunHyperlink = (
  shape: SlideShapeData,
  paragraphIndex: number,
  runIndex: number,
  url: string | null,
  tooltip?: string,
): void => {
  const run = requireRun(shape, paragraphIndex, runIndex);
  let rPr = firstChildElement(run, qname('a', 'rPr', NS.dml));
  if (rPr === null) {
    rPr = elem(qname('a', 'rPr', NS.dml));
    run.children.unshift(rPr);
  }
  if (url !== null) {
    const slide = shape[SHAPE_SLIDE];
    const pkg = slide[INTERNAL_PACKAGE];
    const rels = pkg.getRels(slide[SLIDE_PART_NAME]) ?? emptyRels();
    const existing = rels.items.find(
      (r) => r.type === REL_TYPES.hyperlink && r.target === url && r.targetMode === 'External',
    );
    let rId: string;
    if (existing) {
      rId = existing.id;
    } else {
      rId = nextRelId(rels.items.map((r) => r.id));
      rels.items.push({
        id: rId,
        type: REL_TYPES.hyperlink,
        target: url,
        targetMode: 'External',
      });
      pkg.setRels(slide[SLIDE_PART_NAME], rels);
    }
    applyHyperlinkToProperties(rPr, rId, tooltip);
  } else applyHyperlinkToProperties(rPr, null);
  commitAndRefresh(shape);
  releaseUnusedLinkRels(shape[SHAPE_SLIDE]);
};

/**
 * Reads the external URL on a single run's `<a:hlinkClick>`. Per-run
 * counterpart to `getShapeHyperlink` (which only surfaces the first
 * link it finds). Returns `null` when this run has no link, or the
 * link's `r:id` resolves to a non-hyperlink rel.
 */
export const getShapeRunHyperlink = (
  shape: SlideShapeData,
  paragraphIndex: number,
  runIndex: number,
): string | null => {
  const run = requireRun(shape, paragraphIndex, runIndex);
  const rPr = firstChildElement(run, qname('a', 'rPr', NS.dml));
  if (!rPr) return null;
  const hlink = firstChildElement(rPr, qname('a', 'hlinkClick', NS.dml));
  if (!hlink) return null;
  const rId = getAttrValue(hlink, qname('r', 'id', NS.officeDocRels));
  if (!rId) return null;
  const slide = shape[SHAPE_SLIDE];
  const rels = slide[INTERNAL_PACKAGE].getRels(slide[SLIDE_PART_NAME]);
  if (!rels) return null;
  const rel = rels.items.find((x) => x.id === rId);
  if (rel?.type === REL_TYPES.hyperlink && rel.targetMode === 'External') return rel.target;
  return null;
};

/**
 * Reads the tooltip text on the shape's `<a:hlinkClick tooltip="…"/>`.
 * Returns `null` when no hyperlink is set or the link doesn't author
 * a tooltip. Tooltips show up in the reference desktop app when the user hovers over
 * a linked shape in slide-show mode.
 *
 * Scans run-level `<a:rPr><a:hlinkClick>` first (where
 * `setShapeHyperlink` writes) and falls back to the
 * `<p:nvSpPr><p:cNvPr><a:hlinkClick>` shape-click hyperlink. Mirrors
 * `getShapeHyperlink`'s read path so the writer / reader pair is
 * consistent.
 */
export const getShapeHyperlinkTooltip = (shape: SlideShapeData): string | null => {
  if (shape[SHAPE_SNAPSHOT].kind === 'shape') {
    const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
    if (txBody) {
      for (const p of txBody.children) {
        if (p.kind !== 'element' || p.name.namespaceURI !== NS.dml || p.name.localName !== 'p')
          continue;
        for (const r of p.children) {
          if (r.kind !== 'element' || r.name.namespaceURI !== NS.dml || r.name.localName !== 'r')
            continue;
          const rPr = firstChildElement(r, qname('a', 'rPr', NS.dml));
          if (!rPr) continue;
          const hlink = firstChildElement(rPr, qname('a', 'hlinkClick', NS.dml));
          if (!hlink) continue;
          const tt = getAttrValue(hlink, qname('', 'tooltip', ''));
          if (tt !== null) return tt;
        }
      }
    }
  }
  const cNvPr = findCNvPr(shape);
  if (!cNvPr) return null;
  const hlink = firstChildElement(cNvPr, NAME_HLINK_CLICK_FN);
  if (!hlink) return null;
  const tt = getAttrValue(hlink, qname('', 'tooltip', ''));
  return tt ?? null;
};

/**
 * Reads the tooltip on a per-run `<a:rPr><a:hlinkClick tooltip="…"/>`.
 * Same semantics as `getShapeHyperlinkTooltip` but scoped to a single
 * run.
 */
export const getShapeRunHyperlinkTooltip = (
  shape: SlideShapeData,
  paragraphIndex: number,
  runIndex: number,
): string | null => {
  const run = requireRun(shape, paragraphIndex, runIndex);
  const rPr = firstChildElement(run, qname('a', 'rPr', NS.dml));
  if (!rPr) return null;
  const hlink = firstChildElement(rPr, qname('a', 'hlinkClick', NS.dml));
  if (!hlink) return null;
  const tt = getAttrValue(hlink, qname('', 'tooltip', ''));
  return tt ?? null;
};

/**
 * Same as `getShapeClickAction` but reads the per-run
 * `<a:rPr><a:hlinkClick action=… r:id=…/>`. Recognises:
 *
 *   - `{ kind: 'url', url }` — external hyperlink rel
 *   - `{ kind: 'slide', slide }` — slide-jump action + slide rel
 *   - `{ kind: 'nextSlide' | 'prevSlide' | 'firstSlide' | 'lastSlide' }`
 *
 * Returns `null` for runs without an action or unknown action tokens.
 */
export const getShapeRunClickAction = (
  shape: SlideShapeData,
  paragraphIndex: number,
  runIndex: number,
): ShapeClickAction | null => {
  const run = requireRun(shape, paragraphIndex, runIndex);
  const rPr = firstChildElement(run, qname('a', 'rPr', NS.dml));
  if (!rPr) return null;
  const hlink = firstChildElement(rPr, qname('a', 'hlinkClick', NS.dml));
  if (!hlink) return null;
  return readClickAction(shape[SHAPE_SLIDE], hlink);
};

export const NAME_A_PPR = qname('a', 'pPr', NS.dml);
export const ATTR_LVL = qname('', 'lvl', '');
const ATTR_ALGN_FN = qname('', 'algn', '');

const ensurePPr = (paragraph: XmlElement): XmlElement => {
  const existing = firstChildElement(paragraph, NAME_A_PPR);
  if (existing !== null) return existing;
  const fresh = elem(NAME_A_PPR);
  // <a:pPr> must be the first child of <a:p>.
  paragraph.children.unshift(fresh);
  return fresh;
};

/**
 * Sets the horizontal alignment of a single paragraph. Same token set
 * as `setShapeAlignment`. Other paragraphs are untouched.
 */
export const setParagraphAlignment = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
  align: ParagraphAlignment,
): void => {
  const token = alignToken(align, 'setParagraphAlignment');
  const paragraph = requireParagraph(shape, paragraphIndex);
  const pPr = ensurePPr(paragraph);
  pPr.attrs = pPr.attrs.filter((a) => a.name.localName !== 'algn');
  pPr.attrs.push(attr(ATTR_ALGN_FN, token));
  commitAndRefresh(CELL_TABLE in shape ? shape[CELL_TABLE] : shape);
};

/**
 * Sets the paragraph's nesting level (`<a:pPr lvl="N"/>`). Levels are
 * 0-indexed; the reference desktop app accepts 0 through 8. Pass `0` to clear an
 * existing level — `<a:pPr lvl="0"/>` is the same as omitting the attr.
 * Indents matching the previous level's default bullet pair follow the level;
 * other indent values are preserved.
 *
 * A UTF-16 range selects all touched paragraphs (exclusive end; a caret selects
 * its paragraph). Pass `{ offset }` to shift their existing levels, clamped to
 * 0 through 8. Range updates preserve run XML and commit the text body once.
 *
 * Used in tandem with bullets to author nested lists:
 *
 *   setShapeText(shape, 'Item 1\nNested\nItem 2');
 *   setShapeBulletStyle(shape, 'bullet');
 *   setParagraphLevel(shape, 1, 1);  // indent the second line
 */
export const setParagraphLevel = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number | { start: number; end: number },
  level: number | { offset: number },
): void => {
  if (typeof level === 'number') {
    if (!Number.isInteger(level) || level < 0 || level > 8) {
      throw new RangeError(`paragraph level must be an integer in [0, 8], got ${level}`);
    }
  } else if (!Number.isSafeInteger(level.offset)) {
    throw new RangeError('paragraph level offset must be a safe integer');
  }
  const paragraphs = selectedLevelParagraphs(shape, paragraphIndex);
  let changed = false;
  for (const paragraph of paragraphs) {
    const previousLevel = readParagraphLevel(paragraph);
    const next =
      typeof level === 'number' ? level : Math.max(0, Math.min(8, previousLevel + level.offset));
    if (previousLevel === next) continue;
    const pPr = ensurePPr(paragraph);
    pPr.attrs = pPr.attrs.filter((a) => a.name.localName !== 'lvl');
    if (next > 0) pPr.attrs.push(attr(ATTR_LVL, String(next)));
    updateBulletIndentForLevel(paragraph, pPr, previousLevel, next);
    changed = true;
  }
  if (changed) commitAndRefresh(CELL_TABLE in shape ? shape[CELL_TABLE] : shape);
};

function selectedLevelParagraphs(
  shape: SlideShapeData | TableCellData,
  selection: number | { start: number; end: number },
): XmlElement[] {
  if (typeof selection === 'number') return [requireParagraph(shape, selection)];
  const body = requireParagraphTextBody(shape);
  validateTextRange(textBodyText(body), selection, 'paragraph level');
  let offset = 0;
  return paragraphsOf(body).filter((paragraph) => {
    const end = offset + paragraphText(paragraph).length;
    const selected =
      selection.start === selection.end
        ? selection.start >= offset && selection.start <= end
        : selection.start < end + 1 && selection.end > offset;
    offset = end + 1;
    return selected;
  });
}

/**
 * Reads the paragraph's own `algn` as its spec token (`l`, `ctr`, `r`,
 * `just`, `dist`, `justLow`, `thaiDist`) — so `setParagraphAlignment(…,
 * 'center')` reads back as `'ctr'`. Returns `null` when the attribute is
 * absent (the paragraph inherits from its layout / master) or is not a
 * valid token. For the inherited value under a plain-English name, use
 * `getParagraphPropertiesEffective`.
 */
export const getParagraphAlignment = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
): ParagraphAlignmentToken | null => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const pPr = firstChildElement(paragraph, NAME_A_PPR);
  if (pPr === null) return null;
  return parseAlignmentToken(getAttrValue(pPr, ATTR_ALGN_FN));
};

/**
 * Reads the paragraph's nesting level (`lvl` attribute), or `0` when
 * absent — the reference desktop app's default. A UTF-16 range returns the levels of all
 * touched paragraphs in order. Invalid indices or ranges throw RangeError.
 */
export function getParagraphLevel(
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
): number;
export function getParagraphLevel(
  shape: SlideShapeData | TableCellData,
  range: { start: number; end: number },
): number[];
export function getParagraphLevel(
  shape: SlideShapeData | TableCellData,
  selection: number | { start: number; end: number },
): number | number[] {
  const paragraphs = selectedLevelParagraphs(shape, selection);
  return typeof selection === 'number'
    ? readParagraphLevel(paragraphs[0]!)
    : paragraphs.map(readParagraphLevel);
}

function readParagraphLevel(paragraph: XmlElement): number {
  const pPr = firstChildElement(paragraph, NAME_A_PPR);
  if (pPr === null) return 0;
  const v = getAttrValue(pPr, ATTR_LVL);
  if (v === null) return 0;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : 0;
}

// CT_TextParagraphProperties (a:pPr) is an xsd:sequence: line spacing, then
// before/after spacing, then the bullet-related groups, then tabLst/defRPr.
// Setters strip their element then re-insert at the mandated slot.
const PPR_CHILD_RANK: Record<string, number> = {
  lnSpc: 0,
  spcBef: 1,
  spcAft: 2,
  buClrTx: 3,
  buClr: 3,
  buSzTx: 4,
  buSzPct: 4,
  buSzPts: 4,
  buFontTx: 5,
  buFont: 5,
  buNone: 6,
  buAutoNum: 6,
  buChar: 6,
  tabLst: 7,
  defRPr: 8,
  extLst: 9,
};
const pPrChildRank = (el: XmlElement): number =>
  el.name.namespaceURI === NS.dml ? (PPR_CHILD_RANK[el.name.localName] ?? 99) : 99;

/**
 * Sets the spacing before and/or after a paragraph, in points (where
 * a "point" is 1/72 inch). The reference desktop app stores these as hundredths of a
 * point inside `<a:pPr><a:spcBef>/<a:spcAft><a:spcPts val="…"/>` —
 * the helper converts.
 *
 *   setParagraphSpacing(shape, 0, { beforePts: 6, afterPts: 3 });
 *
 * Omitting a side keeps the existing value (or layout default).
 * Passing a side as `null` removes that spacing element.
 */
export const setParagraphSpacing = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
  opts: { beforePts?: number | null; afterPts?: number | null },
): void => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const pPr = ensurePPr(paragraph);

  const writeSide = (localName: 'spcBef' | 'spcAft', value: number | null | undefined): void => {
    if (value === undefined) return;
    pPr.children = pPr.children.filter(
      (c) =>
        !(c.kind === 'element' && c.name.namespaceURI === NS.dml && c.name.localName === localName),
    );
    if (value === null) return;
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(`paragraph ${localName} must be a non-negative number, got ${value}`);
    }
    const spcEl = elem(qname('a', localName, NS.dml), {
      children: [
        elem(qname('a', 'spcPts', NS.dml), {
          attrs: [attr(qname('', 'val', ''), String(Math.round(value * 100)))],
        }),
      ],
    });
    // spcBef/spcAft must precede any bullet (buChar/buAutoNum/buFont/...) and
    // tabLst/defRPr in CT_TextParagraphProperties; insert at the schema slot
    // rather than pushing to the end of a paragraph that already has bullets.
    insertChildByRank(pPr, spcEl, pPrChildRank);
  };

  writeSide('spcBef', opts.beforePts);
  writeSide('spcAft', opts.afterPts);
  commitAndRefresh(CELL_TABLE in shape ? shape[CELL_TABLE] : shape);
};

/**
 * Reads back paragraph spacing in points. Returns `{ beforePts,
 * afterPts }`; each side is `null` when no `<a:spcBef>` / `<a:spcAft>`
 * is present or when the inner element isn't `<a:spcPts>` (percentage
 * spacing is reported as `null` for now).
 */
export const getParagraphSpacing = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
): { readonly beforePts: number | null; readonly afterPts: number | null } => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const pPr = firstChildElement(paragraph, NAME_A_PPR);
  if (!pPr) return { beforePts: null, afterPts: null };
  const readSide = (localName: 'spcBef' | 'spcAft'): number | null => {
    const side = firstChildElement(pPr, qname('a', localName, NS.dml));
    if (!side) return null;
    const spcPts = firstChildElement(side, qname('a', 'spcPts', NS.dml));
    if (!spcPts) return null;
    const v = getAttrValue(spcPts, qname('', 'val', ''));
    if (v === null) return null;
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) ? n / 100 : null;
  };
  return { beforePts: readSide('spcBef'), afterPts: readSide('spcAft') };
};

/**
 * Reads the paragraph's left / right / first-line indents from
 * `<a:pPr marL="…" marR="…" indent="…"/>`. Each is in EMU (matching
 * the reference desktop app's internal storage); positive means a positive indent,
 * negative `indent` is a hanging indent (typical for bullets).
 *
 * Returns `null` for sides the paragraph doesn't set (those inherit
 * from the layout / master).
 */
export const getParagraphIndent = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
): { leftEmu: number | null; rightEmu: number | null; firstLineEmu: number | null } => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const pPr = firstChildElement(paragraph, NAME_A_PPR);
  if (!pPr) return { leftEmu: null, rightEmu: null, firstLineEmu: null };
  const read = (name: string): number | null => {
    const raw = getAttrValue(pPr, qname('', name, ''));
    if (raw === null) return null;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) ? n : null;
  };
  return {
    leftEmu: read('marL'),
    rightEmu: read('marR'),
    firstLineEmu: read('indent'),
  };
};

/**
 * Sets paragraph indents in EMU. The first-line offset is relative to the
 * left indent; negative values create a hanging indent. Omitted sides are
 * preserved, and `null` removes an override to restore inheritance.
 * Values are rounded to whole EMU and must satisfy the OOXML text bounds.
 */
export const setParagraphIndent = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
  opts: { leftEmu?: number | null; rightEmu?: number | null; firstLineEmu?: number | null },
): void => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const sides = [
    ['marL', opts.leftEmu, 'textMargin'],
    ['marR', opts.rightEmu, 'textMargin'],
    ['indent', opts.firstLineEmu, 'textIndent'],
  ] as const;
  // Validate every side before changing the XML so failed updates are atomic.
  const values = sides.map(([name, value, range]) => ({
    name,
    value: value == null ? value : boundedInt(value, range, `paragraph ${name}`),
  }));
  if (values.every(({ value }) => value === undefined)) return;
  const pPr = ensurePPr(paragraph);
  for (const { name, value } of values) {
    if (value === undefined) continue;
    pPr.attrs = pPr.attrs.filter((a) => !(a.name.namespaceURI === '' && a.name.localName === name));
    if (value !== null) pPr.attrs.push(attr(qname('', name, ''), String(value)));
  }
  commitAndRefresh(CELL_TABLE in shape ? shape[CELL_TABLE] : shape);
};

/**
 * Reads the paragraph's `<a:lnSpc>` line spacing. The reference desktop app stores
 * line spacing two ways:
 *
 *   - Multiple of the natural line height — `<a:spcPct val="150000"/>`
 *     (= 1.5×). Returns `{ kind: 'pct', value }` with value as the unit
 *     fraction (1.5).
 *   - Fixed points — `<a:spcPts val="2400"/>` (= 24pt). Returns
 *     `{ kind: 'pts', value }` with value in points.
 *
 * Returns `null` when no `<a:lnSpc>` is present (the paragraph
 * inherits line spacing from the layout / master).
 */
export const getParagraphLineSpacing = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
):
  | { readonly kind: 'pct'; readonly value: number }
  | { readonly kind: 'pts'; readonly value: number }
  | null => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const pPr = firstChildElement(paragraph, NAME_A_PPR);
  if (!pPr) return null;
  const lnSpc = firstChildElement(pPr, qname('a', 'lnSpc', NS.dml));
  if (!lnSpc) return null;
  const pct = firstChildElement(lnSpc, qname('a', 'spcPct', NS.dml));
  if (pct) {
    const v = getAttrValue(pct, qname('', 'val', ''));
    if (v !== null) {
      const n = readDrawingmlPercentage(v, Number.NaN);
      if (Number.isFinite(n)) {
        return { kind: 'pct', value: n };
      }
    }
  }
  const pts = firstChildElement(lnSpc, qname('a', 'spcPts', NS.dml));
  if (pts) {
    const v = getAttrValue(pts, qname('', 'val', ''));
    if (v !== null) {
      const n = Number.parseInt(v, 10);
      if (Number.isFinite(n)) return { kind: 'pts', value: n / 100 };
    }
  }
  return null;
};

/**
 * Sets a paragraph's line spacing — the writer counterpart to
 * `getParagraphLineSpacing`. Two modes (mirroring `<a:lnSpc>`):
 *
 *   - `{ kind: 'pct', value }` — a multiple of single spacing
 *     (`1` = single, `1.5` = 150%, `2` = double) → `<a:spcPct>`.
 *   - `{ kind: 'pts', value }` — a fixed leading in points → `<a:spcPts>`.
 *
 * Pass `null` to clear the override (the paragraph then inherits line
 * spacing from the layout / master).
 */
export const setParagraphLineSpacing = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
  spacing:
    | { readonly kind: 'pct'; readonly value: number }
    | { readonly kind: 'pts'; readonly value: number }
    | null,
): void => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const pPr = ensurePPr(paragraph);
  pPr.children = pPr.children.filter(
    (c) =>
      !(c.kind === 'element' && c.name.namespaceURI === NS.dml && c.name.localName === 'lnSpc'),
  );
  if (spacing !== null) {
    if (!Number.isFinite(spacing.value) || spacing.value < 0) {
      throw new RangeError(
        `line spacing value must be a non-negative number, got ${spacing.value}`,
      );
    }
    const inner =
      spacing.kind === 'pct'
        ? elem(qname('a', 'spcPct', NS.dml), {
            attrs: [attr(qname('', 'val', ''), String(Math.round(spacing.value * 100000)))],
          })
        : elem(qname('a', 'spcPts', NS.dml), {
            attrs: [attr(qname('', 'val', ''), String(Math.round(spacing.value * 100)))],
          });
    // <a:lnSpc> is the first child of CT_TextParagraphProperties.
    insertChildByRank(pPr, elem(qname('a', 'lnSpc', NS.dml), { children: [inner] }), pPrChildRank);
  }
  commitAndRefresh(CELL_TABLE in shape ? shape[CELL_TABLE] : shape);
};

/**
 * Reads back the bullet style on a single paragraph, or `null` when
 * no `<a:buChar>` / `<a:buAutoNum>` / `<a:buNone>` is present (the
 * paragraph inherits its bullet from the layout / master).
 */
export const getParagraphBullet = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
): BulletStyle | null => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const pPr = firstChildElement(paragraph, NAME_A_PPR);
  if (pPr === null) return null;
  for (const c of pPr.children) {
    if (c.kind !== 'element' || c.name.namespaceURI !== NS.dml) continue;
    if (c.name.localName === 'buNone') return 'none';
    if (c.name.localName === 'buChar') {
      const char = getAttrValue(c, qname('', 'char', ''));
      if (char === '•') return 'bullet';
      if (char !== null) return { char };
    }
    if (c.name.localName === 'buAutoNum') {
      return readAutoNumber(c);
    }
  }
  return null;
};

/**
 * Returns `true` when the paragraph uses an image as its bullet
 * (`<a:pPr><a:buBlip r:embed="…"/>`). Renderers without image
 * support should fall back to a generic bullet glyph.
 *
 * The underlying rId / image bytes aren't surfaced here — resolving
 * that would need the rels of the layout / master the paragraph
 * inherits from, which can be cumbersome. Knowing that the bullet
 * *is* an image is usually enough for the UI to pick a fallback.
 */
export const isParagraphBulletPicture = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
): boolean => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const pPr = firstChildElement(paragraph, NAME_A_PPR);
  if (!pPr) return false;
  return firstChildElement(pPr, qname('a', 'buBlip', NS.dml)) !== null;
};

/**
 * Returns the embedded image bytes backing a paragraph's picture bullet
 * (`<a:pPr><a:buBlip><a:blip r:embed="…"/>`), or `null` when the
 * paragraph has no picture bullet or the relationship can't be resolved
 * (external `r:link`, missing media part, etc.).
 *
 * The `r:embed` is resolved against the *slide's* relationships, matching
 * `getShapeImageBytes` — a bullet whose blip lives only on an inherited
 * layout/master paragraph isn't followed. The returned `Uint8Array` is a
 * live view into the package media part; treat it as read-only.
 */
export const getParagraphBulletImageBytes = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
): Uint8Array | null => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const pPr = firstChildElement(paragraph, NAME_A_PPR);
  if (!pPr) return null;
  const buBlip = firstChildElement(pPr, qname('a', 'buBlip', NS.dml));
  if (!buBlip) return null;
  const blip = firstChildElement(buBlip, qname('a', 'blip', NS.dml));
  if (!blip) return null;
  const rEmbed = getAttrValue(blip, qname('r', 'embed', NS.officeDocRels));
  if (rEmbed === null) return null;
  const slide = (CELL_TABLE in shape ? shape[CELL_TABLE] : shape)[SHAPE_SLIDE];
  const pkg = slide[INTERNAL_PACKAGE];
  const rels = pkg.getRels(slide[SLIDE_PART_NAME]);
  if (!rels) return null;
  const rel = rels.items.find((r) => r.id === rEmbed);
  if (!rel || rel.targetMode === 'External') return null;
  const mediaName = rel.target.startsWith('/')
    ? partName(rel.target)
    : resolveTarget(slide[SLIDE_PART_NAME], rel.target);
  const part = pkg.getPart(mediaName);
  return part?.data ?? null;
};

/**
 * Reads the bullet's per-paragraph color, size, and font overrides —
 * `<a:buClr>` (theme-resolved hex), `<a:buSzPct>` / `<a:buSzPts>`
 * (size relative to run or fixed pt), and `<a:buFont typeface="…"/>`.
 *
 * Returns `{ color: null, sizePct: null, sizePts: null, font: null }`
 * when the paragraph doesn't override any of them (the bullet inherits
 * from the run / layout).
 */
export const getParagraphBulletStyle = (
  pres: PresentationData,
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
): {
  color: string | null;
  sizePct: number | null;
  sizePts: number | null;
  font: string | null;
} => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const pPr = firstChildElement(paragraph, NAME_A_PPR);
  if (!pPr) return { color: null, sizePct: null, sizePts: null, font: null };
  const theme = getPresentationTheme(pres);
  const detail = readBulletStyleLayer(pPr, (element) => resolveDrawingColor(element, theme));
  return {
    color: detail.color ?? null,
    sizePct: detail.sizePct ?? null,
    sizePts: detail.sizePts ?? null,
    font: detail.font ?? null,
  };
};

/**
 * Sets the bullet style on a single paragraph. Same `BulletStyle` shape
 * as `setShapeBulletStyle` — pass `'bullet'` / `'number'` / `'none'` or an
 * object like `{ char: '◆' }` / `{ autoNum: 'romanLcPeriod' }`.
 */
export const setParagraphBullet = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
  style: BulletStyle,
): void => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  applyBulletToParagraph(paragraph, style);
  commitAndRefresh(CELL_TABLE in shape ? shape[CELL_TABLE] : shape);
};

/**
 * Sets text without replacing the paragraph, field identity or run properties.
 * @param shape - Target text shape.
 * @param paragraphIndex - Zero-based paragraph position.
 * @param runIndex - Zero-based run position, or a field position counting only fields.
 * @param text - Literal text or the display value cached in the field.
 */
export const setShapeRunText = (
  shape: SlideShapeData,
  paragraphIndex: number,
  runIndex: number | { readonly fieldIndex: number },
  text: string,
): void => {
  const run = typeof runIndex === 'number'
    ? requireRun(shape, paragraphIndex, runIndex)
    : requireParagraph(shape, paragraphIndex).children.filter(
      (item): item is XmlElement => item.kind === 'element' &&
        item.name.namespaceURI === NAME_A_R.namespaceURI && item.name.localName === 'fld',
    )[runIndex.fieldIndex];
  if (!run) throw new RangeError('field index out of range');
  writeRunText(run, text);
  commitAndRefresh(shape);
};

/**
 * Update paragraph line-breaking rules and character alignment. Omitted fields
 * are preserved; null removes the local override so the style can inherit.
 */
export const setParagraphTypography = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
  settings: {
    asianLineBreak?: boolean | null;
    latinLineBreak?: boolean | null;
    hangingPunctuation?: boolean | null;
    fontAlignment?: 'auto' | 'top' | 'center' | 'baseline' | 'bottom' | null;
  },
): void => {
  const tokens = { auto: 'auto', top: 't', center: 'ctr', baseline: 'base', bottom: 'b' };
  if (settings.fontAlignment != null && !Object.hasOwn(tokens, settings.fontAlignment)) {
    throw new RangeError('setParagraphTypography: invalid font alignment');
  }
  const paragraph = requireParagraph(shape, paragraphIndex);
  const pPr = ensurePPr(paragraph);
  for (const [field, name] of [
    ['asianLineBreak', 'eaLnBrk'],
    ['latinLineBreak', 'latinLnBrk'],
    ['hangingPunctuation', 'hangingPunct'],
    ['fontAlignment', 'fontAlgn'],
  ] as const) {
    const value = settings[field];
    if (value === undefined) continue;
    pPr.attrs = pPr.attrs.filter((a) => a.name.localName !== name);
    if (value !== null)
      pPr.attrs.push(
        attr(qname('', name, ''), typeof value === 'boolean' ? (value ? '1' : '0') : tokens[value]),
      );
  }
  commitAndRefresh(CELL_TABLE in shape ? shape[CELL_TABLE] : shape);
};

/** Set custom and automatic tab stops. Null restores inheritance; [] clears custom stops. */
export const setParagraphTabs = (
  shape: SlideShapeData | TableCellData,
  paragraphIndex: number,
  settings: { tabStops?: readonly ParagraphTabStop[] | null; defaultTabSizeEmu?: number | null },
): void => {
  const paragraph = requireParagraph(shape, paragraphIndex);
  const tokens = { left: 'l', center: 'ctr', right: 'r', decimal: 'dec' };
  const defaultSize =
    settings.defaultTabSizeEmu == null
      ? settings.defaultTabSizeEmu
      : boundedInt(settings.defaultTabSizeEmu, 'coordinate32', 'default tab size');
  const stops = settings.tabStops
    ?.map((stop) => {
      if (!Object.hasOwn(tokens, stop.alignment)) throw new RangeError('Invalid tab alignment');
      return {
        positionEmu: boundedInt(stop.positionEmu, 'coordinate32', 'tab position'),
        alignment: stop.alignment,
      };
    })
    .sort((a, b) => a.positionEmu - b.positionEmu);
  if (stops && new Set(stops.map((stop) => stop.positionEmu)).size !== stops.length)
    throw new RangeError('Tab positions must be unique');
  if (settings.tabStops === undefined && defaultSize === undefined) return;
  const pPr = ensurePPr(paragraph);
  if (defaultSize !== undefined) {
    pPr.attrs = pPr.attrs.filter(
      (a) => !(a.name.namespaceURI === '' && a.name.localName === 'defTabSz'),
    );
    if (defaultSize !== null) pPr.attrs.push(attr(qname('', 'defTabSz', ''), String(defaultSize)));
  }
  if (settings.tabStops !== undefined) {
    pPr.children = pPr.children.filter(
      (child) =>
        !(
          child.kind === 'element' &&
          child.name.namespaceURI === NS.dml &&
          child.name.localName === 'tabLst'
        ),
    );
    if (stops)
      insertChildByRank(
        pPr,
        elem(qname('a', 'tabLst', NS.dml), {
          children: stops.map((stop) =>
            elem(qname('a', 'tab', NS.dml), {
              attrs: [
                attr(qname('', 'pos', ''), String(stop.positionEmu)),
                attr(qname('', 'algn', ''), tokens[stop.alignment]),
              ],
            }),
          ),
        }),
        pPrChildRank,
      );
  }
  commitAndRefresh(CELL_TABLE in shape ? shape[CELL_TABLE] : shape);
};
