import { validateBulletStyle } from '../../internal/drawingml/text-body-mutation.ts';
import {
  copyShapeRelationships,
  prepareShapeRelationshipCopy,
} from './_copy-shape-relationships.ts';
import { textBodyText } from '../../internal/drawingml/text-body.ts';
// Shape mutation: text body, autofit, margins, wrap, anchor.

import {
  copyTextBodyRange,
  copyTextBodyRanges,
  editTextBody,
  formatTextBodyParagraphEnd,
  formatTextBodyRange,
  transformTextBodyCase,
  type TextCase,
} from '../../internal/drawingml/text-body-edit.ts';
import { TEXT_ANCHORS, TEXT_DIRECTIONS } from '../../internal/enum-values.ts';
import {
  getShapePlaceholderIdx,
  getShapePlaceholderType,
  matchPlaceholderShape,
} from './shape-read-base.ts';
import { getSlideLayoutReadOnly } from './shape-slide-read.ts';
import {
  type BulletStyle,
  type ParagraphAlignment,
  type ParagraphSpec,
  type ReadText3D,
  type Text3D,
  type TextFormat,
  alignToken,
  applyText3D,
  bodyPrChildRank,
  readText3D,
  applyAlignmentTokenToAllParagraphs,
  applyBulletToAllParagraphs,
  applyFormatToAllRuns,
  setTextBody,
  setTextBodyParagraphs,
} from '../../internal/drawingml/index.ts';
import {
  newGuid,
  oneOf,
  angle60000,
  emuCoordinate32,
  emuPositiveCoordinate32,
  textColumnCount,
} from '../../internal/bounds.ts';
import { partName, resolveTarget } from '../../internal/opc/index.ts';
import { REL_TYPES, readShapeTreeFromCsldRoot } from '../../internal/presentationml/index.ts';
import {
  NS,
  type XmlElement,
  attr,
  cloneElement,
  elem,
  firstChildElement,
  getAttrValue,
  insertChildByRank,
  qname,
  text,
} from '../../internal/xml/index.ts';
import {
  INTERNAL_PACKAGE,
  LAYOUT_PART,
  LAYOUT_PART_NAME,
  type PresentationData,
  SHAPE_ELEMENT,
  SHAPE_SLIDE,
  SHAPE_SNAPSHOT,
  SLIDE_PART_NAME,
  type SlideShapeData,
} from '../_internal-symbols.ts';
import {
  commitAndRefresh,
  createTxBody,
  ensureTxBody,
  parseReadOnlyXml,
  requireTxBody,
} from './_helpers.ts';
import { createImageEmbedder } from './_image-embed.ts';
const NAME_TX_BODY = qname('p', 'txBody', NS.pml);

// ---------------------------------------------------------------------------
// Shape mutation — text.

export type { TextCase };

/**
 * Replaces the shape's visible text with `value`. Newlines start a new
 * paragraph by default; `newlines: 'break'` inserts paragraph-internal `<a:br>` instead.
 * By default, new paragraphs inherit the first existing run and
 * paragraph properties (font, color, size, alignment and bullets). The paragraph-end
 * format (`<a:endParaRPr>`) is not kept by default; author it with `setShapeParagraphs`.
 * Set `preserveFormatting` for incremental editing: unchanged prefix/suffix runs
 * and paragraphs retain their XML; inserted text inherits the insertion point's
 * format. Multiple disjoint changes should be applied separately to retain the
 * formatting between them. With `range`, `value` replaces exactly that UTF-16
 * selection and unaffected formatting is always preserved.
 * Pass `{ case: 'upper' | 'lower' | 'sentence' | 'title' | 'toggle' }` to apply
 * Change Case, as the reference desktop app does, to the whole text or to `options.range`.
 */
export const setShapeText = (
  shape: SlideShapeData,
  value: string | { case: TextCase },
  options: {
    newlines?: 'paragraph' | 'break';
    bullets?: BulletStyle;
    preserveFormatting?: boolean;
    range?: { start: number; end: number };
  } = {},
): void => {
  if (options.bullets !== undefined) validateBulletStyle(options.bullets);
  const txBody = ensureTxBody(shape);
  if (typeof value === 'object') {
    transformTextBodyCase(txBody, value.case, options.range);
    if (options.bullets !== undefined) applyBulletToAllParagraphs(txBody, options.bullets);
  } else if (options.preserveFormatting || options.range) {
    editTextBody(txBody, value, options.range, options.newlines);
    if (options.bullets !== undefined) applyBulletToAllParagraphs(txBody, options.bullets);
  } else setTextBody(txBody, value, options.bullets, options.newlines);
  commitAndRefresh(shape);
};

/**
 * Replaces the shape's text with a single field — text the reference desktop app fills in
 * when it opens the deck, rather than text the file states. `type` is an
 * ECMA-376 `ST_TextFieldType` token: `'slidenum'` for the slide's number,
 * `'datetime'` (and its `datetime1`…`datetime13` variants) for the current
 * date, `'footer'`, `'headerfooter'`, … Unrecognised tokens are written
 * through, since the list is open and renderers differ on what they honour.
 *
 * `options.text` is the cached value stored in `<a:t>`, which is what a reader
 * that does not evaluate fields shows — the reference desktop app overwrites it on open, so
 * it matters only for other consumers. The shape's first run's formatting is
 * carried onto the field, the way the reference desktop app keeps a placeholder's look when
 * it inserts one.
 *
 * This replaces the whole text body: a field placeholder holds the field and
 * nothing else, which is how the reference desktop app writes slide numbers and dates.
 */
export const setShapeTextField = (
  shape: SlideShapeData,
  type: string,
  options: { text?: string } = {},
): void => {
  if (type.length === 0) throw new Error('setShapeTextField: type must not be empty');
  const txBody = ensureTxBody(shape);
  // The look of the text being replaced, so inserting a field into a styled
  // placeholder does not reset it to the theme default.
  const firstRunPr = firstRunProperties(txBody);
  const field = elem(qname('a', 'fld', NS.dml), {
    attrs: [attr(qname('', 'id', ''), newGuid()), attr(qname('', 'type', ''), type)],
    // CT_TextField is a sequence: rPr?, pPr?, t?.
    children: [
      ...(firstRunPr ? [cloneElement(firstRunPr)] : []),
      elem(qname('a', 't', NS.dml), { children: [text(options.text ?? '')] }),
    ],
  });
  const paragraph = elem(qname('a', 'p', NS.dml), { children: [field] });
  const keep = txBody.children.filter(
    (node) =>
      node.kind === 'element' &&
      node.name.namespaceURI === NS.dml &&
      (node.name.localName === 'bodyPr' || node.name.localName === 'lstStyle'),
  );
  txBody.children = [...keep, paragraph];
  commitAndRefresh(shape);
};

// The `<a:rPr>` of the first run or field in the body, or null when the body
// has none to carry over.
const firstRunProperties = (txBody: XmlElement): XmlElement | null => {
  for (const paragraph of txBody.children) {
    if (
      paragraph.kind !== 'element' ||
      paragraph.name.namespaceURI !== NS.dml ||
      paragraph.name.localName !== 'p'
    )
      continue;
    for (const inline of paragraph.children) {
      if (inline.kind !== 'element' || inline.name.namespaceURI !== NS.dml) continue;
      if (inline.name.localName !== 'r' && inline.name.localName !== 'fld') continue;
      const rPr = firstChildElement(inline, qname('a', 'rPr', NS.dml));
      if (rPr) return rPr;
    }
  }
  return null;
};

/**
 * Appends `value` to the shape's existing text on a new line. The
 * shape's existing run / paragraph formatting is preserved by
 * `setTextBody`; the new paragraph inherits the same template.
 *
 * Equivalent to `setShapeText(shape, getShapeText(shape) + '\n' + value)`,
 * minus the leading newline when there was no existing text.
 */
export const appendShapeText = (shape: SlideShapeData, value: string): void => {
  const txBody = ensureTxBody(shape);
  const existing = shape[SHAPE_SNAPSHOT].text;
  const combined = existing.length === 0 ? value : `${existing}\n${value}`;
  setTextBody(txBody, combined);
  commitAndRefresh(shape);
};

/**
 * Sets the vertical text anchor on the shape's text body
 * (`<a:bodyPr anchor="..."/>`). Choices map to ECMA-376 tokens:
 *
 *   - `'top'`    → `anchor="t"`
 *   - `'center'` → `anchor="ctr"`
 *   - `'bottom'` → `anchor="b"`
 *
 * The bodyPr is created if absent. Throws for non-text-bearing shape
 * kinds.
 */
export type TextAnchor = 'top' | 'center' | 'bottom';

const NAME_A_BODY_PR = qname('a', 'bodyPr', NS.dml);

/**
 * Word wrap mode on a text body. `'square'` (the reference desktop app's default for
 * textboxes) wraps lines at the shape's width; `'none'` lets text
 * overflow horizontally.
 */
export type TextWrap = 'none' | 'square';

/** Auto-fit mode on a text body. */
export type TextAutoFit =
  | 'none' // <a:noAutofit/>
  | 'normal' // <a:normAutofit/> — shrink text to fit
  | 'shape'; // <a:spAutoFit/> — resize shape to fit text

const AUTO_FIT_LOCALS = new Set(['noAutofit', 'normAutofit', 'spAutoFit']);

const requireBodyPr = (shape: SlideShapeData): XmlElement => {
  const txBody = requireTxBody(shape);
  let bodyPr = firstChildElement(txBody, NAME_A_BODY_PR);
  if (bodyPr === null) {
    bodyPr = elem(NAME_A_BODY_PR);
    txBody.children.unshift(bodyPr);
  }
  return bodyPr;
};

/**
 * Sets the text-body word-wrap mode.
 *
 *   - `'square'` writes `wrap="square"` — the reference desktop app's default for textboxes.
 *   - `'none'`   writes `wrap="none"`  — text can overflow horizontally.
 *
 * Throws for non-text-bearing shape kinds.
 */
export const setShapeTextWrap = (shape: SlideShapeData, wrap: TextWrap): void => {
  oneOf(wrap, ['none', 'square'], 'setShapeTextWrap: wrap');
  const bodyPr = requireBodyPr(shape);
  const ATTR_WRAP = qname('', 'wrap', '');
  bodyPr.attrs = bodyPr.attrs.filter(
    (a) => !(a.name.namespaceURI === '' && a.name.localName === 'wrap'),
  );
  bodyPr.attrs.push(attr(ATTR_WRAP, wrap));
  commitAndRefresh(shape);
};

/**
 * Reads the direct transform from the shape's text body, without matching
 * extension elements or depending on XML prefixes and attribute order.
 * @param shape - Shape with a presentation text body.
 * @returns Preset and explicit numeric guides, or null when absent.
 */
export function getShapeTextWarp(shape: SlideShapeData): { preset: string; adjustments: Record<string, number> } | null {
  const text = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  const body = text && firstChildElement(text, NAME_A_BODY_PR);
  const warp = body && firstChildElement(body, qname('a', 'prstTxWarp', NS.dml));
  const preset = warp && getAttrValue(warp, qname('', 'prst', ''));
  if (!warp || !preset || preset === 'textNoShape') return null;
  const list = firstChildElement(warp, qname('a', 'avLst', NS.dml));
  const adjustments: Record<string, number> = {};
  for (const guide of list?.children ?? []) {
    if (guide.kind !== 'element' || guide.name.namespaceURI !== NS.dml || guide.name.localName !== 'gd') continue;
    const name = getAttrValue(guide, qname('', 'name', ''));
    const fmla = getAttrValue(guide, qname('', 'fmla', ''));
    if (!name || !/^adj[12]?$/u.test(name) || !fmla) continue;
    const value = /^val\s+(-?\d+)$/u.exec(fmla.trim())?.[1];
    if (value !== undefined && Number.isSafeInteger(Number(value))) adjustments[name] = Number(value);
  }
  return { preset, adjustments };
}

/** Reads back the bodyPr `wrap` attribute, or `null` when absent. */
export const getShapeTextWrap = (shape: SlideShapeData): TextWrap | null => {
  const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  if (!txBody) return null;
  const bodyPr = firstChildElement(txBody, NAME_A_BODY_PR);
  if (!bodyPr) return null;
  const v = getAttrValue(bodyPr, qname('', 'wrap', ''));
  if (v === 'none' || v === 'square') return v;
  return null;
};

/**
 * Sets the text-body auto-fit mode:
 *
 *   - `'none'`   → `<a:noAutofit/>`
 *   - `'normal'` → `<a:normAutofit/>`   shrink text to fit the shape
 *   - `'shape'`  → `<a:spAutoFit/>`     grow the shape to fit text
 *
 * Replaces any prior auto-fit child on `<a:bodyPr>`. Throws for
 * non-text-bearing shape kinds.
 */
export const setShapeTextAutoFit = (shape: SlideShapeData, mode: TextAutoFit): void => {
  oneOf(mode, ['none', 'normal', 'shape'], 'setShapeTextAutoFit: mode');
  const bodyPr = requireBodyPr(shape);
  bodyPr.children = bodyPr.children.filter(
    (c) =>
      !(
        c.kind === 'element' &&
        c.name.namespaceURI === NS.dml &&
        AUTO_FIT_LOCALS.has(c.name.localName)
      ),
  );
  const local = { none: 'noAutofit', normal: 'normAutofit', shape: 'spAutoFit' }[mode];
  insertChildByRank(bodyPr, elem(qname('a', local, NS.dml)), bodyPrChildRank);
  commitAndRefresh(shape);
};

/**
 * Sets the 3-D on the shape's text body — `<a:scene3d>` and `<a:sp3d>` in
 * `<a:bodyPr>`, where the reference desktop app writes its text-art bevels. `value.scene`
 * writes the camera and light rig; `bevelTop`, `extrusionHeightEmu`,
 * `material` and `contourColor` write `<a:sp3d>` (replacing `<a:flatTx>`).
 * A field left out removes what it describes; settings this API does not
 * model (camera field of view, bottom bevel, extrusion color, ...) are kept
 * while their element remains. `null` removes both elements. Throws for
 * non-text-bearing shape kinds.
 */
export const setShapeText3D = (shape: SlideShapeData, value: Text3D | null): void => {
  applyText3D(requireBodyPr(shape), value, 'setShapeText3D');
  commitAndRefresh(shape);
};

/**
 * Sets the reference desktop app's Keep text flat (`<a:bodyPr><a:flatTx/>`): the text stays
 * flat, out of the shape's 3-D scene, when the shape is rotated in 3-D.
 * `<a:flatTx>` and the text body's own `<a:sp3d>` are one schema choice, so
 * keeping text flat removes a text bevel or extrusion set by
 * `setShapeText3D`. Throws for non-text-bearing shape kinds.
 */
export const setShapeTextFlat = (shape: SlideShapeData, flat: boolean): void => {
  const bodyPr = requireBodyPr(shape);
  bodyPr.children = bodyPr.children.filter(
    (c) =>
      !(
        c.kind === 'element' &&
        c.name.namespaceURI === NS.dml &&
        (c.name.localName === 'flatTx' || (flat && c.name.localName === 'sp3d'))
      ),
  );
  if (flat) insertChildByRank(bodyPr, elem(qname('a', 'flatTx', NS.dml)), bodyPrChildRank);
  commitAndRefresh(shape);
};

/** Reads Keep text flat (see `setShapeTextFlat`) from the shape's own text body. */
export const getShapeTextFlat = (shape: SlideShapeData): boolean => {
  const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  const bodyPr = txBody && firstChildElement(txBody, NAME_A_BODY_PR);
  return Boolean(bodyPr && firstChildElement(bodyPr, qname('a', 'flatTx', NS.dml)));
};

/**
 * Reads the 3-D on the shape's own text body (see `setShapeText3D`), or
 * `null` when its `<a:bodyPr>` has neither `<a:scene3d>` nor `<a:sp3d>`.
 * Inherited body properties are not consulted.
 */
export const getShapeText3D = (shape: SlideShapeData): ReadText3D | null => {
  const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  const bodyPr = txBody && firstChildElement(txBody, NAME_A_BODY_PR);
  return bodyPr ? readText3D(bodyPr) : null;
};

/**
 * Reads back the bodyPr auto-fit child, or `null` when none is
 * present (the reference desktop app applies a layout-inherited default in that case).
 */
export const getShapeTextAutoFit = (shape: SlideShapeData): TextAutoFit | null => {
  const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  if (!txBody) return null;
  const bodyPr = firstChildElement(txBody, NAME_A_BODY_PR);
  if (!bodyPr) return null;
  for (const c of bodyPr.children) {
    if (c.kind !== 'element' || c.name.namespaceURI !== NS.dml) continue;
    if (c.name.localName === 'noAutofit') return 'none';
    if (c.name.localName === 'normAutofit') return 'normal';
    if (c.name.localName === 'spAutoFit') return 'shape';
  }
  return null;
};

/**
 * Reads the scale parameters the reference desktop app stores on `<a:normAutofit>`
 * once it has shrunk a text body to fit. Returns `null` if the body
 * doesn't carry `<a:normAutofit>` or the attributes are absent. Both
 * fields are unitless ratios in `[0, 1]`:
 *
 *   - `fontScale`     — multiply every run's font size by this. Default `1`.
 *   - `lnSpcReduction` — subtract from the line-height ratio. Default `0`.
 *
 * Companion to `getShapeTextAutoFit`. Renderers that want to match
 * the reference desktop app's actual on-screen text size apply these factors to the
 * authored font sizes; without them, every long title overflows.
 */
export const getShapeTextAutoFitParams = (
  shape: SlideShapeData,
): { fontScale: number; lnSpcReduction: number } | null => {
  const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  if (!txBody) return null;
  const bodyPr = firstChildElement(txBody, NAME_A_BODY_PR);
  if (!bodyPr) return null;
  for (const c of bodyPr.children) {
    if (
      c.kind === 'element' &&
      c.name.namespaceURI === NS.dml &&
      c.name.localName === 'normAutofit'
    ) {
      return readAutoFitParams(c);
    }
  }
  return null;
};

const readAutoFitParams = (element: XmlElement): { fontScale: number; lnSpcReduction: number } => {
  const ratio = (name: string, fallback: number) => {
    const raw = getAttrValue(element, qname('', name, ''));
    const value = raw === null ? NaN : Number.parseInt(raw, 10);
    return Number.isFinite(value) ? value / 100_000 : fallback;
  };
  return { fontScale: ratio('fontScale', 1), lnSpcReduction: ratio('lnSpcReduction', 0) };
};

/**
 * Reads back the vertical text anchor on the shape's `<a:bodyPr>`.
 * Maps the ECMA-376 tokens back to the public union:
 *
 *   `'t'` → `'top'`, `'ctr'` → `'center'`, `'b'` → `'bottom'`
 *
 * Returns `null` when the bodyPr is absent or has no anchor attribute.
 */
export const getShapeTextAnchor = (shape: SlideShapeData): TextAnchor | null => {
  const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  if (!txBody) return null;
  const bodyPr = firstChildElement(txBody, NAME_A_BODY_PR);
  if (!bodyPr) return null;
  const v = getAttrValue(bodyPr, qname('', 'anchor', ''));
  if (v === 't') return 'top';
  if (v === 'ctr') return 'center';
  if (v === 'b') return 'bottom';
  return null;
};

/**
 * Reads back the internal margins of the shape's text frame. Sides
 * that are absent in the XML default to `null` (the reference desktop app applies
 * its built-in default for the missing side).
 */
/**
 * Reads the multi-column layout on a text body — `<a:bodyPr
 * numCol="N" spcCol="EMU"/>`. Returns `null` when columns aren't
 * configured (the default single column). `gapEmu` is the
 * inter-column gap in EMU; omitted when `<a:bodyPr>` has no
 * `spcCol` attribute.
 */
export const getShapeTextColumns = (
  shape: SlideShapeData,
): { count: number; gapEmu?: number } | null => {
  const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  if (!txBody) return null;
  const bodyPr = firstChildElement(txBody, NAME_A_BODY_PR);
  if (!bodyPr) return null;
  const numColRaw = getAttrValue(bodyPr, qname('', 'numCol', ''));
  if (numColRaw === null) return null;
  const count = Number.parseInt(numColRaw, 10);
  if (!Number.isFinite(count) || count < 1) return null;
  const gapRaw = getAttrValue(bodyPr, qname('', 'spcCol', ''));
  if (gapRaw !== null) {
    const g = Number.parseInt(gapRaw, 10);
    if (Number.isFinite(g)) return { count, gapEmu: g };
  }
  return { count };
};

/**
 * Sets the multi-column layout on the shape's text body — writes
 * `<a:bodyPr numCol="N" [spcCol="EMU"]/>`. Pass `null` to clear both
 * attributes so the text body inherits its column settings (one column
 * when no layout/master supplies them). `count` must be in `1..16`;
 * use `1` to override inherited columns explicitly. `gapEmu`, when omitted,
 * removes any prior `spcCol`. Throws for non-text-bearing shape kinds.
 */
export const setShapeTextColumns = (
  shape: SlideShapeData,
  columns: { count: number; gapEmu?: number } | null,
): void => {
  // Validate before touching the XML so rejected edits preserve prior settings.
  const numCol =
    columns === null ? null : textColumnCount(columns.count, 'setShapeTextColumns: count');
  const spcCol =
    columns?.gapEmu === undefined
      ? null
      : emuPositiveCoordinate32(columns.gapEmu, 'setShapeTextColumns: gapEmu');
  const bodyPr = requireBodyPr(shape);
  bodyPr.attrs = bodyPr.attrs.filter(
    (a) =>
      !(
        a.name.namespaceURI === '' &&
        (a.name.localName === 'numCol' || a.name.localName === 'spcCol')
      ),
  );
  if (columns !== null) {
    bodyPr.attrs.push(attr(qname('', 'numCol', ''), String(numCol)));
    if (spcCol !== null) {
      bodyPr.attrs.push(attr(qname('', 'spcCol', ''), String(spcCol)));
    }
  }
  commitAndRefresh(shape);
};

/**
 * Reads the shape's text-body rotation from `<a:bodyPr rot="N"/>`.
 * `rot` is stored in 60000ths of a degree (OOXML angle units); the
 * returned value is in degrees. Positive values rotate clockwise per
 * the reference desktop app's convention. Returns `null` when the attribute is
 * absent.
 *
 * Distinct from the shape's own `<p:xfrm rot=…>` (the geometry
 * rotation surfaced via the shape's `rotation`); `bodyPr rot` rotates
 * the text body inside the shape without rotating the shape itself.
 */
export const getShapeTextBodyRotationDeg = (shape: SlideShapeData): number | null => {
  const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  if (!txBody) return null;
  const bodyPr = firstChildElement(txBody, NAME_A_BODY_PR);
  if (!bodyPr) return null;
  const v = getAttrValue(bodyPr, qname('', 'rot', ''));
  if (v === null) return null;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n / 60000 : null;
};

/**
 * Sets the shape's text-body rotation (`<a:bodyPr rot="N"/>`), measured
 * in degrees. Positive rotates clockwise per the reference desktop app's convention.
 * Passing `null` clears the attribute so the shape inherits the default
 * (`0`). Throws for non-text-bearing shape kinds.
 *
 * Companion to `setShapeRotation`, which rotates the *whole* shape
 * via `<p:xfrm rot>`. `bodyPr rot` rotates only the text inside.
 */
export const setShapeTextBodyRotationDeg = (
  shape: SlideShapeData,
  rotationDeg: number | null,
): void => {
  const bodyPr = requireBodyPr(shape);
  // Strip any prior rot attribute.
  bodyPr.attrs = bodyPr.attrs.filter(
    (a) => !(a.name.namespaceURI === '' && a.name.localName === 'rot'),
  );
  if (rotationDeg !== null && rotationDeg !== 0) {
    // `rot` is ST_Angle in 1/60000 degree (xsd:int); guard the *60000 overflow.
    const rot = angle60000(rotationDeg * 60000, 'setShapeTextBodyRotationDeg: rotationDeg');
    bodyPr.attrs.push(attr(qname('', 'rot', ''), String(rot)));
  }
  commitAndRefresh(shape);
};

/**
 * Reads the shape's text-direction token from `<a:bodyPr vert="…"/>`.
 * Per ECMA-376 §17.18.93 `ST_TextVerticalType`:
 *
 *   - `horz` — default left-to-right, top-to-bottom (returns `null`).
 *   - `vert` — 90° rotation, lines run top-to-bottom, columns right-to-left.
 *   - `vert270` — 270° rotation, lines bottom-to-top, columns left-to-right.
 *   - `wordArtVert` — characters not rotated, stacked vertically.
 *   - `eaVert` — East-Asian vertical: characters upright, columns right-to-left.
 *   - `mongolianVert` — Mongolian: rotated 90°, columns left-to-right.
 *   - `wordArtVertRtl` — upright characters stacked vertically, columns right-to-left.
 *
 * Returns `null` when the attribute is absent or set to the default
 * `horz`.
 */
export const getShapeTextDirection = (
  shape: SlideShapeData,
): 'vert' | 'vert270' | 'wordArtVert' | 'eaVert' | 'mongolianVert' | 'wordArtVertRtl' | null => {
  const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  if (!txBody) return null;
  const bodyPr = firstChildElement(txBody, NAME_A_BODY_PR);
  if (!bodyPr) return null;
  const v = getAttrValue(bodyPr, qname('', 'vert', ''));
  if (
    v === 'vert' ||
    v === 'vert270' ||
    v === 'wordArtVert' ||
    v === 'eaVert' ||
    v === 'mongolianVert' ||
    v === 'wordArtVertRtl'
  )
    return v;
  return null;
};

/**
 * Sets the shape's text-direction via `<a:bodyPr vert="…"/>`. See
 * `getShapeTextDirection` for the meaning of each value. Passing `null`
 * clears the attribute, restoring layout/master inheritance. `'horz'` writes
 * an explicit horizontal override. Throws for non-text-bearing shape kinds.
 */
export const setShapeTextDirection = (
  shape: SlideShapeData,
  direction:
    | 'horz'
    | 'vert'
    | 'vert270'
    | 'wordArtVert'
    | 'eaVert'
    | 'mongolianVert'
    | 'wordArtVertRtl'
    | null,
): void => {
  if (direction !== null) oneOf(direction, TEXT_DIRECTIONS, 'setShapeTextDirection: direction');
  const bodyPr = requireBodyPr(shape);
  bodyPr.attrs = bodyPr.attrs.filter(
    (a) => !(a.name.namespaceURI === '' && a.name.localName === 'vert'),
  );
  if (direction !== null) {
    bodyPr.attrs.push(attr(qname('', 'vert', ''), direction));
  }
  commitAndRefresh(shape);
};

export const getShapeTextMargins = (
  shape: SlideShapeData,
): {
  readonly left: number | null;
  readonly top: number | null;
  readonly right: number | null;
  readonly bottom: number | null;
} | null => {
  const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  if (!txBody) return null;
  const bodyPr = firstChildElement(txBody, NAME_A_BODY_PR);
  if (!bodyPr) return null;
  const readSide = (local: string): number | null => {
    const v = getAttrValue(bodyPr, qname('', local, ''));
    if (v === null) return null;
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) ? n : null;
  };
  return {
    left: readSide('lIns'),
    top: readSide('tIns'),
    right: readSide('rIns'),
    bottom: readSide('bIns'),
  };
};

/**
 * Resolves the effective `<a:bodyPr>` properties — anchor, wrap, vertical
 * direction, inset margins, columns and autofit — by walking the layout / master cascade
 * the same way `getShapeRunFormatEffective` walks rPr. Returns the
 * innermost value that the cascade supplies, or `null` for properties
 * neither the shape nor any inherited placeholder authors.
 *
 * Companion to `getShapeTextAnchor` / `getShapeTextWrap` /
 * `getShapeTextDirection` / `getShapeTextMargins`, which only report the
 * literal value on the shape itself.
 */
export const getShapeBodyPrEffective = (
  pres: PresentationData,
  shape: SlideShapeData,
): {
  anchor: TextAnchor | null;
  anchorCentered: boolean | null;
  autoFit: TextAutoFit | null;
  autoFitParams: ReturnType<typeof getShapeTextAutoFitParams>;
  columns: ReturnType<typeof getShapeTextColumns>;
  wrap: TextWrap | null;
  vert: ReturnType<typeof getShapeTextDirection>;
  margins: { left: number | null; top: number | null; right: number | null; bottom: number | null };
} => {
  const result = {
    anchor: null as TextAnchor | null,
    anchorCentered: null as boolean | null,
    autoFit: null as TextAutoFit | null,
    autoFitParams: null as ReturnType<typeof getShapeTextAutoFitParams>,
    columns: null as ReturnType<typeof getShapeTextColumns>,
    wrap: null as TextWrap | null,
    vert: null as ReturnType<typeof getShapeTextDirection>,
    margins: {
      left: null as number | null,
      top: null as number | null,
      right: null as number | null,
      bottom: null as number | null,
    },
  };
  let directionResolved = false;
  let columnCountResolved = false;
  let columnGapResolved = false;
  const parseBodyPr = (bodyPr: XmlElement): void => {
    if (result.autoFit === null) {
      for (const child of bodyPr.children) {
        if (child.kind !== 'element' || child.name.namespaceURI !== NS.dml) continue;
        const local = child.name.localName;
        if (local === 'noAutofit') result.autoFit = 'none';
        else if (local === 'spAutoFit') result.autoFit = 'shape';
        else if (local === 'normAutofit') {
          result.autoFit = 'normal';
          // The autofit child is a choice: its absent attributes use defaults,
          // rather than borrowing scale factors from a different inherited child.
          result.autoFitParams = readAutoFitParams(child);
        }
        if (result.autoFit !== null) break;
      }
    }
    if (!columnCountResolved) {
      const raw = getAttrValue(bodyPr, qname('', 'numCol', ''));
      const count = raw === null ? NaN : Number.parseInt(raw, 10);
      if (Number.isFinite(count) && count >= 1 && count <= 16) {
        result.columns = { ...result.columns, count };
        columnCountResolved = true;
      }
    }
    if (!columnGapResolved) {
      const raw = getAttrValue(bodyPr, qname('', 'spcCol', ''));
      const gapEmu = raw === null ? NaN : Number.parseInt(raw, 10);
      if (Number.isFinite(gapEmu) && gapEmu >= 0) {
        result.columns = { count: result.columns?.count ?? 1, gapEmu };
        columnGapResolved = true;
      }
    }
    if (result.anchorCentered === null) {
      const centered = getAttrValue(bodyPr, qname('', 'anchorCtr', ''));
      if (centered === '1' || centered === 'true') result.anchorCentered = true;
      else if (centered === '0' || centered === 'false') result.anchorCentered = false;
    }
    if (result.anchor === null) {
      const a = getAttrValue(bodyPr, qname('', 'anchor', ''));
      if (a === 't') result.anchor = 'top';
      else if (a === 'ctr') result.anchor = 'center';
      else if (a === 'b') result.anchor = 'bottom';
    }
    if (result.wrap === null) {
      const w = getAttrValue(bodyPr, qname('', 'wrap', ''));
      if (w === 'square') result.wrap = 'square';
      else if (w === 'none') result.wrap = 'none';
    }
    if (!directionResolved) {
      const v = getAttrValue(bodyPr, qname('', 'vert', ''));
      // An explicit horizontal value must stop a vertical master from winning.
      if (v === 'horz') directionResolved = true;
      if (
        v === 'vert' ||
        v === 'vert270' ||
        v === 'wordArtVert' ||
        v === 'eaVert' ||
        v === 'mongolianVert' ||
        v === 'wordArtVertRtl'
      ) {
        result.vert = v;
        directionResolved = true;
      }
    }
    for (const side of ['l', 't', 'r', 'b'] as const) {
      const target =
        side === 'l' ? 'left' : side === 't' ? 'top' : side === 'r' ? 'right' : 'bottom';
      if (result.margins[target] !== null) continue;
      const v = getAttrValue(bodyPr, qname('', `${side}Ins`, ''));
      if (v === null) continue;
      const n = Number.parseInt(v, 10);
      if (Number.isFinite(n)) result.margins[target] = n;
    }
  };

  // 1. The shape's own bodyPr.
  const txBody = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  if (txBody) {
    const bodyPr = firstChildElement(txBody, NAME_A_BODY_PR);
    if (bodyPr) parseBodyPr(bodyPr);
  }

  // 2-3. Walk layout placeholder and master placeholder bodyPr.
  const phIdx = getShapePlaceholderIdx(shape);
  const phType = getShapePlaceholderType(shape);
  const slide = shape[SHAPE_SLIDE];
  const layout = getSlideLayoutReadOnly(slide);
  if (!layout) return result;

  const findPh = (
    shapes: ReadonlyArray<{
      placeholderIdx: number | null;
      placeholderType: string | null;
      element: XmlElement;
    }>,
  ): XmlElement | null => matchPlaceholderShape(shapes, phIdx, phType)?.element ?? null;

  const layoutPhEl = findPh(layout[LAYOUT_PART].shapes);
  if (layoutPhEl) {
    const layoutTxBody = firstChildElement(layoutPhEl, NAME_TX_BODY);
    if (layoutTxBody) {
      const bodyPr = firstChildElement(layoutTxBody, NAME_A_BODY_PR);
      if (bodyPr) parseBodyPr(bodyPr);
    }
  }

  const pkg = pres[INTERNAL_PACKAGE];
  const layoutPartName = partName(layout[LAYOUT_PART_NAME]);
  const layoutRels = pkg.getRels(layoutPartName);
  if (!layoutRels) return result;
  const masterRel = layoutRels.items.find((r) => r.type === REL_TYPES.slideMaster);
  if (!masterRel) return result;
  const masterPart = pkg.getPart(resolveTarget(layoutPartName, masterRel.target));
  if (!masterPart) return result;
  const masterRoot = parseReadOnlyXml(masterPart.data).root;
  const { shapes: masterShapes } = readShapeTreeFromCsldRoot(masterRoot, 'sldMaster');
  const masterPhEl = findPh(masterShapes);
  if (masterPhEl) {
    const masterTxBody = firstChildElement(masterPhEl, NAME_TX_BODY);
    if (masterTxBody) {
      const bodyPr = firstChildElement(masterTxBody, NAME_A_BODY_PR);
      if (bodyPr) parseBodyPr(bodyPr);
    }
  }
  return result;
};

/**
 * Sets vertical anchoring. `centered` centers the text block without changing
 * paragraph alignment (the reference desktop app's Top / Middle / Bottom Centered options).
 * Omit it to preserve centering; pass null to restore inherited centering.
 */
export const setShapeTextAnchor = (
  shape: SlideShapeData,
  anchor: TextAnchor,
  options: { centered?: boolean | null } = {},
): void => {
  oneOf(anchor, ['top', 'center', 'bottom'], 'setShapeTextAnchor: anchor');
  const txBody = ensureTxBody(shape);
  let bodyPr = firstChildElement(txBody, NAME_A_BODY_PR);
  if (bodyPr === null) {
    bodyPr = elem(NAME_A_BODY_PR);
    txBody.children.unshift(bodyPr);
  }
  const token = TEXT_ANCHORS[anchor];
  const ATTR_ANCHOR = qname('', 'anchor', '');
  // Replace any existing anchor attribute.
  bodyPr.attrs = bodyPr.attrs.filter(
    (a) => !(a.name.namespaceURI === '' && a.name.localName === 'anchor'),
  );
  bodyPr.attrs.push(attr(ATTR_ANCHOR, token));
  if (options.centered !== undefined) {
    bodyPr.attrs = bodyPr.attrs.filter(
      (a) => !(a.name.namespaceURI === '' && a.name.localName === 'anchorCtr'),
    );
    if (options.centered !== null)
      bodyPr.attrs.push(attr(qname('', 'anchorCtr', ''), options.centered ? '1' : '0'));
  }
  commitAndRefresh(shape);
};

/**
 * Sets the internal margins of the shape's text frame in EMU. Each
 * side is independent; omitted sides keep their current value (or the
 * layout-inherited default when the attribute is absent).
 *
 * The reference desktop app's defaults for a textbox: left/right 91440 (0.1in),
 * top/bottom 45720 (0.05in).
 *
 *   setShapeTextMargins(shape, { left: 0, right: 0 }); // flush-left text
 */
export const setShapeTextMargins = (
  shape: SlideShapeData,
  margins: { left?: number; top?: number; right?: number; bottom?: number },
): void => {
  const txBody = requireTxBody(shape);
  let bodyPr = firstChildElement(txBody, NAME_A_BODY_PR);
  if (bodyPr === null) {
    bodyPr = elem(NAME_A_BODY_PR);
    txBody.children.unshift(bodyPr);
  }
  const writes: Array<{ name: string; value: number }> = [];
  if (margins.left !== undefined) writes.push({ name: 'lIns', value: margins.left });
  if (margins.top !== undefined) writes.push({ name: 'tIns', value: margins.top });
  if (margins.right !== undefined) writes.push({ name: 'rIns', value: margins.right });
  if (margins.bottom !== undefined) writes.push({ name: 'bIns', value: margins.bottom });

  const localsToClear = new Set(writes.map((w) => w.name));
  bodyPr.attrs = bodyPr.attrs.filter(
    (a) => !(a.name.namespaceURI === '' && localsToClear.has(a.name.localName)),
  );
  for (const w of writes) {
    // Insets are ST_Coordinate32 (xsd:int EMU).
    const emu = emuCoordinate32(w.value, `setShapeTextMargins: ${w.name}`);
    bodyPr.attrs.push(attr(qname('', w.name, ''), String(emu)));
  }
  commitAndRefresh(shape);
};

/** Sets the bullet style on every paragraph in the shape's text body. */
export const setShapeBulletStyle = (shape: SlideShapeData, style: BulletStyle): void => {
  applyBulletToAllParagraphs(requireTxBody(shape), style);
  commitAndRefresh(shape);
};

/** Sets the horizontal alignment of every paragraph in the shape's text. */
export const setShapeAlignment = (shape: SlideShapeData, align: ParagraphAlignment): void => {
  const token = alignToken(align, 'setShapeAlignment');
  applyAlignmentTokenToAllParagraphs(ensureTxBody(shape), token);
  commitAndRefresh(shape);
};

/**
 * Applies `format` to every run in the shape's text. Run-property
 * attributes not addressed by `format` are preserved, so partial
 * updates compose. Optional `range` selects UTF-16 offsets in `getShapeText`,
 * with an exclusive end. Paragraph separators and line breaks each count as one
 * character. Empty ranges do nothing; invalid or split-surrogate boundaries throw.
 * Partially selected fields become literal runs; fully selected fields stay fields.
 * Pass a zero-based `paragraphEnd` instead of `range` to update a paragraph's end mark
 * without rebuilding its runs or paragraph properties.
 * With `reset`, clears direct visual run properties before applying `format`,
 * restoring inherited fonts and appearance while keeping links and language.
 * Without either target, also clears text-body and paragraph run-format defaults.
 * Blank autoshapes receive a text body and paragraph-end formatting for future input.
 */
export const setShapeTextFormat = (
  shape: SlideShapeData,
  format: TextFormat,
  options?:
    | { range?: { start: number; end: number }; reset?: boolean; paragraphEnd?: never }
    | { paragraphEnd: number; reset?: boolean; range?: never },
): void => {
  if (shape[SHAPE_SNAPSHOT].kind !== 'shape') requireTxBody(shape);
  const existing = firstChildElement(shape[SHAPE_ELEMENT], NAME_TX_BODY);
  const body = existing ?? createTxBody();
  const slide = shape[SHAPE_SLIDE];
  const images = createImageEmbedder(
    slide[INTERNAL_PACKAGE],
    slide[SLIDE_PART_NAME],
    'setShapeTextFormat',
  );
  if (options?.paragraphEnd !== undefined)
    formatTextBodyParagraphEnd(body, options.paragraphEnd, format, options.reset, images);
  else if (options?.range) formatTextBodyRange(body, format, options.range, options.reset, images);
  else applyFormatToAllRuns(body, format, 'setShapeTextFormat', options?.reset, images);
  if (!existing) {
    if (options?.range) return;
    shape[SHAPE_ELEMENT].children.push(body);
  }
  commitAndRefresh(shape);
};

/**
 * Replaces the shape's text with explicitly structured paragraphs, each
 * carrying its own runs and per-run formats. `setShapeText` yields one run
 * per paragraph; use this when a paragraph mixes formats (a bold lead-in
 * followed by plain text, for example). Read back with
 * `getShapeParagraphElements`.
 * Pass `{ source, range? }` to copy existing paragraph XML, including fields,
 * run formatting, bullets and remapped relationships. The optional range uses
 * UTF-16 offsets with an exclusive end; omitted range copies all source text.
 * Pass an array of targets and `{ source, ranges }` to distribute ranges in one
 * batch. All ranges are read before any target changes, including when the source
 * is a target. Each target must have a corresponding range.
 * Pass `{ sources }` to concatenate complete paragraph sequences in order,
 * preserving fields, paragraph properties and relationships across slides.
 * A single target with `{ source, ranges }` concatenates those ranges in order.
 * Target body properties and list styles remain unchanged.
 */
export function setShapeParagraphs(
  shape: SlideShapeData,
  paragraphs:
    | ReadonlyArray<ParagraphSpec>
    | { source: SlideShapeData; range?: { start: number; end: number } }
    | { sources: ReadonlyArray<SlideShapeData> }
    | { source: SlideShapeData; ranges: ReadonlyArray<{ start: number; end: number }> },
): void;
export function setShapeParagraphs(
  shapes: ReadonlyArray<SlideShapeData>,
  paragraphs: { source: SlideShapeData; ranges: ReadonlyArray<{ start: number; end: number }> },
): void;
export function setShapeParagraphs(
  shape: SlideShapeData | ReadonlyArray<SlideShapeData>,
  paragraphs:
    | ReadonlyArray<ParagraphSpec>
    | { source: SlideShapeData; range?: { start: number; end: number } }
    | { sources: ReadonlyArray<SlideShapeData> }
    | { source: SlideShapeData; ranges: ReadonlyArray<{ start: number; end: number }> },
): void {
  if ('ranges' in paragraphs) {
    if (SHAPE_SLIDE in shape) {
      if (!paragraphs.ranges.length) throw new RangeError('paragraph ranges must not be empty');
      const target = requireTxBody(shape);
      const copied = elem(NAME_TX_BODY, {
        children: copyTextBodyRanges(requireTxBody(paragraphs.source), paragraphs.ranges).flat(),
      });
      copyShapeRelationships(
        paragraphs.source[SHAPE_SLIDE],
        shape[SHAPE_SLIDE],
        copied,
        'setShapeParagraphs',
      );
      replaceParagraphChildren(target, copied.children);
      commitAndRefresh(shape);
      return;
    }
    if (shape.length !== paragraphs.ranges.length)
      throw new RangeError('paragraph copy targets and ranges must have equal lengths');
    const targets = shape.map(requireTxBody);
    const copies = copyTextBodyRanges(requireTxBody(paragraphs.source), paragraphs.ranges);
    const copyRelationships = prepareShapeRelationshipCopy(paragraphs.source[SHAPE_SLIDE]);
    const groups = new Map<
      SlideShapeData[typeof SHAPE_SLIDE],
      { representative: SlideShapeData; xml: XmlElement }
    >();
    const copiedBodies = copies.map((children) => elem(NAME_TX_BODY, { children }));
    for (let index = 0; index < shape.length; index++) {
      const destination = shape[index]!;
      const slide = destination[SHAPE_SLIDE];
      let group = groups.get(slide);
      if (!group) {
        group = { representative: destination, xml: elem(NAME_TX_BODY) };
        groups.set(slide, group);
      }
      group.xml.children.push(copiedBodies[index]!);
    }
    for (const [slide, group] of groups) copyRelationships(slide, group.xml, 'setShapeParagraphs');
    for (let index = 0; index < shape.length; index++)
      replaceParagraphChildren(targets[index]!, copiedBodies[index]!.children);
    for (const group of groups.values()) commitAndRefresh(group.representative);
    return;
  }
  if (!(SHAPE_SLIDE in shape)) throw new TypeError('batch targets require paragraph ranges');
  const target = requireTxBody(shape);
  if ('sources' in paragraphs) {
    if (!paragraphs.sources.length) throw new RangeError('paragraph sources must not be empty');
    const groups = new Map<SlideShapeData[typeof SHAPE_SLIDE], XmlElement>();
    const copies = Array.from(paragraphs.sources, (source) => {
      const body = requireTxBody(source);
      const copied = elem(NAME_TX_BODY, {
        children: copyTextBodyRange(body, { start: 0, end: textBodyText(body).length }),
      });
      const slide = source[SHAPE_SLIDE];
      let group = groups.get(slide);
      if (!group) {
        group = elem(NAME_TX_BODY);
        groups.set(slide, group);
      }
      group.children.push(copied);
      return copied;
    });
    for (const [slide, copied] of groups)
      copyShapeRelationships(slide, shape[SHAPE_SLIDE], copied, 'setShapeParagraphs');
    replaceParagraphChildren(
      target,
      copies.flatMap((copy) => copy.children),
    );
  } else if ('source' in paragraphs) {
    const source = requireTxBody(paragraphs.source);
    const range = paragraphs.range ?? { start: 0, end: textBodyText(source).length };
    const copied = elem(NAME_TX_BODY, { children: copyTextBodyRange(source, range) });
    copyShapeRelationships(
      paragraphs.source[SHAPE_SLIDE],
      shape[SHAPE_SLIDE],
      copied,
      'setShapeParagraphs',
    );
    replaceParagraphChildren(target, copied.children);
  } else
    setTextBodyParagraphs(
      target,
      paragraphs,
      createImageEmbedder(
        shape[SHAPE_SLIDE][INTERNAL_PACKAGE],
        shape[SHAPE_SLIDE][SLIDE_PART_NAME],
        'setShapeParagraphs',
      ),
    );
  commitAndRefresh(shape);
}

function replaceParagraphChildren(target: XmlElement, paragraphs: XmlElement['children']): void {
  target.children = [
    ...target.children.filter(
      (child) =>
        !(
          child.kind === 'element' &&
          child.name.namespaceURI === NS.dml &&
          child.name.localName === 'p'
        ),
    ),
    ...paragraphs,
  ];
}
