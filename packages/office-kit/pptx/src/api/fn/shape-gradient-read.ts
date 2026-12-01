// Detailed gradient-fill reader.

import { getShapePlaceholderIdx, getShapePlaceholderType } from './shape-read-base.ts';
import { getSlideLayoutReadOnly } from './shape-slide-read.ts';
import { type ReadGradientFill, type ReadGradientStop } from '../../internal/drawingml/index.ts';
import { partName, resolveTarget } from '../../internal/opc/index.ts';
import { REL_TYPES, readShapeTreeFromCsldRoot } from '../../internal/presentationml/index.ts';
import {
  NS,
  type XmlElement,
  firstChildElement,
  getAttrValue,
  qname,
} from '../../internal/xml/index.ts';
import {
  INTERNAL_PACKAGE,
  LAYOUT_PART,
  LAYOUT_PART_NAME,
  type PresentationData,
  SHAPE_ELEMENT,
  SHAPE_SLIDE,
  type SlideShapeData,
} from '../_internal-symbols.ts';
import { parseReadOnlyXml } from './_helpers.ts';
import {
  colorTransformBrightness,
  readColorTransforms,
} from '../../internal/drawingml/color-transforms.ts';
import { getEffectiveColorMap } from './color-map.ts';
import { resolveDrawingColor, resolveDrawingColorOpacity } from './shape-color.ts';
import { resolveDrawingMLPresetColor } from '../../internal/drawingml/preset-colors.ts';
import { getPresentationTheme, type PresentationTheme } from './theme.ts';
import { getShapeStyleTheme, readShapeStyleFillElement } from './shape-style-read.ts';
import { containingGroupFillElement } from './shape-group-paint.ts';
// ---------------------------------------------------------------------------
// Detailed gradient-fill reader. Companion to `getShapeFill`, which
// only reports the discriminated `kind`. Returns the full stop list +
// angle when the shape carries a `<a:gradFill>` of its own, or
// `null` for solid / pattern / image / none / inherited fills.
//
// Useful for renderers (preview generators, PDF exporters) that need
// to reproduce the gradient instead of substituting a placeholder.

// CT_RelativeRect defaults omitted insets to zero. The reference desktop app on Mac omits
// right/bottom focus insets for the From Bottom Right Corner direction.
function readRelativeRect(element: XmlElement | null): ReadGradientFill['focus'] {
  if (!element) return undefined;
  const pct = (name: string): number => {
    const value = getAttrValue(element, qname('', name, ''));
    if (value === null) return 0;
    const number = Number.parseFloat(value);
    return Number.isFinite(number) ? number / (value.endsWith('%') ? 100 : 100000) : 0;
  };
  return { left: pct('l'), top: pct('t'), right: pct('r'), bottom: pct('b') };
}

export const NAME_A_GRAD_FILL = qname('a', 'gradFill', NS.dml);
export const NAME_A_GS_LST = qname('a', 'gsLst', NS.dml);
export const NAME_A_LIN = qname('a', 'lin', NS.dml);

export const readColorFromContainer = (parent: XmlElement): string | null => {
  for (const c of parent.children) {
    if (c.kind !== 'element' || c.name.namespaceURI !== NS.dml) continue;
    if (c.name.localName === 'srgbClr') {
      const val = getAttrValue(c, qname('', 'val', ''));
      if (val !== null) return `#${val.toUpperCase()}`;
    }
    if (c.name.localName === 'schemeClr') {
      const val = getAttrValue(c, qname('', 'val', ''));
      if (val !== null) return `scheme:${val}`;
    }
    if (c.name.localName === 'prstClr') {
      const val = getAttrValue(c, qname('', 'val', ''));
      if (val !== null) return resolveDrawingMLPresetColor(val);
    }
    if (c.name.localName === 'sysClr') {
      const last = getAttrValue(c, qname('', 'lastClr', ''));
      if (last !== null) return `#${last.toUpperCase()}`;
    }
    if (c.name.localName === 'scrgbClr' || c.name.localName === 'hslClr') {
      // The stop reader exposes the base color separately from transforms.
      // Strip transform children before using the shared model conversion so
      // parseGradFill can report those transforms exactly once below.
      return resolveDrawingColor({ ...c, children: [] }, null);
    }
  }
  return null;
};

// Parses one `<a:gradFill>` element into the stop list + direction.
// Shared by shape, background and placeholder-cascade readers.
/** @internal */
export const parseGradFill = (
  gradFill: XmlElement,
  context?: { theme: PresentationTheme | null; colorMap: Readonly<Record<string, string>> },
): ReadGradientFill | null => {
  const gsLst = firstChildElement(gradFill, NAME_A_GS_LST);
  if (!gsLst) return null;
  const stops: ReadGradientStop[] = [];
  for (const c of gsLst.children) {
    if (c.kind !== 'element' || c.name.namespaceURI !== NS.dml || c.name.localName !== 'gs') {
      continue;
    }
    const posRaw = getAttrValue(c, qname('', 'pos', ''));
    if (posRaw === null) continue;
    const pos = Number.parseInt(posRaw, 10);
    if (!Number.isFinite(pos)) continue;
    const color = readColorFromContainer(c);
    if (color === null) continue;
    const colorElement = c.children.find(
      (child) => child.kind === 'element' && child.name.namespaceURI === NS.dml,
    );
    const opacity =
      colorElement?.kind === 'element' ? resolveDrawingColorOpacity(colorElement) : null;
    const resolvedColor =
      context && colorElement?.kind === 'element'
        ? resolveDrawingColor(colorElement, context.theme, context.colorMap)
        : null;
    const transforms = colorElement?.kind === 'element' ? readColorTransforms(colorElement) : [];
    const brightness = colorTransformBrightness(transforms);
    const extraTransforms = transforms.some(
      (transform) =>
        ![
          'alpha',
          'alphaMod',
          'alphaOff',
          ...(brightness !== undefined ? ['lumMod', 'lumOff'] : []),
        ].includes(transform.kind),
    );
    stops.push({
      offset: pos / 100_000,
      color,
      ...(extraTransforms ? { colorTransforms: transforms } : {}),
      ...(opacity !== null ? { opacity } : {}),
      ...(brightness !== undefined ? { brightness } : {}),
      ...(resolvedColor !== null ? { resolvedColor } : {}),
    });
  }
  if (stops.length === 0) return null;
  // ECMA-376 §20.1.8.33: gradFill has either <a:lin> (linear) or <a:path>
  // (radial / rectangular / shape-following) as a child to describe the
  // direction. We surface both so renderers can faithfully reproduce
  // non-linear gradients.
  let angleDeg = 0;
  const lin = firstChildElement(gradFill, NAME_A_LIN);
  if (lin) {
    const angRaw = getAttrValue(lin, qname('', 'ang', ''));
    if (angRaw !== null) {
      const ang = Number.parseInt(angRaw, 10);
      if (Number.isFinite(ang)) angleDeg = ang / 60_000;
    }
  }
  const rotate = getAttrValue(gradFill, qname('', 'rotWithShape', ''));
  const scaled = lin ? getAttrValue(lin, qname('', 'scaled', '')) : null;
  const tileRect = readRelativeRect(firstChildElement(gradFill, qname('a', 'tileRect', NS.dml)));
  const direction = {
    ...(tileRect ? { tileRect } : {}),
    ...(rotate !== null ? { rotateWithShape: rotate !== '0' && rotate !== 'false' } : {}),
    ...(scaled !== null ? { scaled: scaled !== '0' && scaled !== 'false' } : {}),
  };
  const pathEl = firstChildElement(gradFill, qname('a', 'path', NS.dml));
  if (pathEl) {
    const p = getAttrValue(pathEl, qname('', 'path', ''));
    const pathVal: 'circle' | 'rect' | 'shape' | null =
      p === 'circle' || p === 'rect' || p === 'shape' ? p : null;
    if (pathVal) {
      const focus = readRelativeRect(firstChildElement(pathEl, qname('a', 'fillToRect', NS.dml)));
      return { stops, angleDeg, ...direction, path: pathVal, ...(focus ? { focus } : {}) };
    }
  }
  return { stops, angleDeg, ...direction };
};

/**
 * `undefined` means no usable style reference; `null` means an explicit
 * non-gradient style that masks placeholder inheritance.
 */
const readStyleMatrixGradient = (
  pres: PresentationData,
  shape: SlideShapeData,
): ReadGradientFill | null | undefined => {
  const resolved = readShapeStyleFillElement(pres, shape);
  if (!resolved) return undefined;
  if (resolved.name.localName !== 'gradFill') return null;
  const { theme } = getShapeStyleTheme(pres, shape);
  return parseGradFill(resolved, {
    theme,
    colorMap: getEffectiveColorMap(shape[SHAPE_SLIDE]),
  });
};

const readGroupGradient = (
  pres: PresentationData,
  shape: SlideShapeData,
): ReadGradientFill | null => {
  const gradFill = containingGroupFillElement(shape);
  if (!gradFill || gradFill.name.localName !== 'gradFill') return null;
  const { theme } = getShapeStyleTheme(pres, shape);
  return parseGradFill(gradFill, {
    theme,
    colorMap: getEffectiveColorMap(shape[SHAPE_SLIDE]),
  });
};

/**
 * Returns the full gradient definition (`stops` + `angleDeg`) when the
 * shape's `<p:spPr>` carries an `<a:gradFill>`. Returns `null` for any
 * other fill kind, including `inherit` — the function does not walk the
 * layout / master cascade. Use `getShapeGradientFillEffective` for that.
 */
export const getShapeGradientFill = (shape: SlideShapeData): ReadGradientFill | null => {
  const spPr = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'spPr', NS.pml));
  if (!spPr) return null;
  const gradFill = firstChildElement(spPr, NAME_A_GRAD_FILL);
  if (!gradFill) return null;
  return parseGradFill(gradFill);
};

/**
 * Same as `getShapeGradientFill` but walks the layout → master
 * placeholder cascade when the shape carries no explicit fill choice.
 * Stop `resolvedColor` values include the theme, color map, and color transforms.
 * Returns the first gradient in the placeholder cascade, or `null` when an
 * explicit non-gradient fill masks the cascade or no layer defines one.
 *
 * Resolves literal gradients on the shape or its placeholder ancestors, and
 * the shape's own theme style-matrix fill reference. Style references on
 * placeholder ancestors are not resolved.
 */
export const getShapeGradientFillEffective = (
  pres: PresentationData,
  shape: SlideShapeData,
): ReadGradientFill | null => {
  // `undefined` means that this layer has no literal fill choice and the
  // cascade may continue. `null` means that the layer has an explicit
  // non-gradient (or malformed gradient) choice, which must mask ancestors.
  const readGradFromSpPr = (el: XmlElement): ReadGradientFill | null | undefined => {
    const background = getAttrValue(el, qname('', 'useBgFill', ''))?.trim();
    if (background === '1' || background === 'true') return null;
    const spPr = firstChildElement(el, qname('p', 'spPr', NS.pml));
    if (!spPr) return undefined;
    const fillChoice = spPr.children.find(
      (child) =>
        child.kind === 'element' &&
        child.name.namespaceURI === NS.dml &&
        ['noFill', 'solidFill', 'gradFill', 'pattFill', 'blipFill', 'grpFill'].includes(
          child.name.localName,
        ),
    );
    if (!fillChoice || fillChoice.kind !== 'element') return undefined;
    if (fillChoice.name.localName === 'grpFill')
      return el === shape[SHAPE_ELEMENT] ? readGroupGradient(pres, shape) : null;
    if (fillChoice.name.localName !== 'gradFill') return null;
    const gradFill = fillChoice;
    return parseGradFill(gradFill, {
      theme: getPresentationTheme(pres),
      colorMap: getEffectiveColorMap(shape[SHAPE_SLIDE]),
    });
  };
  const own = readGradFromSpPr(shape[SHAPE_ELEMENT]);
  if (own !== undefined) return own;

  // A fillRef is the shape's own default and therefore precedes the
  // placeholder layout/master cascade. An explicit style-matrix noFill or
  // non-gradient fill also masks inherited gradients.
  const style = readStyleMatrixGradient(pres, shape);
  if (style !== undefined) return style;

  const phIdx = getShapePlaceholderIdx(shape);
  const phType = getShapePlaceholderType(shape);
  if (phIdx === null && phType === null) return null;

  const layout = getSlideLayoutReadOnly(shape[SHAPE_SLIDE]);
  if (!layout) return null;

  const findPh = (
    shapes: ReadonlyArray<{
      placeholderIdx: number | null;
      placeholderType: string | null;
      element: XmlElement;
    }>,
  ): XmlElement | null => {
    let match = phIdx !== null ? shapes.find((s) => s.placeholderIdx === phIdx) : undefined;
    if (!match && phType !== null) match = shapes.find((s) => s.placeholderType === phType);
    return match?.element ?? null;
  };

  const layoutPh = findPh(layout[LAYOUT_PART].shapes);
  if (layoutPh) {
    const g = readGradFromSpPr(layoutPh);
    if (g !== undefined) return g;
  }

  const pkg = pres[INTERNAL_PACKAGE];
  const layoutPartName = partName(layout[LAYOUT_PART_NAME]);
  const layoutRels = pkg.getRels(layoutPartName);
  if (!layoutRels) return null;
  const masterRel = layoutRels.items.find((r) => r.type === REL_TYPES.slideMaster);
  if (!masterRel) return null;
  const masterPart = pkg.getPart(resolveTarget(layoutPartName, masterRel.target));
  if (!masterPart) return null;
  const masterRoot = parseReadOnlyXml(masterPart.data).root;
  const { shapes: masterShapes } = readShapeTreeFromCsldRoot(masterRoot, 'sldMaster');
  const masterPh = findPh(masterShapes);
  if (masterPh) {
    const g = readGradFromSpPr(masterPh);
    if (g !== undefined) return g;
  }
  return null;
};
