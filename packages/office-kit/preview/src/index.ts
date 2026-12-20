// `@office-kit/pptx-preview` — browser-safe entry.
//
// Renders a @office-kit/pptx slide model to an SVG string. This module pulls in NO
// Node built-ins (no `node:fs`, no resvg, no fontkit), so it bundles for the
// browser. For Node rasterization to PNG/RGBA, import `@office-kit/pptx-preview/node`.
//
// `renderSlideToSvg` is the canonical preview entry. By default it lays text
// out with `<foreignObject>` (the browser measures + wraps), except custom-tab
// bodies, which use SVG positioning with browser font metrics. HTML text is
// invisible to headless rasterizers. Pass
// `{ textLayout: 'svg', measureText }` to get pure `<text>` output that resvg
// (or any SVG rasterizer) can paint — this is what the `/node` entry does.

export { renderSlideSvg as renderSlideToSvg } from './render-slide.ts';
export { renderTextEffectsSvg } from './render-slide.ts';
export { renderSlideLayoutSvg as renderSlideLayoutToSvg } from './render-slide.ts';

// Text-layout audit — overflow (はみ出し) and soft-wrap (段落ち) detection,
// measured with the same layout engine the preview renders with.
export { auditTextLayout } from './audit.ts';
export type { AuditTextLayoutOptions, TextAuditIssue } from './audit.ts';

export type {
  RenderSlideOptions,
  TextLayoutMode,
  TextMeasurer,
  FontSpec,
  MeasureResult,
} from './text-layout.ts';

// The substitute family names a custom `measureText` receives unless
// `resolveFamily` keeps another one, plus the default (heuristic) measurer and
// the family-substitution map. Exposed so a caller supplying their own
// measurer or `resolveFamily` can resolve the same families the emitter writes
// into the SVG.
export {
  substituteFamily,
  defaultMeasurer,
  SANS,
  SERIF,
  ARIAL,
  TIMES,
  MONO,
} from './text-layout.ts';

export { paragraphNumberLabels } from './paragraph-number-labels.ts';
export { decimalSeparatorOf } from './decimal-separator.ts';

export { resolveTextBodyRect, shapeTextRect } from './text-body-rect.ts';
export type { TextRectFractions } from './text-body-rect.ts';
export { textColumnsStyle, verticalTextStyle } from './text-body-style.ts';
export type { VerticalTextStyle } from './text-body-style.ts';
export { shapeAutoFitScale, shapeTextAnchorOffset } from './autofit.ts';
export type { ShapeAutoFitScaleOptions } from './autofit.ts';

export { textUnderlineStyle } from './text-underline-style.ts';

export { createPptxWarpProfile } from './warp/profile.ts';
export type { PptxWarpProfile } from './warp/types.ts';
export { warpShapes } from './warp/shapes.ts';
export { placeWarpedGlyphs } from './warp/glyphs.ts';
export { warpAdjust, withArc } from './warp/arcs.ts';
export { drawTextWarps, readTextWarp } from './warp/draw.ts';
export { runOpacity, themePalette } from './warp/style.ts';
export type { PptxPlacedGlyph, PptxWarpArea, PptxWarpGlyph, PptxWarpMeasure, PptxWarpRunStyle, PptxWarpShape } from './warp/types.ts';

export type { DrawingWarpInkSource as PptxWarpInkSource } from "@quirekit/drawing-geometry";
