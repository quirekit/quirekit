// Pure-SVG text layout engine for the preview renderer.
//
// The playground's default text path lays text out with <foreignObject> + HTML
// and lets the browser wrap/position it. That cannot be rasterized without a
// browser, so the fidelity harness (and any future Node renderer) needs text as
// real SVG <text>/<tspan>. This module does that layout itself: measure runs,
// wrap to the inner box, position lines on their baselines, and emit SVG.
//
// It is PURE — no @office-kit/pptx, no Node, no browser globals — so it runs in the
// SvelteKit bundle, in the Node harness, and in unit tests. The caller injects
// a `TextMeasurer`; in the browser that can wrap `ctx.measureText`, in Node it
// wraps fontkit (see site/fidelity/measure.ts). All geometry is in CSS px.

import { safeLinkHref } from './link-href.ts';
import { DEFAULT_SINGLE_LINE, singleLineFactor } from './single-line.ts';

// ---------------------------------------------------------------------------
// Public injection contract.

/** What a measurer needs to size one run. Pixels at 96 DPI; the caller has
 *  already applied EMU→px, pt→px and the autofit fontScale. `family` is a
 *  single family name, not a CSS list: what `RenderSlideOptions.resolveFamily`
 *  returned, by default a bundled substitute (see `substituteFamily`). The
 *  text audit passes the authored name instead. */
export interface FontSpec {
  readonly family: string;
  readonly sizePx: number;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly letterSpacingPx: number;
  /** Whether the font's OpenType kerning pairs are active for this run. */
  readonly kerning?: boolean;
}

/** Advance width of `text` in px, plus optional vertical metrics. A real
 *  measurer returns ascent/descent/lineGap so line height matches the font;
 *  the heuristic returns width only and the engine falls back to a ratio. */
export interface MeasureResult {
  readonly widthPx: number;
  readonly ascentPx?: number;
  readonly descentPx?: number;
  readonly lineGapPx?: number;
  /** Ink bounds of the measured glyphs, relative to the baseline. These are
   * signed distances, separate from font line metrics, and optional because heuristic
   * measurers cannot determine them. */
  readonly inkAscentPx?: number;
  readonly inkDescentPx?: number;
  /** True when the width is an estimate rather than a glyph measurement —
   *  the heuristic measurer always, the fontkit measurer when the resolved
   *  font lacks a glyph and per-character ratios filled the gap. The audit
   *  API surfaces this so borderline verdicts can be treated as advisory. */
  readonly approximate?: boolean;
}

export type TextMeasurer = (text: string, spec: FontSpec) => MeasureResult;

export type TextLayoutMode = 'foreignObject' | 'svg';

export interface RenderSlideOptions {
  /** Measurer used by the pure-SVG text path. Custom tabs in browser mode
   *  use canvas font metrics, falling back to this measurer outside a browser. */
  readonly measureText?: TextMeasurer;
  /** Which text path to use. Defaults to 'foreignObject' (the browser path).
   *  Bodies with custom tab stops or equations use SVG positioning in either
   *  mode, since CSS cannot represent tab alignment and only the SVG engine
   *  lays out equations. The harness opts into 'svg'. */
  readonly textLayout?: TextLayoutMode;
  /** Finish WordArt in the same pass when the host does not run editor post-processing. */
  readonly wordArt?: boolean;
  /** Optional per-frame measurements of WordArt endpoints in a known producer. */
  readonly wordArtProfile?: import("./warp/types.ts").PptxWarpProfile;
  /** Host-provided outlines for the clusters of envelope-shaped WordArt. */
  readonly wordArtOutline?: import("@quirekit/drawing-geometry").DrawingWarpInkSource;
  /** `false` paints only the slide's own shapes on a transparent surface:
   *  no background fill and no master or layout graphics. Defaults to `true`. */
  readonly background?: boolean;
  /** Maps an authored font name (a run's font, a bullet font, or the theme
   *  face; `null` when none applies) to the family written to the SVG's
   *  `<text font-family>` and handed to `measureText`. Return one family name,
   *  unquoted; the renderer quotes it in the SVG when CSS requires that. Only consulted when
   *  `textLayout` is `'svg'`; the foreignObject path writes the authored name
   *  into a CSS font stack itself. Defaults to `substituteFamily`, which maps
   *  every family to one of the bundled metric-compatible substitutes. Keep a
   *  family only when the SVG's viewer can load it (for example through an
   *  `@font-face` rule the host embeds), and pair it with a `measureText` that
   *  knows its metrics so line breaks match the glyphs. */
  readonly resolveFamily?: (family: string | null) => string;
  /** Family written for East Asian characters (kana, kanji, Hangul, and CJK
   *  and full-width punctuation) with `textLayout: 'svg'`, split from the
   *  run's Latin text the way presentation apps switch to a run's East Asian
   *  font. Unset keeps them in the run's family and leaves the face to the
   *  rasterizer's fallback; resvg's fallback ignores the weight, so bold
   *  Japanese text there paints with whichever face it finds first. Name a
   *  family the rasterizer has loaded in the weights the deck uses. The
   *  `/node` entry sets it from the first `fontFiles` face that covers kana. */
  readonly eastAsianFamily?: string;
}

// ---------------------------------------------------------------------------
// Font substitution. resvg matches a <text font-family> against the *internal*
// family name in the loaded TTF. We bundle metric-compatible open substitutes
// (the same ones LibreOffice renders with), so we must emit and measure under
// the substitute's exact internal name — "Liberation Sans" with a space, not
// "LiberationSans". This map is the single source of truth shared by the SVG
// emitter and the Node measurer (site/fidelity/measure.ts).

export const SANS = 'Carlito'; // Calibri / Aptos / generic sans substitute
export const SERIF = 'Caladea'; // Cambria substitute
export const ARIAL = 'Liberation Sans';
export const TIMES = 'Liberation Serif';
export const MONO = 'Liberation Mono';

export const substituteFamily = (family: string | null | undefined): string => {
  if (!family) return SANS;
  const f = family.trim().toLowerCase();
  if (f.startsWith('calibri') || f.startsWith('aptos')) return SANS;
  // Caladea has no Greek or most math operators; Cambria Math's equations need both.
  if (f === 'cambria math') return TIMES;
  if (f.startsWith('cambria')) return SERIF;
  if (f === 'arial' || f === 'helvetica' || f === 'helvetica neue' || f.startsWith('arial '))
    return ARIAL;
  if (f === 'times new roman' || f === 'times' || f.startsWith('times ')) return TIMES;
  if (f === 'courier new' || f === 'courier' || f === 'consolas' || f.startsWith('courier '))
    return MONO;
  // Unknown family → generic sans substitute, matching DEFAULT_FONT's Calibri
  // lead and LibreOffice's behavior when the named face is unavailable.
  return SANS;
};

// CJK detection — lifted from render-slide.ts so the heuristic measurer
// matches today's autofit estimate exactly. Exported for the fontkit
// measurer's missing-glyph fallback, which must estimate with the same ratios.
export const isCjk = (cp: number): boolean =>
  (cp >= 0x3040 && cp <= 0x309f) ||
  (cp >= 0x30a0 && cp <= 0x30ff) ||
  (cp >= 0x4e00 && cp <= 0x9fff) ||
  (cp >= 0xac00 && cp <= 0xd7af);

// Mean glyph width as a fraction of size for a typical sans-serif — the same
// 0.55 the reference desktop app's autofit estimator uses. Used by the heuristic measurer
// and by the fontkit measurer's missing-glyph fallback.
export const AVG_GLYPH_W_RATIO = 0.55;

export const defaultMeasurer: TextMeasurer = (text, spec) => {
  let w = 0;
  for (const ch of text) {
    const ratio = isCjk(ch.codePointAt(0) ?? 0) ? 1 : AVG_GLYPH_W_RATIO;
    w += spec.sizePx * ratio;
  }
  const n = [...text].length;
  if (n > 1) w += spec.letterSpacingPx * (n - 1); // tracking applies between glyphs
  return { widthPx: w };
};

// Vertical-metric fallback when the measurer returns width only. Calibri /
// Carlito sit near ascent 0.9em / descent 0.22em / gap 0.08em including the
// internal leading. The scored harness path always supplies real metrics, so
// this only drives the browser heuristic preview.
const FALLBACK_ASCENT = 0.9;
const FALLBACK_DESCENT = 0.22;
const FALLBACK_LINEGAP = 0.08;

// First-baseline leading calibration — see the use site. LibreOffice and the reference desktop app
// place the first baseline a fraction of a line's (ascent+descent) BELOW the
// win-metric line box top (frameY + winAscent), independent of vertical anchor.
// Fitted to ground truth as ≈0.036; verified against center/bottom anchoring
// and against top-anchored titles (a top-anchored title sits ~0.036·(a+d) — for
// a 40pt face ~3px — too high without it).
const BASELINE_LEADING_DROP = 0.036;

// The whole text layer paints ≈1px right of LibreOffice's pdftoppm raster at
// 1280px — a constant disagreement about where the glyph origin lands on the
// pixel grid between resvg and pdftoppm (every sample's fg-SSIM-vs-shift
// optimum sits at dx=−1, independent of font or anchor). Nudging emitted x
// coordinates compensates; sub-pixel so it is invisible at any zoom.
const GRID_NUDGE_X = -0.75;
const EMU_PER_PX = 9525;
type EffectIdKind = 'reflection' | 'outer-shadow' | 'glow' | 'inner-shadow' | 'bevel';
let reflectionNamespace = 0;

// ---------------------------------------------------------------------------
// Engine input model. render-slide.ts resolves the OOXML cascade and hands the
// engine this already-normalized, px-native structure.

export type UnderlineStyle =
  | 'none'
  | 'words'
  | 'sng'
  | 'dbl'
  | 'heavy'
  | 'dotted'
  | 'dottedHeavy'
  | 'dash'
  | 'dashHeavy'
  | 'dashLong'
  | 'dashLongHeavy'
  | 'dotDash'
  | 'dotDashHeavy'
  | 'dotDotDash'
  | 'dotDotDashHeavy'
  | 'wavy'
  | 'wavyHeavy'
  | 'wavyDbl';

export interface PieceInput {
  readonly text: string;
  readonly family: string; // what SvgTextArgs.resolveFamily returned
  /** `family` as written to `font-family` when that differs (a quoted name). */
  readonly cssFamily?: string;
  readonly sizePx: number; // post-autofit
  readonly bold: boolean;
  readonly italic: boolean;
  readonly letterSpacingPx: number;
  readonly kerning?: boolean;
  readonly fillHex: string;
  /** Non-solid glyph fill; `fillHex` stays the solid fallback. */
  readonly fillPaint?: TextFillPaint;
  readonly highlightHex?: string;
  /** Character outline (`<a:rPr><a:ln>`), painted behind the glyph fill. */
  readonly outlineHex?: string;
  /** Gradient outline paint; `outlineHex` stays the solid fallback. */
  readonly outlinePaint?: TextFillPaint;
  readonly outlineWidthPx?: number;
  /** DrawingML `ST_TextUnderlineType`; wavy variants use explicit SVG paths. */
  readonly underline: UnderlineStyle;
  /** Resolved DrawingML underline color; omitted means the glyph color. */
  readonly underlineHex?: string;
  readonly strike: boolean | 'double';
  readonly baseline: number; // Offset as a fraction of the authored font size.
  /** Lowercase source letters rendered as reduced-size capitals for small caps. */
  readonly smallCaps?: boolean;
  readonly href: string | null;
  readonly hrefTip?: string;
  readonly isBreak: boolean; // <a:br>
  /** Character-level DrawingML outer shadow, rendered as a glyph-only SVG layer. */
  readonly shadow?: TextShadowInput;
  /** Character-level DrawingML glow, rendered as a glyph-only SVG layer. */
  readonly glow?: TextGlowInput;
  readonly innerShadow?: TextInnerShadowInput;
  /** Character-level DrawingML reflection. The duplicate glyph is emitted
   * from the same laid-out group so mixed runs and wrapping keep their exact
   * positions. */
  readonly reflection?: TextReflectionInput;
  /** Text-body bevel (`<a:bodyPr><a:sp3d><a:bevelT>`), shaded over the glyph fill. */
  readonly bevel?: TextBevelInput;
  /** The character decimal tab stops align on in this run; `.` when omitted. */
  readonly decimalSeparator?: string;
  /**
   * An atomic inline object (an equation) laid out like one unbreakable word.
   * `text` then only stands in for it in line text; the box draws itself.
   */
  readonly inlineBox?: InlineBox;
  /** Fonts the run's lines take their single line height from (see single-line.ts). */
  readonly lineFamilies?: readonly (string | null)[];
}

/** Pre-laid-out inline content: its advance, extent around the baseline, and SVG. */
export interface InlineBox {
  readonly width: number;
  readonly ascent: number;
  readonly descent: number;
  readonly svg: (x: number, baselineY: number) => string;
  /** Parts of the content the box could not draw faithfully, for the audit. */
  readonly unsupported?: ReadonlyArray<string>;
}

/** User-space bounds of a laid-out text block, in px. */
export interface TextBlockBounds {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Builds the SVG paint server for a run's `<a:gradFill>` / `<a:pattFill>`
 * once the block is laid out. The engine passes the bounds of all laid-out
 * lines, so a gradient spans the whole text block rather than restarting on
 * every line or run.
 */
export type TextFillPaint = (bounds: TextBlockBounds) => {
  readonly defs: string;
  readonly fill: string;
};

/**
 * Which glyph layer an effects-only pass emits. `fill` draws the glyphs of
 * gradient- and pattern-filled runs (with their outline, shadow, glow and
 * decorations), for a foreignObject body whose HTML cannot paint those fills.
 */
export type TextEffectKind = 'reflection' | 'outer' | 'innerShadow' | 'bevel' | 'fill' | 'all';

export interface TextShadowInput {
  readonly color?: string;
  readonly blurEmu?: number;
  readonly offsetEmu?: number;
  readonly angleDeg?: number;
  readonly opacity?: number;
}

export interface TextGlowInput {
  readonly color?: string;
  readonly radiusEmu?: number;
  readonly opacity?: number;
}

export interface TextInnerShadowInput {
  readonly color?: string;
  readonly blurEmu?: number;
  readonly offsetEmu?: number;
  readonly angleDeg?: number;
  readonly opacity?: number;
}

/**
 * A bevel already resolved to lighting parameters (see text-bevel.ts). The
 * engine shades the glyph alpha as a height field: `profile` samples the
 * surface height from the glyph edge (first value) to `widthEmu` inside it
 * (last value), and a distant light at `azimuthDeg`/`elevationDeg` lights it.
 */
export interface TextBevelInput {
  readonly widthEmu: number;
  readonly heightEmu: number;
  /** Evenly spaced heights in [0, 1], edge to inner bevel edge. */
  readonly profile: readonly number[];
  /** SVG `feDistantLight` azimuth: clockwise from +x, in screen space. */
  readonly azimuthDeg: number;
  readonly elevationDeg: number;
  /** Peak opacity of the highlight and shade layers, in [0, 1]. */
  readonly contrast: number;
  /** Multiplies the height field's slope; 1 is the authored h / w. */
  readonly relief: number;
  /** Specular highlight; `null` for matte materials. */
  readonly specular: { readonly constant: number; readonly exponent: number } | null;
}

export interface TextReflectionInput {
  readonly blurEmu?: number;
  readonly offsetEmu?: number;
  readonly angleDeg?: number;
  readonly opacity?: number;
  readonly startOpacity?: number;
  readonly startPosition?: number;
  readonly endPosition?: number;
  readonly fadeDirection?: number;
  readonly scaleX?: number;
  readonly scaleY?: number;
  readonly skewX?: number;
  readonly skewY?: number;
  readonly alignment?: string;
  /** Preserved from OOXML; fixed-axis rendering requires shape rotation context. */
  readonly rotateWithShape?: boolean;
}

export interface BulletInput {
  readonly text: string;
  readonly family: string;
  /** `family` as written to `font-family` when that differs (a quoted name). */
  readonly cssFamily?: string;
  readonly sizePx: number;
  readonly fillHex: string;
  // Data URL for a picture bullet (`<a:buBlip>`); when set, the bullet
  // renders as a square `<image>` of `sizePx` instead of `text`.
  readonly imageHref?: string;
}

export interface ParaInput {
  /** Horizontal advance correction around the aligned text origin. */
  readonly advanceScale?: number;
  /** OOXML `latinLnBrk`; the omitted/default value in the reference desktop app is false. */
  readonly latinLineBreak?: boolean | undefined;
  readonly tabStops?: readonly {
    positionPx: number;
    alignment: 'left' | 'center' | 'right' | 'decimal';
  }[];
  readonly defaultTabSizePx?: number;
  readonly align: 'left' | 'center' | 'right' | 'justify';
  readonly marLpx: number;
  readonly marRpx: number;
  readonly firstIndentPx: number; // first-line indent (negative = hanging)
  readonly spcBefPx: number;
  readonly spcAftPx: number;
  readonly lineSpacing: { kind: 'pct'; value: number } | { kind: 'pts'; px: number } | null;
  readonly lineAdvanceScale: number; // lnSpcReduction → 1 - reduction
  readonly bullet: BulletInput | null;
  readonly pieces: readonly PieceInput[];
  readonly fallbackSizePx: number; // line height for an empty paragraph
  /** Single line height of an empty paragraph, as a multiple of `fallbackSizePx`. */
  readonly fallbackLineFactor?: number;
}

/** Normalized text direction the engine understands. render-slide maps the
 *  OOXML `vert` token (`vert`/`eaVert`/`vert270`/…) onto one of these — the
 *  engine stays free of OOXML vocabulary. `cw90` rotates the horizontal layout
 *  90° clockwise (reading top-to-bottom, columns right-to-left); `cw270` is the
 *  opposite 270° rotation (columns left-to-right). `upright` is `wordArtVert` —
 *  glyphs stay upright and stack one per line (render-slide pre-splits the runs
 *  one code point per line), so it lays out like `none` with no rotation. */
export type VerticalLayout = 'none' | 'cw90' | 'cw270' | 'upright';

export interface ColumnLayout {
  readonly count: number; // the reference desktop app clamps to >= 2 before this point
  readonly gapPx: number;
}

export interface TextBodyInput {
  readonly boxXpx: number;
  readonly boxYpx: number;
  readonly boxWpx: number;
  readonly boxHpx: number;
  readonly anchor: 'top' | 'center' | 'bottom';
  readonly anchorCentered?: boolean;
  readonly wrap: boolean;
  readonly paragraphs: readonly ParaInput[];
  /** Vertical text direction; omitted / 'none' is the default horizontal flow. */
  readonly vert?: VerticalLayout;
  /** Multi-column body (`numCol`/`spcCol`); null / omitted is single column. */
  readonly columns?: ColumnLayout | null;
  /** Emit only non-interactive character effects for a foreignObject sibling. */
  readonly effectsOnly?: boolean;
  /** Restrict an effects-only pass to one character-effect family. */
  readonly effectKind?: TextEffectKind;
}

// ---------------------------------------------------------------------------
// Layout internals.

export interface Token {
  /** Another formatted fragment of the same unbreakable segment. */
  readonly continuesSegment?: boolean;
  readonly isTab?: boolean;
  tabFieldWidth?: number;
  tabDecimalWidth?: number;
  readonly text: string;
  readonly piece: PieceInput;
  readonly isSpace: boolean;
  readonly isBreak: boolean;
  width: number;
  highlightMetrics?: { a: number; d: number };
}

export interface Line {
  readonly tokens: Token[];
  /** Index into TextBodyInput.paragraphs of the paragraph this line came
   *  from — the audit API maps wrapped line counts back to paragraphs. */
  readonly paraIndex: number;
  ascent: number;
  descent: number;
  lineGap: number;
  /** Single line height from the fonts' own line spacing; 0 falls back to the metrics. */
  natural: number;
  topY: number;
  advance: number;
  anchorX: number;
  textAnchor: 'start' | 'middle' | 'end';
  bullet: { x: number; baselineDy: number; b: BulletInput } | null;
}

// The box (in local coords) that one horizontal layout pass fills. Horizontal
// text uses the shape box directly; vertical text uses a swapped-extent frame
// re-centred on the box (see layoutTextSvg).
interface Frame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

// A laid-out line ready to emit: its baseline Y plus an X shift (non-zero only
// for the second-and-later columns of a multi-column body).
export interface Placement {
  readonly line: Line;
  readonly baselineY: number;
  readonly dx: number;
}

// Builds the line list for one column of a given content width. Closes over the
// paragraph model and measurer caches inside layoutTextSvg.
type LineBuilder = (contentLeft: number, contentRight: number) => { lines: Line[]; blockH: number };

// East Asian text carries no spaces, so a whole CJK clause arrives as one
// `\S+` "word". Treating it as unbreakable pushes the entire clause to the
// next line (leaving e.g. a lone bullet glyph behind) — the reference desktop app instead
// breaks East Asian runs between any two characters. Split CJK runs into
// per-character tokens, gluing closing punctuation to its predecessor and
// opening brackets to their successor (simple kinsoku).
export const EAST_ASIAN_CHAR = /[ᄀ-ᅟ⺀-〾ぁ-㏿㐀-䶿一-鿿ꀀ-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/;
const CLOSING_PUNCT = /^[、。，．・）」』】〉》”’！？：；ー〜…,.!?:;)\]}]+$/;
const OPENING_PUNCT = /^[（「『【〈《“‘([{]+$/;

const splitEastAsianBreakables = (word: string): string[] => {
  if (!EAST_ASIAN_CHAR.test(word)) return [word];
  const parts: string[] = [];
  let latin = '';
  for (const ch of word) {
    if (EAST_ASIAN_CHAR.test(ch)) {
      if (latin !== '') {
        parts.push(latin);
        latin = '';
      }
      parts.push(ch);
    } else {
      latin += ch;
    }
  }
  if (latin !== '') parts.push(latin);

  const glued: string[] = [];
  for (const part of parts) {
    const prev = glued.at(-1);
    if (prev !== undefined && (CLOSING_PUNCT.test(part) || OPENING_PUNCT.test(prev))) {
      glued[glued.length - 1] = prev + part;
    } else {
      glued.push(part);
    }
  }
  return glued;
};

const specOf = (piece: PieceInput): FontSpec => ({
  family: piece.family,
  sizePx: piece.sizePx,
  bold: piece.bold,
  italic: piece.italic,
  letterSpacingPx: piece.letterSpacingPx,
  kerning: piece.kerning ?? true,
});

const bulletSpec = (b: BulletInput): FontSpec => ({
  family: b.family,
  sizePx: b.sizePx,
  bold: false,
  italic: false,
  letterSpacingPx: 0,
  kerning: true,
});

const escapeXml = (s: string): string =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

// An unquoted `font-family` must be a sequence of CSS identifiers. Any other
// name (a word starting with a digit as in "M PLUS 1p", a comma, …) makes the
// whole value invalid, and the viewer silently falls back to its default
// font. The bundled substitute names are plain identifiers and stay unquoted.
const CSS_IDENT = /^-?[A-Za-z_\u0080-\u{10FFFF}][\w\u0080-\u{10FFFF}-]*$/u;
export const cssFamilyName = (family: string): string =>
  family.split(' ').every((word) => CSS_IDENT.test(word))
    ? family
    : `"${family.replace(/["\\]/g, '\\$&')}"`;

const fmt = (n: number): string => {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
};

// ---------------------------------------------------------------------------

export interface LayoutCore {
  readonly placements: Placement[];
  readonly anchorShift: number;
  readonly requiredH: number; // laid-out content height in px (top-anchored space)
  readonly vert: VerticalLayout;
  readonly cx: number;
  readonly cy: number;
}

// Exported (module-level, not part of the package's public surface) for the
// audit API, which reads the raw placements instead of emitting SVG.
export const layoutCore = (input: TextBodyInput, measure: TextMeasurer): LayoutCore => {
  const widthCache = new Map<string, number>();
  const metricCache = new Map<string, { a: number; d: number; g: number; n: number }>();
  const key = (text: string, s: FontSpec): string =>
    `${s.family}|${s.sizePx}|${s.bold}|${s.italic}|${s.letterSpacingPx}|${s.kerning ?? true}|${text}`;
  const mWidth = (text: string, s: FontSpec): number => {
    const k = key(text, s);
    let w = widthCache.get(k);
    if (w === undefined) {
      w = measure(text, s).widthPx;
      widthCache.set(k, w);
    }
    return w;
  };
  const mMetrics = (piece: PieceInput): { a: number; d: number; g: number; n: number } => {
    const s = specOf(piece);
    const k = `${s.family}|${s.sizePx}|${s.bold}|${s.italic}|${piece.lineFamilies ?? ''}`;
    let m = metricCache.get(k);
    if (!m) {
      const r = measure('Mg', s);
      const metrics =
        r.ascentPx !== undefined && r.descentPx !== undefined
          ? { a: r.ascentPx, d: r.descentPx, g: r.lineGapPx ?? 0 }
          : {
              a: piece.sizePx * FALLBACK_ASCENT,
              d: piece.sizePx * FALLBACK_DESCENT,
              g: piece.sizePx * FALLBACK_LINEGAP,
            };
      m = { ...metrics, n: singleLineFactor(piece.lineFamilies ?? [s.family]) * piece.sizePx };
      metricCache.set(k, m);
    }
    return m;
  };

  // One horizontal layout pass, parameterized on the content box's left/right
  // edges so the same wrap/measure code serves the shape box (horizontal), a
  // single column of a multi-column body, and the swapped frame of vertical
  // text. Closes over the measurer caches above.
  const buildLines: LineBuilder = (contentLeft, contentRight) => {
    const lines: Line[] = [];
    let cursorY = 0;

    for (let paraIndex = 0; paraIndex < input.paragraphs.length; paraIndex++) {
      const para = input.paragraphs[paraIndex]!;
      cursorY += para.spcBefPx;
      const wrapLeft = contentLeft + para.marLpx;
      const wrapRight = contentRight - para.marRpx;
      const firstLeft = wrapLeft + para.firstIndentPx;
      const hasText = para.pieces.some((p) => !p.isBreak && p.text !== '');
      const bullet = para.bullet && hasText ? para.bullet : null;
      // Picture bullets reserve a square of `sizePx` plus a trailing space;
      // glyph bullets reserve the measured "<glyph> " width.
      const bulletLead = bullet
        ? bullet.imageHref
          ? bullet.sizePx + mWidth(' ', bulletSpec(bullet))
          : mWidth(`${bullet.text} `, bulletSpec(bullet))
        : 0;

      // Find break opportunities across formatting boundaries, then map each
      // segment back to its original runs so punctuation keeps its neighbor.
      const avail = Math.max(1, wrapRight - wrapLeft);
      const tokens: Token[] = [];
      let wordParts: { text: string; piece: PieceInput }[] = [];
      const makeToken = (text: string, piece: PieceInput, continuesSegment = false): Token => ({
        text,
        piece,
        isSpace: false,
        isBreak: false,
        continuesSegment,
        width: mWidth(text, { ...specOf(piece), sizePx: renderedSizePxOf(piece) }),
      });
      const flushWord = (): void => {
        if (wordParts.length === 0) return;
        const word = wordParts.map((part) => part.text).join('');
        let partIndex = 0;
        let partOffset = 0;
        for (const segment of splitEastAsianBreakables(word)) {
          const fragments: Token[] = [];
          let remaining = segment.length;
          let width = 0;
          while (remaining > 0) {
            const part = wordParts[partIndex]!;
            const length = Math.min(remaining, part.text.length - partOffset);
            const token = makeToken(
              part.text.slice(partOffset, partOffset + length),
              part.piece,
              fragments.length > 0,
            );
            fragments.push(token);
            width += token.width;
            remaining -= length;
            partOffset += length;
            if (partOffset === part.text.length) {
              partIndex++;
              partOffset = 0;
            }
          }
          // The reference desktop app still breaks an overlong Latin word when the OOXML
          // flag is omitted/false; the flag controls breaking a word merely
          // because only part of the current line remains. Keep CJK clauses
          // on their existing kinsoku path.
          const canBreak = EAST_ASIAN_CHAR.test(segment)
            ? width > avail - bulletLead
            : para.latinLineBreak === true || width > avail - bulletLead;
          if (input.wrap && canBreak && [...segment].length > 1) {
            // An overlong word breaks after its hyphens and slashes (UAX #14) first;
            // only a part still too wide for the line is split between letters.
            const breakAnywhere = para.latinLineBreak === true || EAST_ASIAN_CHAR.test(segment);
            let chunk: Token[] = [];
            let chunkWidth = 0;
            const flushChunk = (): void => {
              const keepWhole = chunk.length > 1 && chunkWidth <= avail - bulletLead;
              chunk.forEach((token, ci) =>
                tokens.push(keepWhole && ci > 0 ? { ...token, continuesSegment: true } : token),
              );
              chunk = [];
              chunkWidth = 0;
            };
            for (const fragment of fragments) {
              for (const ch of fragment.text) {
                const token = makeToken(ch, fragment.piece);
                chunk.push(token);
                chunkWidth += token.width;
                if (breakAnywhere || ch === '-' || ch === '/') flushChunk();
              }
            }
            flushChunk();
          } else {
            for (const fragment of fragments) tokens.push(fragment);
          }
        }
        wordParts = [];
      };
      for (const piece of para.pieces) {
        if (piece.isBreak) {
          flushWord();
          tokens.push({ text: '', piece, isSpace: false, isBreak: true, width: 0 });
          continue;
        }
        if (piece.inlineBox) {
          flushWord();
          tokens.push({
            text: piece.text,
            piece,
            isSpace: false,
            isBreak: false,
            width: piece.inlineBox.width,
          });
          continue;
        }
        for (const word of piece.text.match(/\t|[^\S\t]+|\S+/g) ?? []) {
          if (!/^\s+$/.test(word)) {
            wordParts.push({ text: word, piece });
            continue;
          }
          flushWord();
          if (word === '\t') {
            tokens.push({ text: '', piece, isSpace: true, isBreak: false, isTab: true, width: 0 });
          } else {
            tokens.push({ ...makeToken(word, piece), isSpace: true });
          }
        }
      }
      flushWord();

      // Resolve each tab's following field once, across run boundaries.
      // Decimal tabs align the first decimal point, or the field end if absent.
      let fieldWidth = 0;
      let decimalWidth = 0;
      for (let ti = tokens.length - 1; ti >= 0; ti--) {
        const token = tokens[ti]!;
        if (token.isTab || token.isBreak) {
          if (token.isTab) {
            token.tabFieldWidth = fieldWidth;
            token.tabDecimalWidth = decimalWidth;
          }
          fieldWidth = decimalWidth = 0;
        } else {
          fieldWidth += token.width;
          const decimal = token.text.indexOf(token.piece.decimalSeparator ?? '.');
          decimalWidth =
            decimal < 0
              ? decimalWidth + token.width
              : mWidth(token.text.slice(0, decimal), {
                  ...specOf(token.piece),
                  sizePx: renderedSizePxOf(token.piece),
                });
        }
      }
      for (const token of tokens) {
        if (token.piece.highlightHex) token.highlightMetrics = mMetrics(token.piece);
      }
      const wrapped = wrapTokens(
        tokens,
        input.wrap,
        wrapRight - firstLeft - bulletLead,
        avail,
        para,
        firstLeft + bulletLead - wrapLeft,
      );
      const paraLines: Token[][] = wrapped.length > 0 ? wrapped : [[]];

      for (let li = 0; li < paraLines.length; li++) {
        const toks = paraLines[li]!;
        let ascent = 0;
        let descent = 0;
        let lineGap = 0;
        let natural = 0;
        for (const t of toks) {
          if (t.isSpace || t.isBreak) continue;
          const m = mMetrics(t.piece);
          // An equation's line is as tall as its box; text lines take the font's single line height.
          natural = Math.max(
            natural,
            t.piece.inlineBox
              ? Math.max(m.a, t.piece.inlineBox.ascent) +
                  Math.max(m.d, t.piece.inlineBox.descent) +
                  m.g
              : m.n,
          );
          // A tall equation grows its line beyond the font's own extent.
          const a = Math.max(m.a, t.piece.inlineBox?.ascent ?? 0);
          const d = Math.max(m.d, t.piece.inlineBox?.descent ?? 0);
          if (a > ascent) ascent = a;
          if (d > descent) descent = d;
          if (m.g > lineGap) lineGap = m.g;
        }
        // The reference desktop app uses a break's font metrics for an otherwise empty line,
        // but a formatted break does not enlarge a line that already has text.
        const emptyLineBreak = toks.find((token) => token.isBreak && token.piece.sizePx > 0);
        if (ascent === 0 && emptyLineBreak) {
          const metrics = mMetrics(emptyLineBreak.piece);
          ascent = metrics.a;
          descent = metrics.d;
          lineGap = metrics.g;
          natural = metrics.n;
        }
        if (ascent === 0) {
          ascent = para.fallbackSizePx * FALLBACK_ASCENT;
          descent = para.fallbackSizePx * FALLBACK_DESCENT;
          lineGap = para.fallbackSizePx * FALLBACK_LINEGAP;
          natural = para.fallbackSizePx * (para.fallbackLineFactor ?? DEFAULT_SINGLE_LINE);
        }
        const isFirst = li === 0;
        // Bulleted hanging indent (firstIndent < 0): the reference desktop app puts the
        // bullet at marL+indent and starts the text at marL itself, so the
        // first line aligns with the wrapped lines. The bullet-width floor
        // keeps a bullet wider than the hang from overlapping its text.
        const lineLeft = bullet
          ? Math.max(wrapLeft, firstLeft + bulletLead)
          : (isFirst ? firstLeft : wrapLeft) + bulletLead;
        const line: Line = {
          tokens: toks,
          paraIndex,
          ascent,
          descent,
          lineGap,
          natural,
          topY: cursorY,
          advance: 0,
          anchorX: lineLeft,
          textAnchor: 'start',
          bullet: null,
        };
        if (para.align === 'center') {
          line.textAnchor = 'middle';
          line.anchorX = (lineLeft + wrapRight) / 2;
        } else if (para.align === 'right') {
          line.textAnchor = 'end';
          line.anchorX = wrapRight;
        }
        if (isFirst && bullet) {
          // The bullet hangs to the LEFT of the aligned text block and travels
          // with it: on a centered / right-aligned paragraph the reference desktop app keeps
          // the bullet immediately left of the text, not pinned to the margin.
          // Offset it from the rendered text's left edge by the same gap it has
          // on a left-aligned line (lineLeft - firstLeft).
          let bulletX = firstLeft;
          if (para.align === 'center' || para.align === 'right') {
            let end = toks.length;
            while (end > 0 && (toks[end - 1]!.isSpace || toks[end - 1]!.isBreak)) end--;
            let lineW = 0;
            for (let ti = 0; ti < end; ti++) if (!toks[ti]!.isBreak) lineW += toks[ti]!.width;
            const textLeft =
              para.align === 'right' ? wrapRight - lineW : (lineLeft + wrapRight) / 2 - lineW / 2;
            bulletX = textLeft - (lineLeft - firstLeft);
          }
          line.bullet = { x: bulletX, baselineDy: 0, b: bullet };
        }
        line.advance = lineAdvance(line, para);
        cursorY += line.advance;
        lines.push(line);
      }
      cursorY += para.spcAftPx;
    }
    return { lines, blockH: cursorY };
  };

  const vert = input.vert ?? 'none';
  const cx = input.boxXpx + input.boxWpx / 2;
  const cy = input.boxYpx + input.boxHpx / 2;
  // Vertical text lays out horizontally into a frame whose extents are swapped
  // and re-centred on the box, so a single rotate(±90) about the box centre
  // maps that horizontal layout exactly onto the shape. All wrap / anchor /
  // align math then stays identical to horizontal — only the wrapping transform
  // differs, which is what keeps the calibrated horizontal path byte-stable.
  // `upright` keeps the box as-is (no extent swap): the glyphs are already
  // pre-split one per line by render-slide, so they stack within the real box.
  const frame: Frame =
    vert === 'none' || vert === 'upright'
      ? { x: input.boxXpx, y: input.boxYpx, w: input.boxWpx, h: input.boxHpx }
      : { x: cx - input.boxHpx / 2, y: cy - input.boxWpx / 2, w: input.boxHpx, h: input.boxWpx };

  // Columns apply to horizontal text only — a faithful rotated-column layout is
  // disproportionate and the reference desktop app itself barely supports vert + numCol, so we
  // keep the rotation and drop numCol rather than emit a wrong combined layout.
  const columns = vert === 'none' ? (input.columns ?? null) : null;

  const { placements, requiredH } =
    columns && columns.count >= 2
      ? placeColumns(frame, columns, input.anchor, buildLines)
      : placeSingle(frame, input.anchor, buildLines);

  // anchorCtr centers the entire text bounds, keeping paragraph alignment and
  // indentation intact. Include bullets and column offsets in those bounds.
  let anchorShift = 0;
  if (input.anchorCentered && placements.length) {
    let left = Infinity;
    let right = -Infinity;
    for (const { line, dx } of placements) {
      let end = line.tokens.length;
      while (end > 0 && (line.tokens[end - 1]!.isSpace || line.tokens[end - 1]!.isBreak)) end--;
      let width = 0;
      for (let i = 0; i < end; i++) if (!line.tokens[i]!.isBreak) width += line.tokens[i]!.width;
      if (end) {
        const x =
          line.anchorX +
          dx -
          (line.textAnchor === 'end' ? width : line.textAnchor === 'middle' ? width / 2 : 0);
        left = Math.min(left, x);
        right = Math.max(right, x + width);
      }
      if (line.bullet) {
        const { x, b } = line.bullet;
        left = Math.min(left, x + dx);
        right = Math.max(right, x + dx + (b.imageHref ? b.sizePx : mWidth(b.text, bulletSpec(b))));
      }
    }
    if (left !== Infinity) {
      const shift = frame.x + frame.w / 2 - (left + right) / 2;
      anchorShift = shift;
      for (let i = 0; i < placements.length; i++) {
        const placement = placements[i]!;
        placements[i] = { ...placement, dx: placement.dx + shift };
      }
    }
  }

  return { placements, requiredH, vert, cx, cy, anchorShift };
};

export const layoutTextSvg = (input: TextBodyInput, measure: TextMeasurer): string => {
  const core = layoutCore(input, measure);
  const { vert, cx, cy } = core;
  const { defs, placements } = resolveFillPaints(core.placements);
  const body =
    defs + emitPlacements(placements, input.paragraphs, input.effectsOnly === true, input.effectKind ?? 'all');
  if (vert === 'none' || vert === 'upright') return body;
  const deg = vert === 'cw90' ? 90 : 270;
  return `<g transform="rotate(${deg} ${fmt(cx)} ${fmt(cy)})">${body}</g>`;
};

// The left edge and width of a line's drawn content, as emitLine places it.
const lineContentExtent = (line: Line, dx: number): { left: number; width: number } | null => {
  const toks = [...line.tokens];
  while (toks.length > 0 && (toks[toks.length - 1]!.isSpace || toks[toks.length - 1]!.isBreak)) {
    toks.pop();
  }
  const content = toks.filter((t) => !t.isBreak);
  if (content.length === 0) return null;
  const width = content.reduce((sum, t) => sum + t.width, 0);
  const x0 = line.anchorX + dx + GRID_NUDGE_X;
  const left =
    x0 - (line.textAnchor === 'middle' ? width / 2 : line.textAnchor === 'end' ? width : 0);
  return { left, width };
};

// Resolves every distinct `fillPaint` / `outlinePaint` against the laid-out
// block and swaps the paint reference into `fillHex` / `outlineHex`, so the
// glyph, reflection and decoration emitters all paint the same gradient,
// pattern or picture without knowing about it.
//
// ECMA-376 §20.1.8.33 does not say what box a text gradient fills. The reference desktop app
// spreads it once across the text block — every line of the body, not each
// line or run separately — so the bounds are the union of the laid-out lines'
// ink boxes (ascent to descent, drawn content width).
const resolveFillPaints = (placements: Placement[]): { defs: string; placements: Placement[] } => {
  const hasPaint = placements.some(({ line }) =>
    line.tokens.some((t) => t.piece.fillPaint || t.piece.outlinePaint),
  );
  if (!hasPaint) return { defs: '', placements };
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const { line, baselineY, dx } of placements) {
    const extent = lineContentExtent(line, dx);
    if (extent === null) continue;
    left = Math.min(left, extent.left);
    right = Math.max(right, extent.left + extent.width);
    top = Math.min(top, baselineY - line.ascent);
    bottom = Math.max(bottom, baselineY + line.descent);
  }
  if (!(right > left && bottom > top)) return { defs: '', placements };
  const bounds: TextBlockBounds = { x: left, y: top, w: right - left, h: bottom - top };
  const painted = new Map<TextFillPaint, string>();
  let defs = '';
  const resolve = (paint: TextFillPaint): string => {
    let fill = painted.get(paint);
    if (fill === undefined) {
      const built = paint(bounds);
      defs += built.defs;
      fill = built.fill;
      painted.set(paint, fill);
    }
    return fill;
  };
  const pieces = new Map<PieceInput, PieceInput>();
  const repaint = (piece: PieceInput): PieceInput => {
    let next = pieces.get(piece);
    if (next) return next;
    next = {
      ...piece,
      ...(piece.fillPaint ? { fillHex: resolve(piece.fillPaint) } : {}),
      ...(piece.outlinePaint ? { outlineHex: resolve(piece.outlinePaint) } : {}),
    };
    pieces.set(piece, next);
    return next;
  };
  const repainted = placements.map((placement) => ({
    ...placement,
    line: {
      ...placement.line,
      tokens: placement.line.tokens.map((token) =>
        token.piece.fillPaint || token.piece.outlinePaint
          ? { ...token, piece: repaint(token.piece) }
          : token,
      ),
    },
  }));
  return { defs, placements: repainted };
};

/** Content height (px) the body would occupy at the given input's font sizes —
 *  for a single column the block height, for multi-column the tallest filled
 *  column. The SVG normAutofit path uses this to pick a shrink scale. */
export const measureTextBodyHeight = (input: TextBodyInput, measure: TextMeasurer): number =>
  layoutCore(input, measure).requiredH;

// Vertical block offset for an anchor, plus the first-baseline leading drop
// (see site/fidelity/README.md): LibreOffice & the reference desktop app sit the first line
// ≈0.036 of a line's (ascent+descent) lower than the win-metric line box
// predicts — for ALL anchors, top included (top-anchored text is otherwise
// biased that much too high).
const anchorOffsetY = (
  frameY: number,
  frameH: number,
  blockH: number,
  anchor: 'top' | 'center' | 'bottom',
  firstLine: Line | undefined,
): number => {
  let offsetY = frameY;
  if (anchor === 'center') offsetY = frameY + (frameH - blockH) / 2;
  else if (anchor === 'bottom') offsetY = frameY + (frameH - blockH);
  if (firstLine) {
    offsetY += BASELINE_LEADING_DROP * (firstLine.ascent + firstLine.descent);
  }
  return offsetY;
};

const placeSingle = (
  frame: Frame,
  anchor: 'top' | 'center' | 'bottom',
  buildLines: LineBuilder,
): { placements: Placement[]; requiredH: number } => {
  const { lines, blockH } = buildLines(frame.x, frame.x + frame.w);
  const offsetY = anchorOffsetY(frame.y, frame.h, blockH, anchor, lines[0]);
  return {
    placements: lines.map((line) => ({
      line,
      baselineY: offsetY + line.topY + topPad(line) + line.ascent,
      dx: 0,
    })),
    requiredH: blockH,
  };
};

const placeColumns = (
  frame: Frame,
  columns: ColumnLayout,
  anchor: 'top' | 'center' | 'bottom',
  buildLines: LineBuilder,
): { placements: Placement[]; requiredH: number } => {
  const gap = columns.gapPx;
  const colW = Math.max(1, (frame.w - (columns.count - 1) * gap) / columns.count);
  const { lines } = buildLines(frame.x, frame.x + colW);
  // Sequential fill, matching the reference desktop app (not CSS column-fill:balance): fill
  // column 1 down to the box height, then column 2, and so on; once every
  // column in a row is full (autofit "none" doesn't stop the text, it just
  // stops growing the box), start a new row of columns directly below it,
  // like a second copy of the box stacked underneath the first — exactly what
  // `21-showcase`/`23-columns`'s ground truth shows. A column only breaks
  // once it already holds a line, so a single over-tall line can't loop.
  let col = 0;
  let colStartTopY = 0;
  let rowTopY = 0;
  let curColHasLine = false;
  let tallest = 0;
  const placed: { line: Line; localTopY: number; col: number }[] = [];
  for (const line of lines) {
    // Break on the line's actual ink (ascent+descent), not its full advance —
    // the trailing half-leading below the last line doesn't visually overflow
    // the box, and the reference desktop app and LibreOffice let that last line's ink sit in it.
    const localInkBottom = line.topY - colStartTopY + line.ascent + line.descent;
    if (localInkBottom > frame.h && curColHasLine) {
      if (col + 1 < columns.count) {
        col += 1;
      } else {
        col = 0;
        rowTopY += frame.h;
      }
      colStartTopY = line.topY;
      curColHasLine = false;
    }
    const localTopY = rowTopY + (line.topY - colStartTopY);
    placed.push({ line, localTopY, col });
    curColHasLine = true;
    if (localTopY + line.advance > tallest) tallest = localTopY + line.advance;
  }
  // Vertical anchor applies to the whole body via its tallest column block —
  // with sequential fill the filled columns reach the box height, so this
  // matches the reference desktop app and LibreOffice anchoring the body as one unit.
  const offsetY = anchorOffsetY(frame.y, frame.h, tallest, anchor, lines[0]);
  return {
    placements: placed.map(({ line, localTopY, col: c }) => ({
      line,
      baselineY: offsetY + localTopY + topPad(line) + line.ascent,
      dx: c * (colW + gap),
    })),
    requiredH: tallest,
  };
};

/**
 * Draws the placed lines, with each paragraph's own lines — its bullet
 * included — inside a `<g data-pptx-paragraph>`.
 *
 * The index is the one `<p:bldP build="p">` counts in, so a player revealing a
 * text body one paragraph at a time has a single element to show or hide. A
 * paragraph that wraps into the next column appears as a second group under
 * the same index, because its lines are drawn where that column is.
 */
const emitPlacements = (
  placements: Placement[],
  data: readonly ParaInput[],
  effectsOnly = false,
  effectKind: TextEffectKind = 'all',
): string => {
  const paragraphs: string[] = [];
  let parts: string[] = [];
  let paraIndex: number | null = null;
  const close = (): void => {
    if (paraIndex !== null && parts.length > 0) {
      paragraphs.push(`<g data-pptx-paragraph="${paraIndex}">${parts.join('')}</g>`);
    }
    parts = [];
  };
  let effectIndex = 0;
  const namespace = reflectionNamespace++;
  const nextEffectId = (kind: EffectIdKind): string => `text-${kind}-${namespace}-${effectIndex++}`;
  for (const { line, baselineY, dx } of placements) {
    if (line.paraIndex !== paraIndex) {
      close();
      paraIndex = line.paraIndex;
    }
    if (line.bullet && !effectsOnly) {
      const b = line.bullet.b;
      if (b.imageHref) {
        // Sit the square bullet on the text baseline (bottom edge at the
        // baseline), matching where the glyph's ink would land.
        parts.push(
          `<image x="${fmt(line.bullet.x + dx + GRID_NUDGE_X)}" y="${fmt(baselineY - b.sizePx)}" width="${fmt(b.sizePx)}" height="${fmt(b.sizePx)}" href="${b.imageHref}" xlink:href="${b.imageHref}" preserveAspectRatio="xMidYMid meet"/>`,
        );
      } else {
        parts.push(
          `<text x="${fmt(line.bullet.x + dx + GRID_NUDGE_X)}" y="${fmt(baselineY)}" font-family="${escapeXml(b.cssFamily ?? b.family)}" font-size="${fmt(b.sizePx)}" fill="${b.fillHex}" xml:space="preserve">${escapeXml(b.text)}</text>`,
        );
      }
    }
    const factor = data[line.paraIndex]?.advanceScale ?? 1;
    if (factor !== 1) {
      const shift = (line.anchorX + dx + GRID_NUDGE_X) * (1 - factor);
      parts.push(`<g transform="translate(${fmt(shift)} 0) scale(${factor} 1)">`);
    }
    parts.push(
      emitLine(
        line,
        baselineY,
        dx,
        line.descent,
        (kind) => nextEffectId(kind),
        effectsOnly,
        effectKind,
      ),
    );
    if (factor !== 1) parts.push('</g>');
  }
  close();
  return paragraphs.join('');
};

const familyOf = (g: Group): string => g.piece.cssFamily ?? g.piece.family;

// resvg paints a text chunk that mixes families and East Asian glyphs wrongly:
// the face it picks for the East Asian glyphs paints the other runs' Latin
// glyphs too, at that face's weight. An absolute x at each family change starts
// a new chunk, so every run keeps its own face; the line then lays out from its
// start edge.
const lineText = (
  groups: readonly Group[],
  textAnchor: 'start' | 'middle' | 'end',
  x0: number,
  span: (g: Group, x?: number) => string,
): { readonly x: number; readonly anchor: 'start' | 'middle' | 'end'; readonly body: string } => {
  const families = new Set(groups.filter((g) => !g.isTab && !g.piece.inlineBox).map(familyOf));
  if (families.size < 2 || !groups.some((g) => EAST_ASIAN_CHAR.test(g.text))) {
    return { x: x0, anchor: textAnchor, body: groups.map((g) => span(g)).join('') };
  }
  const totalWidth = groups.reduce((sum, g) => sum + g.width, 0);
  const start =
    x0 - (textAnchor === 'middle' ? totalWidth / 2 : textAnchor === 'end' ? totalWidth : 0);
  let cursor = start;
  let family: string | null = null;
  const parts: string[] = [];
  for (const g of groups) {
    const changes = !g.isTab && !g.piece.inlineBox && familyOf(g) !== family;
    parts.push(span(g, changes && family !== null ? cursor : undefined));
    if (changes) family = familyOf(g);
    cursor += g.width;
  }
  return { x: start, anchor: 'start', body: parts.join('') };
};

const topPad = (line: Line): number => {
  // Half-leading: spread (advance - (ascent+descent)) above and below the
  // glyph box. For the natural advance this is lineGap/2.
  const lead = line.advance - (line.ascent + line.descent);
  return lead > 0 ? lead / 2 : 0;
};

const lineAdvance = (line: Line, para: ParaInput): number => {
  // Natural single-line height = ascent + descent + lineGap. The measurer
  // supplies the metric set the renderer (LibreOffice / GDI) actually uses:
  // win metrics (ascent = usWinAscent, lineGap 0) unless the font sets
  // USE_TYPO_METRICS, in which case typo metrics + typoLineGap. The baseline
  // sits at lineTop + ascent. Lines laid out from font line spacing carry
  // that height in `natural` instead.
  const natural = line.natural || line.ascent + line.descent + line.lineGap;
  let adv: number;
  if (para.lineSpacing?.kind === 'pct') adv = para.lineSpacing.value * natural;
  else if (para.lineSpacing?.kind === 'pts') adv = para.lineSpacing.px;
  else adv = natural;
  return adv * para.lineAdvanceScale;
};

const emitLine = (
  line: Line,
  baselineY: number,
  dx: number,
  descent: number,
  nextEffectId: (kind: EffectIdKind) => string,
  effectsOnly: boolean,
  effectKind: TextEffectKind,
): string => {
  const toks = [...line.tokens];
  while (toks.length > 0 && (toks[toks.length - 1]!.isSpace || toks[toks.length - 1]!.isBreak)) {
    toks.pop();
  }
  const content = toks.filter((t) => !t.isBreak);
  if (content.length === 0) return '';
  const groups = groupTokens(content);
  const x0 = line.anchorX + dx + GRID_NUDGE_X;
  const linked = lineText(groups, line.textAnchor, x0, (g, x) => {
    const span = tspan(g, x);
    const href = g.piece.href ? safeLinkHref(g.piece.href) : undefined;
    if (!href) return span;
    const target = href.startsWith('#') ? '' : ' target="_blank" rel="noopener noreferrer"';
    const title = g.piece.hrefTip ? `<title>${escapeXml(g.piece.hrefTip)}</title>` : '';
    return `<a href="${escapeXml(href)}"${target}>${title}${span}</a>`;
  });
  if (linked.body === '') return '';
  const text = `<text x="${fmt(linked.x)}" y="${fmt(baselineY)}" text-anchor="${linked.anchor}" xml:space="preserve">${linked.body}</text>`;
  if (effectsOnly && effectKind === 'fill') {
    // Only the paint-filled groups draw; the rest stay in the <text> as
    // unpainted placeholders so every glyph keeps its laid-out position.
    const painted = groups.map((g) =>
      g.piece.fillPaint ? g : { ...g, piece: unpaintedPiece(g.piece) },
    );
    if (!painted.some((g) => g.piece.fillPaint)) return '';
    const paintedText = lineText(painted, line.textAnchor, x0, tspan);
    const glyphs = `<text x="${fmt(paintedText.x)}" y="${fmt(baselineY)}" text-anchor="${paintedText.anchor}" xml:space="preserve" aria-hidden="true" pointer-events="none">${paintedText.body}</text>`;
    return (
      emitTextOuterEffects(painted, line.textAnchor, x0, baselineY, nextEffectId) +
      glyphs +
      emitTextDecorations(painted, line.textAnchor, x0, baselineY)
    );
  }
  const reflections =
    effectKind === 'reflection' || effectKind === 'all'
      ? emitTextReflections(groups, line.textAnchor, x0, baselineY, descent, nextEffectId)
      : '';
  const outerEffects =
    effectKind === 'outer' || effectKind === 'all'
      ? emitTextOuterEffects(groups, line.textAnchor, x0, baselineY, nextEffectId)
      : '';
  const innerShadows =
    effectKind === 'innerShadow' || effectKind === 'all'
      ? emitTextInnerShadows(groups, line.textAnchor, x0, baselineY, nextEffectId)
      : '';
  const bevels =
    effectKind === 'bevel' || effectKind === 'all'
      ? emitTextBevel(groups, line.textAnchor, x0, baselineY, nextEffectId)
      : '';
  if (effectsOnly) return outerEffects + reflections + bevels + innerShadows;
  return (
    emitHighlights(groups, line.textAnchor, x0, baselineY) +
    outerEffects +
    reflections +
    text +
    emitInlineBoxes(groups, line.textAnchor, x0, baselineY) +
    bevels +
    innerShadows +
    emitTextDecorations(groups, line.textAnchor, x0, baselineY)
  );
};

const emitInlineBoxes = (
  groups: readonly Group[],
  textAnchor: 'start' | 'middle' | 'end',
  x0: number,
  baselineY: number,
): string => {
  if (!groups.some((g) => g.piece.inlineBox)) return '';
  const totalWidth = groups.reduce((sum, g) => sum + g.width, 0);
  let cursor =
    x0 - (textAnchor === 'middle' ? totalWidth / 2 : textAnchor === 'end' ? totalWidth : 0);
  let out = '';
  for (const g of groups) {
    if (g.piece.inlineBox) out += g.piece.inlineBox.svg(cursor, baselineY);
    cursor += g.width;
  }
  return out;
};

// A piece that keeps its metrics but draws nothing: no fill, outline,
// decoration or outer effect.
const unpaintedPiece = (piece: PieceInput): PieceInput => {
  const { outlineHex: _outline, shadow: _shadow, glow: _glow, ...rest } = piece;
  return { ...rest, fillHex: 'none', underline: 'none', strike: false };
};

interface Group {
  isTab?: boolean;
  highlightMetrics?: { a: number; d: number };
  parts: Array<{ text: string; width: number }>;
  text: string;
  piece: PieceInput;
  width: number;
}

const groupTokens = (toks: Token[]): Group[] => {
  const groups: Group[] = [];
  for (const t of toks) {
    if (t.isBreak) continue;
    const last = groups[groups.length - 1];
    if (
      last &&
      !last.isTab &&
      !t.isTab &&
      !last.piece.inlineBox &&
      !t.piece.inlineBox &&
      samePiece(last.piece, t.piece)
    ) {
      last.text += t.text;
      last.width += t.width;
      last.parts.push({ text: t.text, width: t.width });
    } else {
      groups.push({
        text: t.text,
        parts: [{ text: t.text, width: t.width }],
        isTab: t.isTab === true,
        piece: t.piece,
        width: t.width,
        ...(t.highlightMetrics ? { highlightMetrics: t.highlightMetrics } : {}),
      });
    }
  }
  return groups;
};

const emitTextReflections = (
  groups: readonly Group[],
  textAnchor: 'start' | 'middle' | 'end',
  x0: number,
  baselineY: number,
  descent: number,
  nextEffectId: (kind: EffectIdKind) => string,
): string => {
  const totalWidth = groups.reduce((sum, group) => sum + group.width, 0);
  let cursor =
    x0 - (textAnchor === 'middle' ? totalWidth / 2 : textAnchor === 'end' ? totalWidth : 0);
  const parts: string[] = [];
  for (const group of groups) {
    const reflection = group.piece.reflection;
    if (!reflection || group.width <= 0 || group.isTab) {
      cursor += group.width;
      continue;
    }
    // CT_ReflectionEffect defaults sy to +100%; preserve positive authored
    // scales too, since they still describe a translated reflected copy.
    const scaleY = reflection.scaleY ?? 1;
    const distPx = (reflection.offsetEmu ?? 0) / EMU_PER_PX;
    const contactY = baselineY + descent;
    const angleRad = ((reflection.angleDeg ?? 0) * Math.PI) / 180;
    const offsetX = distPx * Math.cos(angleRad);
    const offsetY = distPx * Math.sin(angleRad);
    const startA = Math.max(0, Math.min(1, reflection.startOpacity ?? 1));
    const endA = Math.max(0, Math.min(1, reflection.opacity ?? 0));
    const endPosition = Math.max(0, Math.min(1, reflection.endPosition ?? 1));
    const startPosition = Math.max(0, Math.min(endPosition, reflection.startPosition ?? 0));
    const id = nextEffectId('reflection');
    const gradientId = `${id}-gradient`;
    const maskId = `${id}-mask`;
    const filterId = `${id}-blur`;
    const blurPx = Math.max(0, (reflection.blurEmu ?? 0) / EMU_PER_PX / 2);
    // The reference desktop app's default fade is the vertical near-to-far ramp used below.
    // For authored directions, use the DrawingML clockwise angle in the
    // objectBoundingBox coordinate system rather than silently dropping it.
    const fadeDirection = reflection.fadeDirection;
    const gradient =
      fadeDirection === undefined || fadeDirection === 90
        ? 'x1="0" y1="1" x2="0" y2="0"'
        : (() => {
            const radians = (fadeDirection * Math.PI) / 180;
            const dx = Math.cos(radians) / 2;
            const dy = Math.sin(radians) / 2;
            return `x1="${(0.5 + dx).toFixed(3)}" y1="${(0.5 + dy).toFixed(3)}" x2="${(0.5 - dx).toFixed(3)}" y2="${(0.5 - dy).toFixed(3)}"`;
          })();
    const defs =
      `<defs><linearGradient id="${gradientId}" ${gradient}>` +
      `<stop offset="0" stop-color="#fff" stop-opacity="${startA.toFixed(3)}"/>` +
      `<stop offset="${startPosition.toFixed(3)}" stop-color="#fff" stop-opacity="${startA.toFixed(3)}"/>` +
      `<stop offset="${endPosition.toFixed(3)}" stop-color="#fff" stop-opacity="${endA.toFixed(3)}"/>` +
      `<stop offset="1" stop-color="#fff" stop-opacity="${endA.toFixed(3)}"/>` +
      `</linearGradient>` +
      `<mask id="${maskId}" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#${gradientId})"/></mask>` +
      (blurPx > 0
        ? `<filter id="${filterId}" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="${fmt(blurPx)}"/></filter>`
        : '') +
      `</defs>`;
    const filter = blurPx > 0 ? ` filter="url(#${filterId})"` : '';
    const scaleX = reflection.scaleX ?? 1;
    const alignment = reflection.alignment ?? 'b';
    const anchorX =
      alignment === 'l' || alignment === 'tl' || alignment === 'bl'
        ? cursor
        : alignment === 'r' || alignment === 'tr' || alignment === 'br'
          ? cursor + group.width
          : cursor + group.width / 2;
    const anchorY =
      alignment === 'tl' || alignment === 't' || alignment === 'tr'
        ? baselineY - group.piece.sizePx
        : alignment === 'l' || alignment === 'ctr' || alignment === 'r'
          ? baselineY - group.piece.sizePx / 2
          : contactY;
    const skew =
      (reflection.skewX ?? 0) !== 0 || (reflection.skewY ?? 0) !== 0
        ? ` skewX(${fmt(reflection.skewX ?? 0)}) skewY(${fmt(reflection.skewY ?? 0)})`
        : '';
    const transform =
      `translate(${fmt(anchorX + offsetX)} ${fmt(anchorY + offsetY)})` +
      `${skew} scale(${fmt(scaleX)} ${fmt(scaleY)})` +
      ` translate(${fmt(-anchorX)} ${fmt(-anchorY)})`;
    const glyph = `<text x="${fmt(cursor)}" y="${fmt(baselineY)}" text-anchor="start" xml:space="preserve">${tspan(group)}</text>`;
    parts.push(
      `${defs}<g transform="${transform}" mask="url(#${maskId})"${filter} data-pptx-reflection="text" aria-hidden="true" pointer-events="none">${glyph}</g>`,
    );
    cursor += group.width;
  }
  return parts.join('');
};

const emitTextOuterEffects = (
  groups: readonly Group[],
  textAnchor: 'start' | 'middle' | 'end',
  x0: number,
  baselineY: number,
  nextId: (kind: EffectIdKind) => string,
): string => {
  const totalWidth = groups.reduce((sum, group) => sum + group.width, 0);
  let cursor =
    x0 - (textAnchor === 'middle' ? totalWidth / 2 : textAnchor === 'end' ? totalWidth : 0);
  const parts: string[] = [];
  for (const group of groups) {
    const shadow = group.piece.shadow;
    const glow = group.piece.glow;
    if (group.width <= 0 || group.isTab || (!shadow && !glow)) {
      cursor += group.width;
      continue;
    }
    const glyph = `<text x="${fmt(cursor)}" y="${fmt(baselineY)}" text-anchor="start" xml:space="preserve">${tspan(group)}</text>`;
    if (shadow) {
      const id = nextId('outer-shadow');
      const angle = ((shadow.angleDeg ?? 45) * Math.PI) / 180;
      const distance = (shadow.offsetEmu ?? 38100) / EMU_PER_PX;
      const blur = Math.max(0, (shadow.blurEmu ?? 50800) / EMU_PER_PX / 2);
      const glyphSize = renderedSizePxOf(group.piece);
      const pad = Math.max(1, distance + blur * 3);
      const color = shadow.color ?? '#000000';
      const opacity = Math.max(0, Math.min(1, shadow.opacity ?? 1));
      const defs =
        `<defs><filter id="${id}" filterUnits="userSpaceOnUse" x="${fmt(cursor - pad)}" y="${fmt(baselineY - glyphSize * 1.5 - pad)}" width="${fmt(group.width + pad * 2)}" height="${fmt(glyphSize * 2 + pad * 2)}">` +
        `<feGaussianBlur in="SourceAlpha" stdDeviation="${fmt(blur)}" result="shadowBlur"/>` +
        `<feOffset in="shadowBlur" dx="${fmt(Math.cos(angle) * distance)}" dy="${fmt(Math.sin(angle) * distance)}" result="shadowOffset"/>` +
        `<feFlood flood-color="${escapeXml(color)}" flood-opacity="${opacity.toFixed(3)}" result="shadowColor"/>` +
        `<feComposite in="shadowColor" in2="shadowOffset" operator="in"/>` +
        `</filter></defs>`;
      parts.push(
        `${defs}${glyph.replace('<text ', `<text filter="url(#${id})" aria-hidden="true" pointer-events="none" `)}`,
      );
    }
    if (glow) {
      const id = nextId('glow');
      const radius = Math.max(0, (glow.radiusEmu ?? 63500) / EMU_PER_PX);
      const glyphSize = renderedSizePxOf(group.piece);
      const pad = Math.max(1, radius * 2);
      const color = glow.color ?? '#FFFF00';
      const opacity = Math.max(0, Math.min(1, glow.opacity ?? 1));
      const defs =
        `<defs><filter id="${id}" filterUnits="userSpaceOnUse" x="${fmt(cursor - pad)}" y="${fmt(baselineY - glyphSize * 1.5 - pad)}" width="${fmt(group.width + pad * 2)}" height="${fmt(glyphSize * 2 + pad * 2)}">` +
        `<feMorphology in="SourceAlpha" operator="dilate" radius="${fmt(radius / 2)}" result="glowExpanded"/>` +
        `<feGaussianBlur in="glowExpanded" stdDeviation="${fmt(radius / 2)}" result="glowBlur"/>` +
        `<feFlood flood-color="${escapeXml(color)}" flood-opacity="${opacity.toFixed(3)}" result="glowColor"/>` +
        `<feComposite in="glowColor" in2="glowBlur" operator="in"/>` +
        `</filter></defs>`;
      parts.push(
        `${defs}${glyph.replace('<text ', `<text filter="url(#${id})" aria-hidden="true" pointer-events="none" `)}`,
      );
    }
    cursor += group.width;
  }
  return parts.join('');
};

const emitTextInnerShadows = (
  groups: readonly Group[],
  textAnchor: 'start' | 'middle' | 'end',
  x0: number,
  baselineY: number,
  nextId: (kind: EffectIdKind) => string,
): string => {
  const totalWidth = groups.reduce((sum, group) => sum + group.width, 0);
  let cursor =
    x0 - (textAnchor === 'middle' ? totalWidth / 2 : textAnchor === 'end' ? totalWidth : 0);
  const parts: string[] = [];
  for (const group of groups) {
    const shadow = group.piece.innerShadow;
    if (!shadow || group.width <= 0 || group.isTab) {
      cursor += group.width;
      continue;
    }
    const id = nextId('inner-shadow');
    const angle = ((shadow.angleDeg ?? 45) * Math.PI) / 180;
    const dx = ((shadow.offsetEmu ?? 38100) / EMU_PER_PX) * Math.cos(angle);
    const dy = ((shadow.offsetEmu ?? 38100) / EMU_PER_PX) * Math.sin(angle);
    const blurPx = Math.max(0, (shadow.blurEmu ?? 50800) / EMU_PER_PX / 2);
    const color = shadow.color ?? '#000000';
    const opacity = Math.max(0, Math.min(1, shadow.opacity ?? 1));
    const defs =
      `<defs><filter id="${id}" x="-25%" y="-25%" width="150%" height="150%">` +
      `<feGaussianBlur in="SourceAlpha" stdDeviation="${fmt(blurPx)}" result="innerBlur"/>` +
      `<feOffset in="innerBlur" dx="${fmt(dx)}" dy="${fmt(dy)}" result="innerOff"/>` +
      `<feComposite in="innerOff" in2="SourceAlpha" operator="arithmetic" k2="-1" k3="1" result="innerMask"/>` +
      `<feFlood flood-color="${escapeXml(color)}" flood-opacity="${opacity.toFixed(3)}" result="innerColor"/>` +
      `<feComposite in="innerColor" in2="innerMask" operator="in" result="innerOut"/>` +
      `<feComposite in="innerOut" in2="SourceAlpha" operator="in"/>` +
      `</filter></defs>`;
    const glyph = `<text x="${fmt(cursor)}" y="${fmt(baselineY)}" text-anchor="start" xml:space="preserve" filter="url(#${id})" aria-hidden="true" pointer-events="none">${tspan(group)}</text>`;
    parts.push(defs + glyph);
    cursor += group.width;
  }
  return parts.join('');
};

// The bevel overlay: the line's glyphs once more, filtered down to the light
// and shade a bevel adds, composited over whatever painted the glyphs (solid
// SVG text, the gradient/pattern fill layer, or the editor's HTML text).
//
// The glyph alpha, blurred by half the bevel width, rises from 0.5 at the
// glyph edge to ~1 the bevel width inside it; a component-transfer table
// maps that ramp onto the preset's height profile. Lighting the profile with
// a distant light and subtracting the flat-surface brightness splits it into
// a white highlight (slopes facing the light) and a black shade (slopes facing
// away); the plateau inside the bevel stays the fill color. Sharing one
// filter per line is safe because the bevel is a text-body property.
const emitTextBevel = (
  groups: readonly Group[],
  textAnchor: 'start' | 'middle' | 'end',
  x0: number,
  baselineY: number,
  nextId: (kind: EffectIdKind) => string,
): string => {
  const bevel = groups.find((g) => g.piece.bevel && !g.isTab && g.width > 0)?.piece.bevel;
  if (!bevel) return '';
  const id = nextId('bevel');
  const widthPx = bevel.widthEmu / EMU_PER_PX;
  const surfaceScale = (bevel.heightEmu / EMU_PER_PX) * bevel.relief;
  // Blurred alpha below 0.5 lies outside the glyph; the profile spans the rest.
  const table = [...bevel.profile.slice(1).map(() => 0), ...bevel.profile];
  const flat = Math.sin((bevel.elevationDeg * Math.PI) / 180);
  const lightGain = bevel.contrast / (1 - flat);
  const shadeGain = bevel.contrast / flat;
  const light = `<feDistantLight azimuth="${fmt(bevel.azimuthDeg)}" elevation="${fmt(bevel.elevationDeg)}"/>`;
  const specular = bevel.specular
    ? `<feSpecularLighting in="bevelHeight" surfaceScale="${fmt(surfaceScale)}" specularConstant="${fmt(bevel.specular.constant)}" specularExponent="${fmt(bevel.specular.exponent)}" lighting-color="#fff" result="bevelSpecular">${light}</feSpecularLighting>`
    : '';
  const defs =
    `<defs><filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB" data-pptx-bevel="1">` +
    `<feGaussianBlur in="SourceAlpha" stdDeviation="${fmt(widthPx / 2)}" result="bevelBlur"/>` +
    `<feComponentTransfer in="bevelBlur" result="bevelHeight"><feFuncA type="table" tableValues="${table.map(fmt).join(' ')}"/></feComponentTransfer>` +
    `<feDiffuseLighting in="bevelHeight" surfaceScale="${fmt(surfaceScale)}" diffuseConstant="1" lighting-color="#fff" result="bevelDiffuse">${light}</feDiffuseLighting>` +
    `<feColorMatrix in="bevelDiffuse" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 ${fmt(lightGain)} 0 0 0 ${fmt(-lightGain * flat)}" result="bevelLight"/>` +
    `<feColorMatrix in="bevelDiffuse" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${fmt(-shadeGain)} 0 0 0 ${fmt(shadeGain * flat)}" result="bevelShade"/>` +
    specular +
    `<feMerge result="bevelMerged"><feMergeNode in="bevelShade"/><feMergeNode in="bevelLight"/>${specular ? '<feMergeNode in="bevelSpecular"/>' : ''}</feMerge>` +
    `<feComposite in="bevelMerged" in2="SourceAlpha" operator="in"/>` +
    `</filter></defs>`;
  const beveled = groups.map((g) =>
    g.piece.bevel && !g.isTab ? g : { ...g, piece: unpaintedPiece(g.piece) },
  );
  const beveledText = lineText(beveled, textAnchor, x0, tspan);
  return `${defs}<text x="${fmt(beveledText.x)}" y="${fmt(baselineY)}" text-anchor="${beveledText.anchor}" xml:space="preserve" filter="url(#${id})" aria-hidden="true" pointer-events="none" data-pptx-bevel="text">${beveledText.body}</text>`;
};

// SVG baseline-shift sign convention: positive shifts the glyph UP (smaller
// y), so superscript is positive and subscript is negative. Underline geometry
// below reuses it (as a y offset in the opposite direction) so an underlined
// super/subscript run draws under the shifted glyphs, not the line's plain
// baseline.
const baselineShiftPxOf = (p: PieceInput): number => p.sizePx * p.baseline;

// A super/subscript run's glyphs render at this fraction of its authored
// size (see tspan()) — wavyPath reuses it so a wavy-underlined super/
// subscript run's wave is sized to the glyphs actually drawn, not the
// pre-shrink font size.
const SUPER_SUB_SIZE_RATIO = 0.65;
// Small caps keep authored uppercase glyphs at the run size and draw lowercase
// source letters as smaller capitals. OOXML leaves the exact face-specific
// scale to the renderer, so this is an explicit preview approximation rather
// than a claim about the reference desktop app's font metrics.
const SMALL_CAPS_LOWERCASE_RATIO = 0.8;
const renderedSizePxOf = (p: PieceInput): number =>
  p.sizePx *
  (p.baseline !== 0 ? SUPER_SUB_SIZE_RATIO : 1) *
  (p.smallCaps === true ? SMALL_CAPS_LOWERCASE_RATIO : 1);

// resvg does not support patterned text decorations. Draw the special styles
// as SVG geometry; ordinary single underlines still use the font's metrics.
const underlineStrokeWidth = (piece: PieceInput): number => {
  const size = renderedSizePxOf(piece);
  const heavy = piece.underline === 'heavy' || piece.underline.endsWith('Heavy');
  return Math.max(heavy ? 1 : 0.6, size * (heavy ? 0.09 : 0.06));
};

const underlineDashArray = (piece: PieceInput): string | null => {
  const underline = piece.underline;
  const scale = renderedSizePxOf(piece) / 10;
  const pattern = (values: number[]): string => values.map((value) => fmt(value * scale)).join(' ');
  switch (underline) {
    case 'dotted':
    case 'dottedHeavy':
      return pattern([1.5, 3]);
    case 'dash':
    case 'dashHeavy':
      return pattern([5, 3]);
    case 'dashLong':
    case 'dashLongHeavy':
      return pattern([9, 3]);
    case 'dotDash':
    case 'dotDashHeavy':
      return pattern([1.5, 3, 6, 3]);
    case 'dotDotDash':
    case 'dotDotDashHeavy':
      return pattern([1.5, 3, 1.5, 3, 6, 3]);
    default:
      return null;
  }
};

const underlineSegments = (group: Group, x: number): Array<{ x: number; width: number }> => {
  if (group.piece.underline !== 'words' || !/\s/.test(group.text)) {
    return [{ x, width: group.width }];
  }
  const segments: Array<{ x: number; width: number }> = [];
  let offset = 0;
  for (const part of group.parts) {
    if (!/^\s+$/u.test(part.text) && part.text.length > 0) {
      segments.push({ x: x + offset, width: part.width });
    }
    offset += part.width;
  }
  return segments;
};

const STRIKE_CENTER_EM = 0.3;
const STRIKE_THICKNESS_EM = 0.05;
const MIN_STRIKE_THICKNESS_PX = 0.6;

// Account for text-anchor before advancing by each measured group's width.
const emitTextDecorations = (
  groups: readonly Group[],
  textAnchor: 'start' | 'middle' | 'end',
  x0: number,
  baselineY: number,
): string => {
  const totalWidth = groups.reduce((sum, g) => sum + g.width, 0);
  const lineStartX =
    textAnchor === 'middle' ? x0 - totalWidth / 2 : textAnchor === 'end' ? x0 - totalWidth : x0;
  let cursor = lineStartX;
  const parts: string[] = [];
  for (const g of groups) {
    if (g.piece.strike === 'double' && !g.isTab && g.width > 0) {
      // SVG renderers do not reliably support text-decoration-style:double.
      // Use explicit strokes, with the same baseline shift as the glyphs.
      const size = renderedSizePxOf(g.piece);
      const center = baselineY - baselineShiftPxOf(g.piece) - size * STRIKE_CENTER_EM;
      const stroke = Math.max(MIN_STRIKE_THICKNESS_PX, size * STRIKE_THICKNESS_EM);
      for (const offset of [-stroke, stroke]) {
        parts.push(
          `<line x1="${fmt(cursor)}" x2="${fmt(cursor + g.width)}" y1="${fmt(center + offset)}" y2="${fmt(center + offset)}" stroke="${g.piece.fillHex}" stroke-width="${fmt(stroke)}"/>`,
        );
      }
    }
    if (
      g.piece.underline !== 'none' &&
      g.width > 0 &&
      (g.piece.underline !== 'sng' || g.piece.underlineHex !== undefined)
    ) {
      const size = renderedSizePxOf(g.piece);
      const baseline = baselineY - baselineShiftPxOf(g.piece);
      const y = baseline + size * WAVY_BASELINE_OFFSET_RATIO;
      const dash = underlineDashArray(g.piece);
      for (const segment of underlineSegments(g, cursor)) {
        if (g.piece.underline.startsWith('wavy')) {
          if (g.piece.underline === 'wavyDbl') {
            const offset = size * 0.08;
            parts.push(wavyPath(segment.x, segment.x + segment.width, baseline, g.piece, -offset));
            parts.push(wavyPath(segment.x, segment.x + segment.width, baseline, g.piece, offset));
          } else {
            parts.push(wavyPath(segment.x, segment.x + segment.width, baseline, g.piece));
          }
        } else {
          const stroke = underlineStrokeWidth(g.piece);
          const offsets = g.piece.underline === 'dbl' ? [-size * 0.08, size * 0.08] : [0];
          for (const offset of offsets) {
            const dashAttr = dash === null ? '' : ` stroke-dasharray="${dash}"`;
            parts.push(
              `<line x1="${fmt(segment.x)}" x2="${fmt(segment.x + segment.width)}" y1="${fmt(y + offset)}" y2="${fmt(y + offset)}" stroke="${g.piece.underlineHex ?? g.piece.fillHex}" stroke-width="${fmt(stroke)}"${dashAttr}/>`,
            );
          }
        }
      }
    }
    cursor += g.width;
  }
  return parts.join('');
};

const emitHighlights = (
  groups: readonly Group[],
  anchor: 'start' | 'middle' | 'end',
  x0: number,
  baselineY: number,
): string => {
  const width = groups.reduce((sum, group) => sum + group.width, 0);
  let x = x0 - (anchor === 'middle' ? width / 2 : anchor === 'end' ? width : 0);
  const backgrounds: string[] = [];
  for (const group of groups) {
    const metrics = group.highlightMetrics;
    if (group.piece.highlightHex && metrics && group.width > 0) {
      const scale =
        (group.piece.baseline === 0 ? 1 : SUPER_SUB_SIZE_RATIO) *
        (group.piece.smallCaps === true ? SMALL_CAPS_LOWERCASE_RATIO : 1);
      const y = baselineY - baselineShiftPxOf(group.piece) - metrics.a * scale;
      backgrounds.push(
        `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(group.width)}" height="${fmt((metrics.a + metrics.d) * scale)}" fill="${escapeXml(group.piece.highlightHex)}"/>`,
      );
    }
    x += group.width;
  }
  return backgrounds.join('');
};

// Calibrated purely for legibility at typical body-text sizes (no ground-truth
// wavy-underline spec to match — OOXML doesn't define the wave's geometry,
// only that it must render as one): amplitude and period scale with the
// run's font size, the wave sits a little below the baseline like a real
// underline, and the floors keep very small text from collapsing the wave
// into an illegible flat line.
const WAVY_AMPLITUDE_RATIO = 0.045;
const WAVY_AMPLITUDE_MIN_PX = 0.6;
const WAVY_PERIOD_RATIO = 0.18;
const WAVY_PERIOD_MIN_PX = 2;
const WAVY_BASELINE_OFFSET_RATIO = 0.12;

const wavyPath = (
  x1: number,
  x2: number,
  baselineY: number,
  piece: PieceInput,
  yOffset = 0,
): string => {
  const size = renderedSizePxOf(piece);
  const amp = Math.max(WAVY_AMPLITUDE_MIN_PX, size * WAVY_AMPLITUDE_RATIO);
  const period = Math.max(WAVY_PERIOD_MIN_PX, size * WAVY_PERIOD_RATIO);
  const y = baselineY + size * WAVY_BASELINE_OFFSET_RATIO + yOffset;
  let d = `M${fmt(x1)} ${fmt(y)}`;
  let cx = x1;
  let up = true;
  while (cx < x2 - 0.01) {
    const half = Math.min(period / 2, x2 - cx);
    const midX = cx + half;
    d += ` Q${fmt(cx + half / 2)} ${fmt(y + (up ? -amp : amp))} ${fmt(midX)} ${fmt(y)}`;
    cx = midX;
    up = !up;
  }
  const strokeWidth = underlineStrokeWidth(piece);
  return `<path d="${d}" stroke="${piece.underlineHex ?? piece.fillHex}" stroke-width="${fmt(strokeWidth)}" fill="none"/>`;
};

const sameReflection = (
  a: TextReflectionInput | undefined,
  b: TextReflectionInput | undefined,
): boolean =>
  (a === undefined) === (b === undefined) &&
  a?.blurEmu === b?.blurEmu &&
  a?.offsetEmu === b?.offsetEmu &&
  a?.angleDeg === b?.angleDeg &&
  a?.opacity === b?.opacity &&
  a?.startOpacity === b?.startOpacity &&
  a?.startPosition === b?.startPosition &&
  a?.endPosition === b?.endPosition &&
  a?.fadeDirection === b?.fadeDirection &&
  a?.scaleX === b?.scaleX &&
  a?.scaleY === b?.scaleY &&
  a?.skewX === b?.skewX &&
  a?.skewY === b?.skewY &&
  a?.alignment === b?.alignment &&
  a?.rotateWithShape === b?.rotateWithShape;

const sameInnerShadow = (
  a: TextInnerShadowInput | undefined,
  b: TextInnerShadowInput | undefined,
): boolean => {
  if (a === undefined || b === undefined) return a === b;
  return (
    a.color === b.color &&
    a.blurEmu === b.blurEmu &&
    a.offsetEmu === b.offsetEmu &&
    a.angleDeg === b.angleDeg &&
    a.opacity === b.opacity
  );
};

const sameShadow = (a: TextShadowInput | undefined, b: TextShadowInput | undefined): boolean => {
  if (a === undefined || b === undefined) return a === b;
  return (
    a.color === b.color &&
    a.blurEmu === b.blurEmu &&
    a.offsetEmu === b.offsetEmu &&
    a.angleDeg === b.angleDeg &&
    a.opacity === b.opacity
  );
};

const sameGlow = (a: TextGlowInput | undefined, b: TextGlowInput | undefined): boolean => {
  if (a === undefined || b === undefined) return a === b;
  return a.color === b.color && a.radiusEmu === b.radiusEmu && a.opacity === b.opacity;
};

const samePiece = (a: PieceInput, b: PieceInput): boolean =>
  a.family === b.family &&
  a.sizePx === b.sizePx &&
  a.bold === b.bold &&
  a.italic === b.italic &&
  a.letterSpacingPx === b.letterSpacingPx &&
  a.kerning === b.kerning &&
  a.fillHex === b.fillHex &&
  a.outlineHex === b.outlineHex &&
  a.outlineWidthPx === b.outlineWidthPx &&
  a.underlineHex === b.underlineHex &&
  a.highlightHex === b.highlightHex &&
  a.underline === b.underline &&
  a.strike === b.strike &&
  a.baseline === b.baseline &&
  a.smallCaps === b.smallCaps &&
  sameShadow(a.shadow, b.shadow) &&
  sameGlow(a.glow, b.glow) &&
  sameInnerShadow(a.innerShadow, b.innerShadow) &&
  sameReflection(a.reflection, b.reflection) &&
  a.href === b.href &&
  a.hrefTip === b.hrefTip;

const tspan = (g: Group, x?: number): string => {
  // An inline box keeps its advance in the text flow; emitInlineBoxes draws it.
  if (g.isTab || g.piece.inlineBox) return `<tspan dx="${fmt(g.width)}">&#8203;</tspan>`;
  const p = g.piece;
  const sizePx = renderedSizePxOf(p);
  const attrs: string[] = [
    ...(x === undefined ? [] : [`x="${fmt(x)}"`]),
    `font-family="${escapeXml(p.cssFamily ?? p.family)}"`,
    `font-size="${fmt(sizePx)}"`,
    `fill="${p.fillHex}"`,
  ];
  if (p.bold) attrs.push('font-weight="700"');
  if (p.italic) attrs.push('font-style="italic"');
  if (p.kerning !== undefined) attrs.push(`font-kerning="${p.kerning ? 'normal' : 'none'}"`);
  if (p.outlineHex !== undefined && (p.outlineWidthPx ?? 0) > 0) {
    // The reference desktop app centres a text outline on the glyph edge but draws the fill
    // over it, which `paint-order` reproduces; without it the stroke would eat
    // half the letterform.
    attrs.push(`stroke="${p.outlineHex}"`);
    attrs.push(`stroke-width="${fmt(p.outlineWidthPx!)}"`);
    attrs.push('paint-order="stroke fill"');
  }
  const decorations: string[] = [];
  // resvg ignores text-decoration-color. Explicit colors use the measured
  // underline line emitted separately, keeping glyphs and strike unchanged.
  if (p.underline === 'sng' && p.underlineHex === undefined) decorations.push('underline');
  if (p.strike === true) decorations.push('line-through');
  if (decorations.length) attrs.push(`text-decoration="${decorations.join(' ')}"`);
  if (p.letterSpacingPx !== 0) attrs.push(`letter-spacing="${fmt(p.letterSpacingPx)}"`);
  if (p.baseline !== 0) attrs.push(`baseline-shift="${fmt(baselineShiftPxOf(p))}"`);
  return `<tspan ${attrs.join(' ')}>${escapeXml(g.text)}</tspan>`;
};

// ---------------------------------------------------------------------------
// Greedy first-fit line breaking. Latin words may overflow an empty line when
// paragraph typography disables breaks inside them.

const wrapTokens = (
  tokens: Token[],
  wrap: boolean,
  firstAvail: number,
  avail: number,
  para: ParaInput,
  firstOffset: number,
): Token[][] => {
  const lines: Token[][] = [];
  let cur: Token[] = [];
  let lineW = 0; // width of every token pushed to cur (words + spaces)
  let trailingSpaceW = 0; // width of the trailing run of spaces
  let first = true;

  const trimTrailing = (): void => {
    while (cur.length > 0 && (cur[cur.length - 1]!.isSpace || cur[cur.length - 1]!.isBreak)) {
      cur.pop();
    }
  };
  const close = (): void => {
    const endingBreak = cur[cur.length - 1];
    trimTrailing();
    if (cur.length === 0 && endingBreak?.isBreak) cur.push(endingBreak);
    lines.push(cur);
    cur = [];
    lineW = 0;
    trailingSpaceW = 0;
    first = false;
  };

  // Suffix widths let the first fragment reserve the complete segment without
  // rescanning its remaining runs at every formatting boundary.
  const wordWidths = tokens.map((token) => token.width);
  for (let index = tokens.length - 2; index >= 0; index--) {
    if (tokens[index + 1]!.continuesSegment) wordWidths[index]! += wordWidths[index + 1]!;
  }

  for (let index = 0; index < tokens.length; index++) {
    const tok = tokens[index]!;
    if (tok.isBreak) {
      cur.push(tok);
      close();
      continue;
    }
    if (tok.isTab) {
      const position = lineW + (first ? firstOffset : 0);
      const stops = para.tabStops ?? [];
      let lo = 0;
      let hi = stops.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (stops[mid]!.positionPx <= position + 0.01) lo = mid + 1;
        else hi = mid;
      }
      const stop = stops[lo];
      // The reference desktop app on Mac defaults to one-inch intervals. Zero disables that grid.
      const interval = para.defaultTabSizePx ?? 96;
      const next =
        stop?.positionPx ??
        (interval > 0 ? (Math.floor(position / interval) + 1) * interval : position);
      const alignment = stop?.alignment ?? 'left';
      const offset =
        alignment === 'center'
          ? (tok.tabFieldWidth ?? 0) / 2
          : alignment === 'right'
            ? (tok.tabFieldWidth ?? 0)
            : alignment === 'decimal'
              ? (tok.tabDecimalWidth ?? 0)
              : 0;
      tok.width = Math.max(0, next - offset - position);
    }
    if (tok.isSpace) {
      cur.push(tok);
      lineW += tok.width;
      trailingSpaceW += tok.width;
      continue;
    }
    const limit = first ? firstAvail : avail;
    // `contentW` (text minus trailing spaces) only gates the empty-line guard:
    // a line of leading spaces must not force-break. The FIT TEST uses `lineW`
    // (which already includes the pending inter-word space), because once the
    // candidate word is appended that space becomes an internal space and
    // counts toward the line width — only the final trailing space at a real
    // break hangs (trimTrailing handles that). Measuring against `contentW`
    // here would discount one space per line and fit ~one extra word vs
    // LibreOffice's space-inclusive line measurement.
    const contentW = lineW - trailingSpaceW;
    const hasContent = contentW > 0;
    if (wrap && hasContent && !tok.continuesSegment && lineW + wordWidths[index]! > limit + 0.5) {
      close();
      cur.push(tok);
      lineW = tok.width;
    } else {
      // Trailing spaces become committed inter-word spaces.
      cur.push(tok);
      lineW += tok.width;
    }
    trailingSpaceW = 0;
  }
  trimTrailing();
  if (cur.length > 0) lines.push(cur);
  return lines;
};
