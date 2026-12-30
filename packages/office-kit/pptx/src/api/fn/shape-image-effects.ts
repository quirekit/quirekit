import { readImageCrop } from './_image-crop.ts';
import { insertBlipEffect, readImageOpacity, writeImageOpacity } from './_image-opacity.ts';
import { readDrawingmlPercentage } from './_drawingml-percentage.ts';
import { asColor, type Color, buildColorElement } from '../../internal/drawingml/index.ts';
import {
  buildColorTransforms,
  type ColorTransform,
  readColorTransforms,
} from '../../internal/drawingml/color-transforms.ts';
// Picture opacity and cropping.
import { getSlides } from './slide-query.ts';

import { getPictureEmbedRId } from '../../internal/drawingml/index.ts';
import {
  type ImageFormat,
  detectImageFormat,
  partName,
  resolveTarget,
} from '../../internal/opc/index.ts';
import { REL_TYPES, type SlideLayoutType } from '../../internal/presentationml/index.ts';
import {
  NS,
  type XmlElement,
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
  SHAPE_IMAGE_OWNER,
  SLIDE_PART_NAME,
  SLIDE_SHAPES,
  type SlideData,
  type SlideShapeData,
} from '../_internal-symbols.ts';
import { commitAndRefresh } from './_helpers.ts';
import { getSlideLayoutPartName } from './layouts.ts';
import { getPresentationTheme, getSlideLayoutName, getSlideLayoutType } from './package.ts';
import {
  getShapeBounds,
  getShapeFlip,
  getSlideLayout,
  resolveDrawingColor,
  shapesOverlap,
} from './shapes.ts';
import { getSlideSize } from './features.ts';

/** A color used by a two-color image recolor, with optional DrawingML transforms. */
export type ImageRecolorColor =
  | Color
  | {
      readonly color: Color;
      readonly colorTransforms?: readonly ColorTransform[];
    };

/**
 * An image recolor operation from the reference desktop app. Threshold is expressed as a percent
 * (0..100), matching `getShapeImageBiLevelThreshold` and the reference desktop app's UI.
 */
export type ImageRecolor =
  | { readonly kind: 'none' }
  | { readonly kind: 'grayscale' }
  | { readonly kind: 'duotone'; readonly colors: readonly [ImageRecolorColor, ImageRecolorColor] }
  | { readonly kind: 'threshold'; readonly threshold: number }
  | { readonly kind: 'washout' };

// ---------------------------------------------------------------------------
// Picture opacity — `<a:alphaModFix>` inside the picture's `<a:blip>`.
//
// `amt` is ECMA-376's ST_PositiveFixedPercentage (0–100000, scale 1/1000
// of a percent). The reference desktop app defaults to fully opaque when the element
// is absent. Pass `null` to remove a prior `<a:alphaModFix>`.

/**
 * Returns the embedded image bytes for a picture shape, or `null`
 * when the shape isn't a picture or has no `r:embed` reference
 * (external images aren't followed).
 *
 * The returned `Uint8Array` is a live view into the package media
 * part — treat it as read-only; copy if you need an independent
 * buffer.
 */
export const getShapeImageBytes = (shape: SlideShapeData): Uint8Array | null => {
  if (shape[SHAPE_SNAPSHOT].kind !== 'picture') return null;
  const rEmbed = getPictureEmbedRId(shape[SHAPE_ELEMENT]);
  if (rEmbed === null) return null;
  const slide = shape[SHAPE_SLIDE];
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
 * `true` when the shape's text body carries any visible characters.
 * Tighter than checking `getShapeText(shape) !== ''` because it
 * doesn't allocate the concatenated string.
 */
export const hasShapeText = (shape: SlideShapeData): boolean => {
  const text = shape[SHAPE_SNAPSHOT].text;
  return typeof text === 'string' && text.length > 0;
};

/**
 * `true` when the shape carries an embedded image — either a
 * `<p:pic>` picture or a `<p:spPr>/<a:blipFill>` image fill on a
 * regular shape. External `r:link` references count too.
 */
export const hasShapeImage = (shape: SlideShapeData): boolean => {
  if (shape[SHAPE_SNAPSHOT].kind === 'picture') {
    return getPictureEmbedRId(shape[SHAPE_ELEMENT]) !== null;
  }
  const spPr = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'spPr', NS.pml));
  if (!spPr) return false;
  return firstChildElement(spPr, qname('a', 'blipFill', NS.dml)) !== null;
};

/**
 * Dense per-slide image count array. Counts every shape that
 * `hasShapeImage` matches on each slide. Rounds out the density-array
 * family alongside the chart, table, shape, text, and comment
 * counters.
 */
export const getPresentationImageCountsBySlide = (pres: PresentationData): ReadonlyArray<number> =>
  getSlides(pres).map((s) => s[SLIDE_SHAPES].filter((sh) => hasShapeImage(sh)).length);

/**
 * Returns every shape on the slide that is mirrored — horizontally
 * (`flipH`), vertically (`flipV`), or both.
 */
export const findFlippedShapes = (slide: SlideData): ReadonlyArray<SlideShapeData> =>
  slide[SLIDE_SHAPES].filter((s) => {
    const flip = getShapeFlip(s);
    return flip !== null && (flip.horizontal || flip.vertical);
  });

/**
 * Returns every unordered pair of shapes on the slide whose
 * bounding boxes overlap. Built on `shapesOverlap`. Pairs are
 * returned with `a` strictly preceding `b` in document order, and
 * each pair appears at most once.
 *
 * Useful for layout audits — "do any boxes collide on this slide?"
 * Shapes without `<a:xfrm>` bounds never overlap anything.
 */
export const findOverlappingShapePairs = (
  slide: SlideData,
): ReadonlyArray<readonly [SlideShapeData, SlideShapeData]> => {
  const shapes = slide[SLIDE_SHAPES];
  const out: (readonly [SlideShapeData, SlideShapeData])[] = [];
  for (let i = 0; i < shapes.length; i++) {
    for (let j = i + 1; j < shapes.length; j++) {
      if (shapesOverlap(shapes[i]!, shapes[j]!)) {
        out.push([shapes[i]!, shapes[j]!] as const);
      }
    }
  }
  return out;
};

/**
 * Returns every shape on the slide whose bounding box extends past
 * the slide canvas (`getSlideSize(pres)`). Useful audit helper for
 * catching shapes that the reference desktop app will silently render off-screen
 * or clip on export. Shapes without `<a:xfrm>` bounds are skipped.
 *
 * If the presentation has no slide-size declared, every positioned
 * shape is returned (caller can't audit against an absent canvas).
 */
export const findShapesOutsideCanvas = (
  slide: SlideData,
  pres: PresentationData,
): ReadonlyArray<SlideShapeData> => {
  const size = getSlideSize(pres);
  const out: SlideShapeData[] = [];
  for (const shape of slide[SLIDE_SHAPES]) {
    const b = getShapeBounds(shape);
    if (b === null) continue;
    if (size === null) {
      out.push(shape);
      continue;
    }
    if (b.x < 0 || b.y < 0 || b.x + b.w > size.width || b.y + b.h > size.height) {
      out.push(shape);
    }
  }
  return out;
};

/**
 * Every slide whose layout's `cSld@name` matches the given string.
 * Useful for batch operations on slides sharing a layout — for
 * example, restyling every "Title and Content" slide in a deck.
 *
 * Matching is exact (case-sensitive). Slides without a resolved
 * layout are skipped.
 */
export const findSlidesByLayoutName = (
  pres: PresentationData,
  layoutName: string | RegExp,
): ReadonlyArray<SlideData> => {
  const matches =
    typeof layoutName === 'string'
      ? (n: string) => n === layoutName
      : (n: string) => layoutName.test(n);
  const out: SlideData[] = [];
  for (const slide of getSlides(pres)) {
    const layout = getSlideLayout(slide);
    if (layout !== null && matches(getSlideLayoutName(layout))) out.push(slide);
  }
  return out;
};

/**
 * Every slide whose resolved layout part name equals `layoutPartName`
 * (e.g. `'/ppt/slideLayouts/slideLayout3.xml'`). Stable across
 * template-name collisions and locale renames — keyed on the actual
 * package path. Pair to `findSlidesByLayoutName` /
 * `findSlidesByLayoutType` for cases where the caller already has a
 * layout part name in hand (typical when iterating over a layouts
 * collection programmatically).
 */
export const findSlidesByLayoutPartName = (
  pres: PresentationData,
  layoutPartName: string,
): ReadonlyArray<SlideData> => {
  const out: SlideData[] = [];
  for (const slide of getSlides(pres)) {
    const layout = getSlideLayout(slide);
    if (layout !== null && getSlideLayoutPartName(layout) === layoutPartName) out.push(slide);
  }
  return out;
};

/**
 * Every slide whose layout `@type` (e.g. `'title'`, `'blank'`,
 * `'obj'`) matches. Sibling of `findSlidesByLayoutName`, but keyed
 * on the OOXML layout-type enum rather than the human-facing name —
 * stable across locales and template providers.
 */
export const findSlidesByLayoutType = (
  pres: PresentationData,
  layoutType: SlideLayoutType | string,
): ReadonlyArray<SlideData> => {
  const out: SlideData[] = [];
  for (const slide of getSlides(pres)) {
    const layout = getSlideLayout(slide);
    if (layout !== null && getSlideLayoutType(layout) === layoutType) out.push(slide);
  }
  return out;
};

/**
 * Returns the package part name (`/ppt/media/imageN.ext`) of
 * whichever image the shape carries — picture (`<p:pic>`) or
 * image-fill (`<a:blipFill>` nested under `<p:spPr>`). Returns
 * `null` when the shape has no embedded image, or the rel points
 * at an external `r:link` rather than an internal target.
 *
 * Useful for addressing the media part directly with
 * `setMediaPartBytes` or `readPackagePart`.
 */
/**
 * Returns the external URL of the picture when its `<a:blip>` carries an
 * `r:link` (external) relationship rather than an `r:embed`. Returns
 * `null` for embedded pictures, non-picture shapes, or when the
 * relationship doesn't resolve.
 *
 * The reference desktop app emits `r:link` when the user inserts via "Link to file"
 * instead of "Insert Picture". The bytes live outside the package, so
 * `getShapeImageBytes` can't render them — readers / preview tools
 * should fall back to this URL or a placeholder.
 */
/**
 * Returns `true` when the picture's `<a:blip>` carries `<a:grayscl/>`
 * — the reference desktop app's "Color > Grayscale" recolor preset. Renderers can
 * project this onto a CSS `filter: grayscale(100%)` or an SVG
 * `<feColorMatrix>` desaturation.
 */
export const isShapeImageGrayscale = (shape: SlideShapeData): boolean => {
  let blip: XmlElement | null = null;
  if (shape[SHAPE_SNAPSHOT].kind === 'picture') {
    const blipFill = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'blipFill', NS.pml));
    if (blipFill) blip = firstChildElement(blipFill, qname('a', 'blip', NS.dml));
  } else {
    const spPr = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'spPr', NS.pml));
    if (spPr) {
      const bf = firstChildElement(spPr, qname('a', 'blipFill', NS.dml));
      if (bf) blip = firstChildElement(bf, qname('a', 'blip', NS.dml));
    }
  }
  return blip !== null && firstChildElement(blip, qname('a', 'grayscl', NS.dml)) !== null;
};

/**
 * Returns the threshold of the picture's `<a:blip><a:biLevel thresh="…"/>`
 * effect — the reference desktop app's "Color > Black and White" preset. Threshold is
 * a percent (0..100); pixels brighter become white, darker become black.
 * Returns `null` when no biLevel transform is set.
 */
export const getShapeImageBiLevelThreshold = (shape: SlideShapeData): number | null => {
  let blip: XmlElement | null = null;
  if (shape[SHAPE_SNAPSHOT].kind === 'picture') {
    const blipFill = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'blipFill', NS.pml));
    if (blipFill) blip = firstChildElement(blipFill, qname('a', 'blip', NS.dml));
  } else {
    const spPr = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'spPr', NS.pml));
    if (spPr) {
      const bf = firstChildElement(spPr, qname('a', 'blipFill', NS.dml));
      if (bf) blip = firstChildElement(bf, qname('a', 'blip', NS.dml));
    }
  }
  if (!blip) return null;
  const biLevel = firstChildElement(blip, qname('a', 'biLevel', NS.dml));
  if (!biLevel) return null;
  const t = getAttrValue(biLevel, qname('', 'thresh', ''));
  if (t === null) return null;
  const fraction = readDrawingmlPercentage(t, Number.NaN);
  return Number.isFinite(fraction) ? fraction * 100 : null;
};

/**
 * Reads the picture's duotone color transform from `<a:blip><a:duotone>`.
 * The reference desktop app emits two `<a:srgbClr>` (or scheme color) children for a
 * two-color duotone effect — typical "Picture Tools › Recolor".
 * By default colors are resolved to RGB for rendering. Pass
 * `{ resolveColors: false }` to preserve authoring color models and
 * transforms for a read-edit-write cycle. Only sRGB and scheme colors can
 * retain their authoring model; other DrawingML models are returned as their
 * resolved base color with the original transforms. Returns `null` when no
 * duotone is set.
 */
export function getShapeImageDuotone(
  pres: PresentationData,
  shape: SlideShapeData,
): { firstColor: string | null; secondColor: string | null } | null;
export function getShapeImageDuotone(
  pres: PresentationData,
  shape: SlideShapeData,
  options: { readonly resolveColors: false },
): Extract<ImageRecolor, { kind: 'duotone' }> | null;
export function getShapeImageDuotone(
  pres: PresentationData,
  shape: SlideShapeData,
  options: { readonly resolveColors: true },
): { firstColor: string | null; secondColor: string | null } | null;
export function getShapeImageDuotone(
  pres: PresentationData,
  shape: SlideShapeData,
  options: { readonly resolveColors: boolean },
):
  | { firstColor: string | null; secondColor: string | null }
  | Extract<ImageRecolor, { kind: 'duotone' }>
  | null;
export function getShapeImageDuotone(
  pres: PresentationData,
  shape: SlideShapeData,
  options?: { readonly resolveColors?: boolean },
):
  | { firstColor: string | null; secondColor: string | null }
  | Extract<ImageRecolor, { kind: 'duotone' }>
  | null {
  let blip: XmlElement | null = null;
  if (shape[SHAPE_SNAPSHOT].kind === 'picture') {
    const blipFill = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'blipFill', NS.pml));
    if (blipFill) blip = firstChildElement(blipFill, qname('a', 'blip', NS.dml));
  } else {
    const spPr = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'spPr', NS.pml));
    if (spPr) {
      const bf = firstChildElement(spPr, qname('a', 'blipFill', NS.dml));
      if (bf) blip = firstChildElement(bf, qname('a', 'blip', NS.dml));
    }
  }
  if (!blip) return null;
  const duotone = firstChildElement(blip, qname('a', 'duotone', NS.dml));
  if (!duotone) return null;
  const theme = getPresentationTheme(pres);
  const colors: Array<string | null> = [];
  const rawColors: ImageRecolorColor[] = [];
  for (const c of duotone.children) {
    if (c.kind !== 'element' || c.name.namespaceURI !== NS.dml) continue;
    if (
      c.name.localName === 'srgbClr' ||
      c.name.localName === 'scrgbClr' ||
      c.name.localName === 'hslClr' ||
      c.name.localName === 'schemeClr' ||
      c.name.localName === 'sysClr' ||
      c.name.localName === 'prstClr'
    ) {
      if (options?.resolveColors === false) {
        const value = getAttrValue(c, qname('', 'val', ''));
        const raw =
          c.name.localName === 'schemeClr' && value
            ? asColor(`scheme:${value}`)
            : c.name.localName === 'srgbClr' && value
              ? asColor(`#${value}`)
              : null;
        const base = raw ?? asColor(resolveDrawingColor({ ...c, children: [] }, null) ?? '');
        if (base) {
          const transforms = readColorTransforms(c);
          rawColors.push(
            transforms.length === 0 ? base : { color: base, colorTransforms: transforms },
          );
        }
      } else {
        colors.push(resolveDrawingColor(c, theme));
      }
      if (colors.length === 2) break;
      if (rawColors.length === 2) break;
    }
  }
  if (options?.resolveColors === false)
    return rawColors.length === 2
      ? { kind: 'duotone', colors: [rawColors[0]!, rawColors[1]!] }
      : null;
  const resolved = {
    firstColor: colors[0] ?? null,
    secondColor: colors[1] ?? null,
  };
  return resolved;
}

export const getShapeImageLinkUrl = (shape: SlideShapeData): string | null => {
  const slide = shape[SHAPE_SLIDE];
  const rels = slide[INTERNAL_PACKAGE].getRels(slide[SLIDE_PART_NAME]);
  if (!rels) return null;
  // Find the blip element on either picture or shape-with-image-fill.
  let blip: XmlElement | null = null;
  if (shape[SHAPE_SNAPSHOT].kind === 'picture') {
    const blipFill = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'blipFill', NS.pml));
    if (blipFill) blip = firstChildElement(blipFill, qname('a', 'blip', NS.dml));
  } else {
    const spPr = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'spPr', NS.pml));
    if (spPr) {
      const bf = firstChildElement(spPr, qname('a', 'blipFill', NS.dml));
      if (bf) blip = firstChildElement(bf, qname('a', 'blip', NS.dml));
    }
  }
  if (!blip) return null;
  const rLink = getAttrValue(blip, qname('r', 'link', NS.officeDocRels));
  if (!rLink) return null;
  const rel = rels.items.find((r) => r.id === rLink);
  if (!rel || rel.targetMode !== 'External') return null;
  return rel.target;
};

export const getShapeImagePartName = (shape: SlideShapeData): string | null => {
  const slide = shape[SHAPE_SLIDE];
  const rels = slide[INTERNAL_PACKAGE].getRels(slide[SLIDE_PART_NAME]);
  if (!rels) return null;

  const resolve = (rEmbed: string | null): string | null => {
    if (rEmbed === null) return null;
    const rel = rels.items.find((r) => r.id === rEmbed);
    if (!rel || rel.targetMode === 'External') return null;
    const name = rel.target.startsWith('/')
      ? partName(rel.target)
      : resolveTarget(slide[SLIDE_PART_NAME], rel.target);
    return name;
  };

  // Picture shape: <p:pic><p:blipFill><a:blip r:embed="..."/>.
  if (shape[SHAPE_SNAPSHOT].kind === 'picture') {
    const rEmbed = getPictureEmbedRId(shape[SHAPE_ELEMENT]);
    return resolve(rEmbed);
  }

  // Other shapes with image fill: <p:spPr><a:blipFill><a:blip r:embed="..."/>.
  const spPr = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'spPr', NS.pml));
  if (!spPr) return null;
  const blipFill = firstChildElement(spPr, qname('a', 'blipFill', NS.dml));
  if (!blipFill) return null;
  const blip = firstChildElement(blipFill, qname('a', 'blip', NS.dml));
  if (!blip) return null;
  return resolve(getAttrValue(blip, qname('r', 'embed', NS.officeDocRels)));
};

/**
 * Returns the bytes of the image used as this shape's *fill*
 * (`<a:blipFill>` nested under `<p:spPr>`, as written by
 * `setShapeImageFill`). Distinct from `getShapeImageBytes`, which only
 * applies to `<p:pic>` picture shapes.
 *
 * Returns null if the shape has no image fill, the blip has no
 * `r:embed`, or the embed points at an external `r:link`.
 */
export const getShapeImageFillBytes = (shape: SlideShapeData): Uint8Array | null => {
  const spPr = firstChildElement(shape[SHAPE_ELEMENT], qname('p', 'spPr', NS.pml));
  if (!spPr) return null;
  const blipFill = firstChildElement(spPr, qname('a', 'blipFill', NS.dml));
  if (!blipFill) return null;
  const blip = firstChildElement(blipFill, qname('a', 'blip', NS.dml));
  if (!blip) return null;
  const rEmbed = getAttrValue(blip, qname('r', 'embed', NS.officeDocRels));
  if (rEmbed === null) return null;
  const slide = shape[SHAPE_SLIDE];
  const pkg = slide[INTERNAL_PACKAGE];
  // Relationship IDs are unique only within the part containing the blip.
  const owner = shape[SHAPE_IMAGE_OWNER] ?? slide[SLIDE_PART_NAME];
  const matches = pkg.getRels(owner)?.items.filter(r => r.id === rEmbed);
  const rel = matches?.[0];
  if (!rel || matches?.length !== 1 || rel.type !== REL_TYPES.image || rel.targetMode !== 'Internal') return null;
  const mediaName = rel.target.startsWith('/')
    ? partName(rel.target)
    : resolveTarget(owner, rel.target);
  const part = pkg.getPart(mediaName);
  return part?.data ?? null;
};

/**
 * Returns the image format token (`'png'`, `'jpeg'`, …) for whichever
 * image bytes the shape carries — picture (`<p:pic>`) or image-fill
 * (`<a:blipFill>` on `<p:spPr>`). Returns `null` if the shape has no
 * embedded image or the bytes don't match a recognized signature.
 */
export const getShapeImageFormat = (shape: SlideShapeData): ImageFormat | null => {
  const bytes = getShapeImageBytes(shape) ?? getShapeImageFillBytes(shape);
  if (bytes === null) return null;
  return detectImageFormat(bytes);
};

const getImageOpacityBlip = (shape: SlideShapeData): XmlElement | null => {
  const element = shape[SHAPE_ELEMENT];
  const spPr = firstChildElement(element, qname('p', 'spPr', NS.pml));
  const fill =
    shape[SHAPE_SNAPSHOT].kind === 'picture'
      ? firstChildElement(element, qname('p', 'blipFill', NS.pml))
      : spPr && firstChildElement(spPr, qname('a', 'blipFill', NS.dml));
  return fill ? firstChildElement(fill, qname('a', 'blip', NS.dml)) : null;
};

/** One of the reference desktop app's Artistic Effects ([MS-ODRAWXML] CT_PictureEffect, `a14:artistic*`). */
export type ImageArtisticEffect =
  | 'marker'
  | 'pencilGrayscale'
  | 'pencilSketch'
  | 'lineDrawing'
  | 'chalkSketch'
  | 'paintStrokes'
  | 'paintBrush'
  | 'glowDiffused'
  | 'blur'
  | 'lightScreen'
  | 'watercolorSponge'
  | 'filmGrain'
  | 'mosaicBubbles'
  | 'glass'
  | 'cement'
  | 'texturizer'
  | 'crisscrossEtching'
  | 'pastelsSmooth'
  | 'plasticWrap'
  | 'cutout'
  | 'photocopy'
  | 'glowEdges';

// The schema spells Mosaic Bubbles' element `artisticMosiaicBubbles`; every
// other element is `artistic` + the capitalized effect name.
const ARTISTIC_EFFECT_BY_ELEMENT: ReadonlyMap<string, ImageArtisticEffect> = new Map(
  (
    [
      'marker',
      'pencilGrayscale',
      'pencilSketch',
      'lineDrawing',
      'chalkSketch',
      'paintStrokes',
      'paintBrush',
      'glowDiffused',
      'blur',
      'lightScreen',
      'watercolorSponge',
      'filmGrain',
      'glass',
      'cement',
      'texturizer',
      'crisscrossEtching',
      'pastelsSmooth',
      'plasticWrap',
      'cutout',
      'photocopy',
      'glowEdges',
    ] as const
  )
    .map((effect): [string, ImageArtisticEffect] => [
      `artistic${effect[0]!.toUpperCase()}${effect.slice(1)}`,
      effect,
    ])
    .concat([['artisticMosiaicBubbles', 'mosaicBubbles']]),
);
// [MS-ODRAWXML] `imgProps`: the `a:blip` extension that records the original
// picture and the corrections / artistic effects that produced the embedded one.
const IMAGE_PROPERTIES_URI = '{BEBA8EAE-BF5A-486C-A8C5-ECC9F3942E4B}';

/**
 * Reads the Artistic Effect the reference desktop app applied to a picture or image fill, or
 * `null` when there is none.
 *
 * The reference desktop app stores the effect in the blip's `a14:imgProps` extension next to
 * a relationship to the original picture (JPEG XR). The embedded picture is
 * already the effect's result, so renderers draw it as is.
 */
export const getShapeImageArtisticEffect = (shape: SlideShapeData): ImageArtisticEffect | null => {
  const blip = getImageOpacityBlip(shape);
  const extensions = blip && firstChildElement(blip, qname('a', 'extLst', NS.dml));
  if (!extensions) return null;
  for (const ext of extensions.children) {
    if (ext.kind !== 'element' || ext.name.namespaceURI !== NS.dml || ext.name.localName !== 'ext')
      continue;
    // The URI is a GUID; the spec's own example writes it in another case.
    if (getAttrValue(ext, qname('', 'uri', ''))?.toUpperCase() !== IMAGE_PROPERTIES_URI) continue;
    const properties = firstChildElement(ext, qname('a14', 'imgProps', NS.a14));
    const layer = properties && firstChildElement(properties, qname('a14', 'imgLayer', NS.a14));
    for (const effect of layer?.children ?? []) {
      if (
        effect.kind !== 'element' ||
        effect.name.namespaceURI !== NS.a14 ||
        effect.name.localName !== 'imgEffect'
      )
        continue;
      for (const child of effect.children) {
        if (child.kind !== 'element' || child.name.namespaceURI !== NS.a14) continue;
        const artistic = ARTISTIC_EFFECT_BY_ELEMENT.get(child.name.localName);
        if (artistic) return artistic;
      }
    }
  }
  return null;
};

/**
 * Reads the picture or image fill's opacity (0–1 fraction). Returns `null` when no
 * `<a:alphaModFix>` is present (the reference desktop app treats absence as fully
 * opaque); returns `1` when an explicit alphaModFix sets full opacity.
 */
export const getShapeImageOpacity = (shape: SlideShapeData): number | null => {
  const blip = getImageOpacityBlip(shape);
  if (!blip) return null;
  return readImageOpacity(blip);
};

const cropImageFill = (shape: SlideShapeData): XmlElement | null => {
  const element = shape[SHAPE_ELEMENT];
  if (shape[SHAPE_SNAPSHOT].kind === 'picture') {
    return firstChildElement(element, qname('p', 'blipFill', NS.pml));
  }
  const spPr = firstChildElement(element, qname('p', 'spPr', NS.pml));
  return spPr ? firstChildElement(spPr, qname('a', 'blipFill', NS.dml)) : null;
};

/**
 * Reads a picture or image fill's crop fractions. Returns `null` when no
 * `<a:srcRect>` is present; otherwise returns a fully-populated object
 * with every side filled in (0 for omitted sides on disk).
 */
export const getShapeImageCrop = (shape: SlideShapeData): ImageCrop | null => {
  const blipFill = cropImageFill(shape);
  if (!blipFill) return null;
  return readImageCrop(blipFill);
};

// Brightness and contrast are two attributes of a SINGLE `<a:lum>` effect
// (CT_LuminanceEffect: `bright` / `contrast`, both ST_FixedPercentage ×100000).
// `<a:lumOff>` / `<a:lumMod>` are color-transform children — they are NOT in
// the CT_Blip effect choice, so emitting them under `<a:blip>` is schema-invalid.
// Both setters share the one element: writing one attribute preserves the
// other, and removing the last attribute drops the `<a:lum>` element entirely.
const NAME_LUM = qname('a', 'lum', NS.dml);

const requireImageBlip = (shape: SlideShapeData, fnName: string): XmlElement => {
  const blip = getImageOpacityBlip(shape);
  if (blip) return blip;
  throw new Error(`${fnName} requires a picture or a shape with an image fill`);
};

const setLumAttr = (blip: XmlElement, local: 'bright' | 'contrast', value: number | null): void => {
  let lum = firstChildElement(blip, NAME_LUM);
  if (lum) {
    lum.attrs = lum.attrs.filter(
      (a) => !(a.name.namespaceURI === '' && a.name.localName === local),
    );
  }
  if (value !== null && value !== 0) {
    if (!lum) {
      lum = elem(NAME_LUM);
      insertBlipEffect(blip, lum);
    }
    lum.attrs.push(attr(qname('', local, ''), String(Math.round(value * 100000))));
  }
  if (lum && lum.attrs.length === 0) {
    blip.children = blip.children.filter((c) => c !== lum);
  }
};

const getLumAttr = (shape: SlideShapeData, local: 'bright' | 'contrast'): number | null => {
  const blip = getImageOpacityBlip(shape);
  if (!blip) return null;
  const lum = firstChildElement(blip, NAME_LUM);
  if (!lum) return null;
  const v = getAttrValue(lum, qname('', local, ''));
  if (v === null) return null;
  const fraction = readDrawingmlPercentage(v, Number.NaN);
  return Number.isFinite(fraction) ? fraction : null;
};

/**
 * Adjusts a picture or image fill's brightness via `<a:blip><a:lum bright="…"/>`. The value
 * is a -1..1 fraction:
 *
 *   - `1`     → +100% brightness
 *   - `0` or `null` → no brightness change (the `bright` attribute is removed)
 *   - `-1`    → -100% brightness
 *
 * Brightness and contrast share the one `<a:lum>` element, so setting one keeps
 * the other. Throws for shapes without an image and on values outside [-1, 1].
 */
export const setShapeImageBrightness = (shape: SlideShapeData, value: number | null): void => {
  const blip = requireImageBlip(shape, 'setShapeImageBrightness');
  if (value !== null && value !== 0 && (!Number.isFinite(value) || value < -1 || value > 1)) {
    throw new RangeError(`brightness must be in [-1, 1], got ${value}`);
  }
  setLumAttr(blip, 'bright', value);
  commitAndRefresh(shape);
};

/**
 * Adjusts a picture or image fill's contrast via `<a:blip><a:lum contrast="…"/>`. The value
 * is a -1..1 fraction (ECMA-376 `ST_FixedPercentage`):
 *
 *   - `0` or `null` → no contrast change (the `contrast` attribute is removed)
 *   - `0.5`         → +50% contrast (boosted)
 *   - `-0.5`        → -50% contrast (washed out)
 *
 * Brightness and contrast share the one `<a:lum>` element, so setting one keeps
 * the other. Throws for shapes without an image and on values outside [-1, 1].
 */
export const setShapeImageContrast = (shape: SlideShapeData, value: number | null): void => {
  const blip = requireImageBlip(shape, 'setShapeImageContrast');
  if (value !== null && value !== 0 && (!Number.isFinite(value) || value < -1 || value > 1)) {
    throw new RangeError(`contrast must be in [-1, 1], got ${value}`);
  }
  setLumAttr(blip, 'contrast', value);
  commitAndRefresh(shape);
};

/**
 * Reads a picture or image fill's contrast (the `<a:lum contrast>` fraction in [-1, 1]).
 * Returns `null` when no contrast adjustment is present.
 */
export const getShapeImageContrast = (shape: SlideShapeData): number | null =>
  getLumAttr(shape, 'contrast');

/**
 * Reads a picture or image fill's brightness (the `<a:lum bright>` fraction in [-1, 1]).
 * Returns `null` when no brightness adjustment is present.
 */
export const getShapeImageBrightness = (shape: SlideShapeData): number | null =>
  getLumAttr(shape, 'bright');

// The reference desktop app's Video pane Reset clears these recolor/correction effects;
// its ribbon Reset also clears shape formatting, which this operation preserves.
const IMAGE_COLOR_EFFECT_NAMES = new Set(['grayscl', 'duotone', 'biLevel', 'lum']);

const removeImageColorEffects = (blip: XmlElement): void => {
  blip.children = blip.children.filter(
    (child) =>
      child.kind !== 'element' ||
      child.name.namespaceURI !== NS.dml ||
      !IMAGE_COLOR_EFFECT_NAMES.has(child.name.localName),
  );
};

/**
 * Clears the reference desktop app's image color corrections from a picture or image fill.
 * This removes grayscale (`grayscl`), duotone, bi-level recolor, and
 * brightness/contrast (`lum`) effects while preserving opacity, media
 * references, and all other known or extension effects.
 */
export const resetShapeImageColorEffects = (shape: SlideShapeData): void => {
  const blip = getImageOpacityBlip(shape);
  if (!blip) {
    throw new Error('resetShapeImageColorEffects requires a picture or a shape with an image fill');
  }
  removeImageColorEffects(blip);
  commitAndRefresh(shape);
};

const makeImageRecolorColor = (value: ImageRecolorColor): XmlElement => {
  const color =
    typeof value === 'string' ? buildColorElement(value) : buildColorElement(value.color);
  if (typeof value !== 'string' && value.colorTransforms !== undefined) {
    color.children = buildColorTransforms(value.colorTransforms);
  }
  return color;
};

/**
 * Applies an image recolor from the reference desktop app to a picture or image-filled shape.
 * `none` removes the recolor while preserving opacity, media references, and
 * unrelated DrawingML effects. Threshold is a percentage from 0 to 100.
 */
export const setShapeImageRecolor = (shape: SlideShapeData, recolor: ImageRecolor): void => {
  const blip = getImageOpacityBlip(shape);
  if (!blip)
    throw new Error('setShapeImageRecolor requires a picture or a shape with an image fill');

  if (recolor.kind === 'threshold') {
    if (!Number.isFinite(recolor.threshold) || recolor.threshold < 0 || recolor.threshold > 100) {
      throw new RangeError(`image recolor threshold must be in [0, 100], got ${recolor.threshold}`);
    }
  }

  // Build the replacement before touching the live tree. Invalid colors or
  // transforms must leave an existing correction intact.
  let replacement: XmlElement | null = null;
  if (recolor.kind === 'grayscale') {
    replacement = elem(qname('a', 'grayscl', NS.dml));
  } else if (recolor.kind === 'threshold') {
    replacement = elem(qname('a', 'biLevel', NS.dml), {
      attrs: [attr(qname('', 'thresh', ''), String(Math.round(recolor.threshold * 1000)))],
    });
  } else if (recolor.kind === 'duotone') {
    replacement = elem(qname('a', 'duotone', NS.dml), {
      children: recolor.colors.map(makeImageRecolorColor),
    });
  } else if (recolor.kind === 'washout') {
    // The reference desktop app's native Washout preset is a luminance correction, not a
    // duotone: bright=70000 and contrast=-70000 in the blip effect.
    replacement = elem(qname('a', 'lum', NS.dml), {
      attrs: [attr(qname('', 'bright', ''), '70000'), attr(qname('', 'contrast', ''), '-70000')],
    });
  }

  removeImageColorEffects(blip);
  if (replacement !== null) insertBlipEffect(blip, replacement);
  commitAndRefresh(shape);
};

/**
 * Sets picture or image-fill opacity (0–1; `1` is fully opaque).
 * Pass `null` to restore the reference desktop app's default opacity.
 * Rejects shapes without an image and values outside `[0, 1]` without changing them.
 */
export const setShapeImageOpacity = (shape: SlideShapeData, opacity: number | null): void => {
  const blip = getImageOpacityBlip(shape);
  if (!blip)
    throw new Error('setShapeImageOpacity requires a picture or a shape with an image fill');
  writeImageOpacity(blip, opacity);
  commitAndRefresh(shape);
};

// ---------------------------------------------------------------------------
// Picture cropping — `<a:srcRect>` inside the picture's `<p:blipFill>`.
//
// Percentages are fractions per side, converted to ECMA-376's signed
// `ST_Percentage` units (1/1000 of a percent, so 0.25 → "25000"). Pass
// `null` to remove an existing crop. Negative values are source outsets.

/** Crop a picture by fraction of each side. Omitted sides default to 0. */
export interface ImageCrop {
  readonly left?: number;
  readonly top?: number;
  readonly right?: number;
  readonly bottom?: number;
}

const NAME_SRC_RECT_FN = qname('a', 'srcRect', NS.dml);
const NAME_BLIP_FN = qname('a', 'blip', NS.dml);
const ATTR_CROP_L = qname('', 'l', '');
const ATTR_CROP_T = qname('', 't', '');
const ATTR_CROP_R = qname('', 'r', '');
const ATTR_CROP_B = qname('', 'b', '');

const MIN_CROP_PERCENTAGE = -2147483648;
const MAX_CROP_PERCENTAGE = 2147483647;

const fractionToST = (n: number | undefined): string | null => {
  if (n === undefined || n === 0) return null;
  const scaled = Math.round(n * 100000);
  if (!Number.isFinite(n) || scaled < MIN_CROP_PERCENTAGE || scaled > MAX_CROP_PERCENTAGE) {
    throw new RangeError(`crop fraction exceeds signed ST_Percentage bounds, got ${n}`);
  }
  return String(scaled);
};

/**
 * Sets (or clears) a `<a:srcRect>` on a picture or image-filled shape, cropping the
 * embedded image by the given fraction on each side. Pass `null` to
 * remove an existing crop.
 *
 * Fractions use the signed `ST_Percentage` range per side. `{ left: 0.25 }`
 * clips 25% off the left edge; negative values extend the source rectangle.
 * Stretch fills fit the remaining image to the frame;
 * tiled fills repeat the remaining image. The shape's geometry (`<a:xfrm>`) is unchanged.
 */
export const setShapeImageCrop = (shape: SlideShapeData, crop: ImageCrop | null): void => {
  const blipFill = cropImageFill(shape);
  if (!blipFill) throw new Error('setShapeImageCrop requires a picture or image-filled shape');

  // Validate all sides before touching the live tree, so a rejected edit
  // cannot erase a crop that a later successful edit would then save.
  const attrs: Array<ReturnType<typeof attr>> = [];
  if (crop !== null) {
    const l = fractionToST(crop.left);
    const t = fractionToST(crop.top);
    const r = fractionToST(crop.right);
    const b = fractionToST(crop.bottom);
    if (l !== null) attrs.push(attr(ATTR_CROP_L, l));
    if (t !== null) attrs.push(attr(ATTR_CROP_T, t));
    if (r !== null) attrs.push(attr(ATTR_CROP_R, r));
    if (b !== null) attrs.push(attr(ATTR_CROP_B, b));
  }

  blipFill.children = blipFill.children.filter(
    (c) =>
      !(c.kind === 'element' && c.name.namespaceURI === NS.dml && c.name.localName === 'srcRect'),
  );
  if (crop === null) {
    commitAndRefresh(shape);
    return;
  }

  // <a:srcRect> sits between <a:blip> and <a:stretch> per the schema.
  const srcRect = elem(NAME_SRC_RECT_FN, { attrs });
  const blipIdx = blipFill.children.findIndex(
    (c) => c.kind === 'element' && c.name.namespaceURI === NS.dml && c.name.localName === 'blip',
  );
  if (blipIdx === -1) {
    // No <a:blip>? Just prepend the srcRect.
    blipFill.children.unshift(srcRect);
  } else {
    blipFill.children.splice(blipIdx + 1, 0, srcRect);
  }
  commitAndRefresh(shape);
};

void NAME_BLIP_FN;
