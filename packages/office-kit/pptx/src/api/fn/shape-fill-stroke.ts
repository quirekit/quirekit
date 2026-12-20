// Shape mutation: geometry, fill, stroke.

import { readDash } from '../../internal/drawingml/dash.ts';
import type { Color } from '../../internal/drawingml/index.ts';
import { resolveDrawingColor } from './shape-color.ts';
import { readShapeStrokeLineElement } from './shape-read-paint.ts';
import {
  type ArrowOptions,
  type GradientFillOptions,
  type LineDash,
  type LineFill,
  type LineSketch,
  readStrokeSketch,
  setStrokeSketch,
  type PatternFillOptions,
  clearFill as clearFillImpl,
  clearStroke as clearStrokeImpl,
  setAdjustValues as writeAdjustValues,
  setFlip as writeFlip,
  setGradientFill,
  setPatternFill,
  setNoFill as setNoFillImpl,
  setNoStroke as setNoStrokeImpl,
  setPosition as writePosition,
  setRotation as writeRotation,
  setSize as writeSize,
  setSolidFill,
  setSolidStroke,
  setStrokeArrow,
  setStrokeCap,
  setStrokeCompound,
  setStrokeJoin,
  setStrokeDash,
  PATTERN_PRESETS,
  type PatternPreset,
} from '../../internal/drawingml/index.ts';
import type { Emu } from '../units.ts';
import { detectImageFormat, type ImageFormat } from '../../internal/opc/index.ts';
import type { PresetShape } from '../../internal/presentationml/shape-builder.ts';
import {
  NS,
  attr,
  elem,
  firstChildElement,
  getAttrValue,
  qname,
} from '../../internal/xml/index.ts';
import {
  INTERNAL_PACKAGE,
  type PresentationData,
  SHAPE_ELEMENT,
  SHAPE_SLIDE,
  SHAPE_SNAPSHOT,
  SLIDE_PART_NAME,
  type SlideShapeData,
} from '../_internal-symbols.ts';
import { commitAndRefresh, requireSpPr } from './_helpers.ts';
import { embedImagePart } from './_image-embed.ts';
import { getPresentationTheme } from './theme.ts';
// ---------------------------------------------------------------------------
// Shape mutation — geometry.

/**
 * Replace the preset or custom geometry of a shape, picture, or connector.
 * Picture geometry clips the image without modifying its bytes or crop.
 * Existing adjust guides are removed; use `setShapeAdjustValues` afterward
 * to customize the new preset. Position, size, fill, and effects are preserved.
 */
export const setShapePreset = (shape: SlideShapeData, preset: PresetShape): void => {
  const spPr = requireSpPr(shape);
  spPr.children = spPr.children.filter(
    (child) =>
      !(
        child.kind === 'element' &&
        child.name.namespaceURI === NS.dml &&
        ['prstGeom', 'custGeom'].includes(child.name.localName)
      ),
  );
  const transform = spPr.children.findIndex(
    (child) =>
      child.kind === 'element' &&
      child.name.namespaceURI === NS.dml &&
      child.name.localName === 'xfrm',
  );
  spPr.children.splice(
    transform + 1,
    0,
    elem(qname('a', 'prstGeom', NS.dml), {
      attrs: [attr(qname('', 'prst', ''), preset)],
      children: [elem(qname('a', 'avLst', NS.dml))],
    }),
  );
  commitAndRefresh(shape);
};

/** Sets the shape's position in EMU. Companion to `setShapeSize`. */
export const setShapePosition = (shape: SlideShapeData, x: Emu, y: Emu): void => {
  writePosition(shape[SHAPE_ELEMENT], shape[SHAPE_SNAPSHOT].kind, x, y);
  commitAndRefresh(shape);
};

/** Sets the shape's size in EMU. */
export const setShapeSize = (shape: SlideShapeData, w: Emu, h: Emu): void => {
  writeSize(shape[SHAPE_ELEMENT], shape[SHAPE_SNAPSHOT].kind, w, h);
  commitAndRefresh(shape);
};

/**
 * Sets the shape's rotation in degrees (positive clockwise). Values are
 * normalized into `[0, 360)`; pass `0` to clear an existing rotation.
 */
export const setShapeRotation = (shape: SlideShapeData, degrees: number): void => {
  writeRotation(shape[SHAPE_ELEMENT], shape[SHAPE_SNAPSHOT].kind, degrees);
  commitAndRefresh(shape);
};

/**
 * Sets the shape's preset-geometry adjust values (`<a:prstGeom><a:avLst>`),
 * replacing any guides already authored. Keys are ECMA-376 guide names and
 * values are the raw guide numbers (rounded to integers). The companion
 * reader is {@link getShapeAdjustValues}.
 *
 * The common use is the corner radius of the `roundRect` preset, whose `adj`
 * guide runs `0..50000` (thousandths of a percent of the shorter side;
 * `16667` ≈ the reference desktop app's default, `0` = square corners, `50000` = fully
 * rounded). For example, `setShapeAdjustValues(shape, { adj: 5000 })` gives a
 * subtle 5% rounding.
 *
 * Throws when the shape has no preset geometry (`<a:prstGeom>`) — a custom or
 * inherited geometry has no adjust list to author.
 */
export const setShapeAdjustValues = (
  shape: SlideShapeData,
  values: Readonly<Record<string, number>>,
): void => {
  if (!writeAdjustValues(shape[SHAPE_ELEMENT], values)) {
    throw new Error('setShapeAdjustValues: shape has no preset geometry (<a:prstGeom>)');
  }
  commitAndRefresh(shape);
};

/** Sets the shape's flip flags. Properties default to current state when omitted. */
export const setShapeFlip = (
  shape: SlideShapeData,
  options: { horizontal?: boolean; vertical?: boolean },
): void => {
  writeFlip(shape[SHAPE_ELEMENT], shape[SHAPE_SNAPSHOT].kind, options);
  commitAndRefresh(shape);
};

// ---------------------------------------------------------------------------
// Shape mutation — fill / stroke.

const clearBackgroundFill = (shape: SlideShapeData): void => {
  const element = shape[SHAPE_ELEMENT];
  element.attrs = element.attrs.filter(
    (a) => a.name.localName !== 'useBgFill' || a.name.namespaceURI !== '',
  );
};

/**
 * Paints a shape with the slide background at its position, covering objects
 * behind it. This is different from a transparent fill. Only ordinary shapes
 * support the PresentationML `useBgFill` attribute; other kinds throw.
 */
export const setShapeSlideBackgroundFill = (shape: SlideShapeData): void => {
  const element = shape[SHAPE_ELEMENT];
  if (element.name.namespaceURI !== NS.pml || element.name.localName !== 'sp') {
    throw new Error(
      'setShapeSlideBackgroundFill: only ordinary shapes support slide background fill',
    );
  }
  clearFillImpl(requireSpPr(shape));
  clearBackgroundFill(shape);
  element.attrs.push(attr(qname('', 'useBgFill', ''), '1'));
  commitAndRefresh(shape);
};

/**
 * Sets a solid fill. A color string replaces the fill; an options object edits
 * only supplied properties and preserves existing opacity when changing color.
 * Opacity ranges from 0 (transparent) to 1 (opaque). Opacity-only edits require
 * an existing solid fill and preserve its theme reference and color transforms.
 */
export const setShapeFill = (
  shape: SlideShapeData,
  color: Color | { color?: Color; opacity?: number },
): void => {
  setSolidFill(requireSpPr(shape), color);
  clearBackgroundFill(shape);
  commitAndRefresh(shape);
};

/**
 * Sets a linear gradient fill on the shape. Stops must lie in `[0, 1]`;
 * `angleDeg` defaults to `90` (top → bottom).
 *
 * Example: red → blue top-to-bottom:
 *
 *   setShapeGradientFill(shape, {
 *     stops: [{ offset: 0, color: '#FF0000' }, { offset: 1, color: '#0000FF' }],
 *     angleDeg: 90,
 *   });
 */
export const setShapeGradientFill = (shape: SlideShapeData, options: GradientFillOptions): void => {
  setGradientFill(requireSpPr(shape), options);
  clearBackgroundFill(shape);
  commitAndRefresh(shape);
};

/**
 * Sets a preset pattern fill on the shape (e.g. `pct50`, `dkUpDiag`).
 *
 * `foreground` is the pattern stroke color; `background` fills behind
 * the pattern. Both accept `#RRGGBB`, bare `RRGGBB`, or scheme tokens
 * (`accent1`, `bg1`, ...). Omitted settings preserve existing pattern XML,
 * including theme references and color transforms. A new pattern defaults to
 * `pct5`, foreground `accent1` and background `bg1`, as in the reference desktop app on Mac.
 */
export const setShapePatternFill = (
  shape: SlideShapeData,
  options: Partial<PatternFillOptions>,
): void => {
  setPatternFill(requireSpPr(shape), options);
  clearBackgroundFill(shape);
  commitAndRefresh(shape);
};

// The file's `prst` is untrusted text; narrowing it here is what lets the
// result be handed straight back to `setShapePatternFill`.
const isPatternPreset = (token: string | null): token is PatternPreset =>
  token !== null && (PATTERN_PRESETS as readonly string[]).includes(token);

/**
 * Reads back the pattern fill on a shape: returns the preset token
 * plus the foreground / background colors resolved against the theme.
 * With `preserveTheme`, untransformed scheme colors remain theme tokens.
 * Transformed colors still resolve to RGB to preserve their appearance.
 * Returns `null` when the shape has no `<a:pattFill>`.
 *
 * The preset is the literal `ST_PresetPatternVal` token from §20.1.10.49 —
 * e.g. `'pct50'`, `'dkUpDiag'`, `'cross'`, `'wave'`. Renderers can map it onto
 * an SVG `<pattern>` definition, and the result can be handed straight back to
 * `setShapePatternFill`. A missing or unrecognised `prst` reads as `'pct50'`,
 * which is what the reference desktop app paints when the attribute is absent.
 */
export const getShapePatternFill = (
  pres: PresentationData,
  shape: SlideShapeData,
  options: { readonly preserveTheme?: boolean } = {},
): { preset: PatternPreset; foreground: string; background: string } | null => {
  const spPr = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'spPr', NS.pml));
  if (!spPr) return null;
  const pattFill = firstChildElement(spPr, qname('a', 'pattFill', NS.dml));
  if (!pattFill) return null;
  const token = getAttrValue(pattFill, qname('', 'prst', ''));
  const preset: PatternPreset = isPatternPreset(token) ? token : 'pct50';
  const theme = getPresentationTheme(pres);
  const colorFrom = (parentName: string, fallback: string): string => {
    const parent = firstChildElement(pattFill, qname('a', parentName, NS.dml));
    if (!parent) return fallback;
    for (const c of parent.children) {
      if (c.kind !== 'element' || c.name.namespaceURI !== NS.dml) continue;
      if (
        options.preserveTheme &&
        c.name.localName === 'schemeClr' &&
        !c.children.some((child) => child.kind === 'element')
      ) {
        const token = getAttrValue(c, qname('', 'val', ''));
        if (token) return token;
      }
      const hex = resolveDrawingColor(c, theme);
      if (hex) return hex;
    }
    return fallback;
  };
  return {
    preset,
    foreground: colorFrom('fgClr', '#000000'),
    background: colorFrom('bgClr', '#FFFFFF'),
  };
};

/**
 * Sets a picture fill on the shape, embedding `bytes` as a new media
 * part and replacing any prior fill choice on the shape's `<p:spPr>`.
 *
 * The image stretches to fill the shape (`<a:stretch><a:fillRect/>`).
 * Format is detected from magic bytes; pass `options.format` to
 * override (useful for SVG or unusual extensions).
 *
 * With `options.svg`, `bytes` is the raster fallback and the SVG drawing is
 * kept beside it in the blip's `asvg:svgBlip` extension, the way the
 * reference desktop app stores SVG pictures; readers without SVG show the
 * raster.
 *
 * Throws if the format can't be detected and isn't provided explicitly,
 * or if the shape kind doesn't carry a `<p:spPr>` (e.g. groups).
 */
export const setShapeImageFill = (
  shape: SlideShapeData,
  bytes: Uint8Array,
  options: { format?: ImageFormat; svg?: Uint8Array } = {},
): void => {
  const format = options.format ?? detectImageFormat(bytes);
  if (format === null) {
    throw new Error(
      'setShapeImageFill: could not detect image format. Pass options.format explicitly.',
    );
  }
  if (options.svg && format === 'svg') {
    throw new Error('setShapeImageFill: the fallback for an SVG drawing must be a raster picture.');
  }
  const slide = shape[SHAPE_SLIDE];
  const newRId = embedImagePart(slide[INTERNAL_PACKAGE], slide[SLIDE_PART_NAME], bytes, format);
  const svgRId = options.svg
    ? embedImagePart(slide[INTERNAL_PACKAGE], slide[SLIDE_PART_NAME], options.svg, 'svg')
    : undefined;

  // Replace the shape's fill choice with <a:blipFill>.
  const spPr = requireSpPr(shape);
  const FILL_CHOICES = new Set([
    'noFill',
    'solidFill',
    'gradFill',
    'blipFill',
    'pattFill',
    'grpFill',
  ]);
  spPr.children = spPr.children.filter(
    (c) =>
      !(
        c.kind === 'element' &&
        c.name.namespaceURI === NS.dml &&
        FILL_CHOICES.has(c.name.localName)
      ),
  );
  const blipName = qname('a', 'blip', NS.dml);
  const stretchName = qname('a', 'stretch', NS.dml);
  const fillRectName = qname('a', 'fillRect', NS.dml);
  const blipFillName = qname('a', 'blipFill', NS.dml);
  const blip = elem(blipName, {
    attrs: [attr(qname('r', 'embed', NS.officeDocRels), newRId)],
    children: svgRId ? [svgBlipExtension(svgRId)] : [],
  });
  const stretch = elem(stretchName, { children: [elem(fillRectName)] });
  const blipFill = elem(blipFillName, { children: [blip, stretch] });
  // <a:blipFill> takes the same slot as <a:solidFill>; insert at the
  // current insertion index. We use the same heuristic as setSolidFill —
  // before <a:ln> / effectLst / scene3d / extLst.
  let insertAt = spPr.children.length;
  for (let i = 0; i < spPr.children.length; i++) {
    const c = spPr.children[i];
    if (c?.kind !== 'element' || c.name.namespaceURI !== NS.dml) continue;
    if (
      c.name.localName === 'ln' ||
      c.name.localName === 'effectLst' ||
      c.name.localName === 'effectDag' ||
      c.name.localName === 'scene3d' ||
      c.name.localName === 'sp3d' ||
      c.name.localName === 'extLst'
    ) {
      insertAt = i;
      break;
    }
  }
  spPr.children.splice(insertAt, 0, blipFill);
  clearBackgroundFill(shape);
  commitAndRefresh(shape);
};

/** Namespace of the SVG picture extension. */
const SVG_NS = 'http://schemas.microsoft.com/office/drawing/2016/SVG/main';
/** `<a:ext>` URI under which the reference desktop app keeps a picture's SVG drawing. */
const SVG_BLIP_EXT_URI = '{96DAC541-7B7A-43D3-8B79-37D633B846F1}';

/**
 * @param rId - Relationship of the SVG part.
 * @returns `<a:extLst>` holding the `asvg:svgBlip` that points at it.
 */
const svgBlipExtension = (rId: string) =>
  elem(qname('a', 'extLst', NS.dml), {
    children: [
      elem(qname('a', 'ext', NS.dml), {
        attrs: [attr(qname('', 'uri', ''), SVG_BLIP_EXT_URI)],
        children: [elem(qname('asvg', 'svgBlip', SVG_NS), { attrs: [attr(qname('r', 'embed', NS.officeDocRels), rId)] })],
      }),
    ],
  });

/** Sets `<a:noFill>` on the shape, leaving it transparent. */
export const setShapeNoFill = (shape: SlideShapeData): void => {
  setNoFillImpl(requireSpPr(shape));
  clearBackgroundFill(shape);
  commitAndRefresh(shape);
};

/**
 * Removes any fill choice from the shape; it then inherits its fill
 * from the layout / master placeholder it descends from.
 */
export const clearShapeFill = (shape: SlideShapeData): void => {
  clearFillImpl(requireSpPr(shape));
  clearBackgroundFill(shape);
  commitAndRefresh(shape);
};

/**
 * Updates outline color, width and/or opacity (0–1); omitted properties are
 * preserved. `fill: { kind: 'gradient', ... }` paints a gradient line instead
 * of `color` (the reference desktop app's Gradient line); it takes the same options as
 * `setShapeGradientFill` and is exclusive with `color` and `opacity`.
 */
export const setShapeStroke = (
  shape: SlideShapeData,
  options: { color?: Color; widthEmu?: number; opacity?: number; fill?: LineFill },
): void => {
  setSolidStroke(requireSpPr(shape), options);
  commitAndRefresh(shape);
};

/**
 * Sets the reference desktop app's Sketched style on the outline (`'curved'`, `'freehand'`
 * or `'scribble'`), or removes it with `null`. Stored as the 2021
 * `ask:lineSketchStyleProps` extension of `<a:ln>`, which older readers
 * ignore. A new sketch gets a seed derived from the shape id, so the same
 * deck always saves the same bytes.
 *
 * The reference desktop app writes the hand-drawn outline into the shape's geometry and keeps the
 * original beside the style; this library keeps the true geometry instead (and
 * restores it when editing a sketch the reference desktop app wrote), leaving the roughening to
 * the renderer.
 */
export const setShapeStrokeSketch = (shape: SlideShapeData, sketch: LineSketch | null): void => {
  setStrokeSketch(requireSpPr(shape), sketch, sketchSeed(shape));
  commitAndRefresh(shape);
};

// FNV-1a over the shape's slide part and id: stable across saves, distinct
// between shapes, and an `ST_LineSketchSeed` (xsd:unsignedInt).
const sketchSeed = (shape: SlideShapeData): number => {
  let hash = 0x811c9dc5;
  for (const char of `${shape[SHAPE_SLIDE][SLIDE_PART_NAME]}#${shape[SHAPE_SNAPSHOT].id}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};

/**
 * Reads the outline's sketched style, or `null` when it has none. Only the
 * shape's own `<a:ln>` is consulted.
 */
export const getShapeStrokeSketch = (shape: SlideShapeData): LineSketch | null => {
  const spPr = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'spPr', NS.pml));
  const ln = spPr && firstChildElement(spPr, qname('a', 'ln', NS.dml));
  return ln ? readStrokeSketch(ln) : null;
};

/** Sets an explicit "no outline" on the shape. */
export const setShapeNoStroke = (shape: SlideShapeData): void => {
  setNoStrokeImpl(requireSpPr(shape));
  commitAndRefresh(shape);
};

/**
 * @param shape - Shape or connector to inspect.
 * @param pres - Optional presentation for resolving the theme line first.
 * @returns A preset, alternating lengths in line widths, or null for an unspecified pattern.
 */
export const getShapeStrokePattern = (
  shape: SlideShapeData,
  pres?: PresentationData,
): LineDash | number[] | null => {
  const ln = pres
    ? readShapeStrokeLineElement(pres, shape)
    : (() => {
        const spPr = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'spPr', NS.pml));
        return spPr ? firstChildElement(spPr, qname('a', 'ln', NS.dml)) : null;
      })();
  return ln ? readDash(ln) : null;
};

/** @param shape - Shape or connector to inspect.
 * @param pres - Optional presentation for resolving the theme line first.
 * @returns Only a named preset. Use getShapeStrokePattern for custom lines. */
export const getShapeStrokeDash = (
  shape: SlideShapeData,
  pres?: PresentationData,
): LineDash | null => {
  const pattern = getShapeStrokePattern(shape, pres);
  return typeof pattern === 'string' ? pattern : null;
};

/**
 * Reads back the shape's arrowhead on one end of `<a:ln>`, or `null`
 * when no `<a:headEnd>` / `<a:tailEnd>` is present. When `pres` is supplied,
 * a direct partial line is overlaid on the shape's `lnRef` style.
 */
export const getShapeStrokeArrow = (
  shape: SlideShapeData,
  end: 'head' | 'tail',
  pres?: PresentationData,
): ArrowOptions | null => {
  const ln = pres
    ? readShapeStrokeLineElement(pres, shape)
    : (() => {
        const spPr = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'spPr', NS.pml));
        return spPr ? firstChildElement(spPr, qname('a', 'ln', NS.dml)) : null;
      })();
  if (!ln) return null;
  const arr = firstChildElement(ln, qname('a', end === 'head' ? 'headEnd' : 'tailEnd', NS.dml));
  if (!arr) return null;
  const type = getAttrValue(arr, qname('', 'type', ''));
  if (!type) return null;
  const width = getAttrValue(arr, qname('', 'w', ''));
  const length = getAttrValue(arr, qname('', 'len', ''));
  const result: {
    type: ArrowOptions['type'];
    width?: 'sm' | 'med' | 'lg';
    length?: 'sm' | 'med' | 'lg';
  } = {
    type: type as ArrowOptions['type'],
  };
  if (width === 'sm' || width === 'med' || width === 'lg') result.width = width;
  if (length === 'sm' || length === 'med' || length === 'lg') result.length = length;
  return result;
};

/**
 * Sets a custom outline (`<a:custDash>`) or a preset (`<a:prstDash>`).
 * Custom pairs alternate paint and gap lengths in multiples of the line width.
 * The named presets use ECMA-376's `ST_PresetLineDashVal` tokens:
 *
 *   `'solid'` | `'dot'` | `'dash'` | `'lgDash'` | `'dashDot'` |
 *   `'lgDashDot'` | `'lgDashDotDot'` | `'sysDash'` | `'sysDot'` |
 *   `'sysDashDot'` | `'sysDashDotDot'`
 *
 * Creates `<a:ln>` if absent. Pairs naturally with `setShapeStroke`:
 * users typically set a color + width first, then the dash.
 * @param shape - Shape or connector to style.
 * @param dash - One preset or positive dash and space pairs in line widths.
 */
export const setShapeStrokeDash = (shape: SlideShapeData, dash: LineDash | readonly number[]): void => {
  setStrokeDash(requireSpPr(shape), dash);
  commitAndRefresh(shape);
};

/**
 * Sets an arrowhead on one end of the shape's outline.
 *
 *   - `end: 'head'` writes `<a:headEnd>` (the start of the line).
 *   - `end: 'tail'` writes `<a:tailEnd>` (the end).
 *
 * Useful primarily on connector shapes added via `addSlideLine`.
 * `type: 'none'` clears the arrowhead.
 */
export const setShapeStrokeArrow = (
  shape: SlideShapeData,
  end: 'head' | 'tail',
  options: ArrowOptions,
): void => {
  setStrokeArrow(requireSpPr(shape), end, options);
  commitAndRefresh(shape);
};

/** Removes any outline override; the shape then inherits stroke from layout. */
export const clearShapeStroke = (shape: SlideShapeData): void => {
  clearStrokeImpl(requireSpPr(shape));
  commitAndRefresh(shape);
};

/**
 * Sets the line-cap style on the shape's outline (`<a:ln cap="…">`).
 *
 *   - `'rnd'`  — rounded ends.
 *   - `'sq'`   — square ends extending past the endpoint.
 *   - `'flat'` — square ends flush at the endpoint (the OOXML default).
 *
 * Pass `null` to clear the attribute so the cap inherits the default.
 * Creates `<a:ln>` if absent.
 */
export const setShapeStrokeCap = (
  shape: SlideShapeData,
  cap: 'rnd' | 'sq' | 'flat' | null,
): void => {
  setStrokeCap(requireSpPr(shape), cap);
  commitAndRefresh(shape);
};

/**
 * Sets the line-join style on the shape's outline. Picks one of the
 * three child-element variants of `<a:ln>`:
 *
 *   - `'round'` → `<a:round/>`
 *   - `'bevel'` → `<a:bevel/>`
 *   - `'miter'` → `<a:miter/>`
 *
 * Pass `null` to clear any prior join child so the shape inherits the
 * default. Creates `<a:ln>` if absent.
 */
export const setShapeStrokeJoin = (
  shape: SlideShapeData,
  join: 'round' | 'bevel' | 'miter' | null,
): void => {
  setStrokeJoin(requireSpPr(shape), join);
  commitAndRefresh(shape);
};

/**
 * Sets the compound-line style on the shape's outline
 * (`<a:ln cmpd="…">`) — single, double, triple, or thick/thin variants.
 * ECMA-376 §20.1.10.31 `ST_CompoundLine`. Pass `null` to clear the
 * attribute. Creates `<a:ln>` if absent.
 */
export const setShapeStrokeCompound = (
  shape: SlideShapeData,
  cmpd: 'sng' | 'dbl' | 'thickThin' | 'thinThick' | 'tri' | null,
): void => {
  setStrokeCompound(requireSpPr(shape), cmpd);
  commitAndRefresh(shape);
};
