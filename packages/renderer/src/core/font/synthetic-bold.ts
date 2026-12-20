import { parseQuireFontPixelSize } from "./size";

/**
 * Outline width Word strokes synthesized bold with: 0.12pt plus 1/50 of the font size,
 * measured from its PDF output; WPS uses 1/35 of the size, within 10% of it at body sizes.
 *
 * @param size - Font size in CSS pixels.
 * @returns Outline width in CSS pixels.
 */
export function resolveQuireSyntheticBoldLineWidth(size: number): number {
  return 0.16 + size / 50;
}
/**
 * Extra advance Word gives each glyph of synthesized bold, beside the outline.
 *
 * Word's PDF output tracks bold SimSun 0.0194em wider than regular text at 10.5pt and 12pt,
 * so a bold run without a bold face fits fewer characters per line.
 *
 * @param font - CSS font shorthand of the text.
 * @param probe - Scratch-canvas owner and device scale.
 * @returns Extra advance per glyph in CSS pixels, or undefined when the bold paints as is.
 */
export function resolveQuireSyntheticBoldAdvance(font: string, probe: QuireSyntheticBoldProbe): number | undefined {
  const size = resolveQuireSyntheticBold(font, probe) === undefined ? null : parseQuireFontPixelSize(font);
  return size === null ? undefined : size / 51;
}
/** Bold weights in a CSS font shorthand. */
const boldWeight = /(?:^|\s)(?:bold|[6-9]00)(?=\s)/u;
/** Probe text mixing CJK and Latin glyphs; proportional Latin letters change advance in a designed bold face. */
const probeText = "永国方Hill";
/** Ink above the target beyond which an equal-width bold is a designed face, such as a monospace bold. */
const designedBoldInkRatio = 1.15;
/** Probe results: pixel ratio and bold font shorthand → whether it needs synthesis. */
const cache = new Map<string, boolean>();
/** Upper bound on cached font shorthands. */
const cacheLimit = 256;

/** How to paint one bold text command whose family has no visible bold. */
export interface QuireSyntheticBold {
  /** Font shorthand at regular weight, so the outline does not stack on the browser's own bold. */
  readonly font: string;
  /** Same-color outline width, in the command's coordinate units. */
  readonly lineWidth: number;
}

/** Where and at which device scale a backend paints text. */
export interface QuireSyntheticBoldProbe {
  /** Document creating scratch canvases; an OffscreenCanvas is used without one. */
  readonly ownerDocument?: Document | undefined;
  /** Device pixels per unit of the command's font size. */
  readonly pixelRatio: number;
}

/**
 * Decides whether a bold text command needs synthesized bold, matching word processors.
 *
 * Browsers embolden faces without a bold design, but by an amount that depends on device
 * pixel size: almost nothing at body sizes on standard screens and more than Word at large
 * ones. A family whose bold keeps every advance width and adds less ink than a designed bold
 * has no bold face; it is painted at regular weight with Word's outline at every size.
 * Designed bold faces change advances or ink and stay untouched.
 *
 * @param font - CSS font shorthand of the text command.
 * @param probe - Scratch-canvas owner and device scale.
 * @returns Regular-weight font and outline width, or undefined when the bold paints as is.
 */
export function resolveQuireSyntheticBold(font: string, probe: QuireSyntheticBoldProbe): QuireSyntheticBold | undefined {
  if (!boldWeight.test(font)) return undefined;
  const size = parseQuireFontPixelSize(font);
  if (size === null || !(size > 0)) return undefined;
  const regular = font.replace(boldWeight, " ").trim();
  const pixelRatio = probe.pixelRatio > 0 ? probe.pixelRatio : 1;
  const key = `${pixelRatio}\u0000${font}`;
  let needed = cache.get(key);
  if (needed === undefined) {
    // Phase: measure at device pixels, where the browser's synthesis strength is decided.
    const deviceSize = size * pixelRatio;
    const bold = ink(probe.ownerDocument, font, deviceSize);
    const target = ink(probe.ownerDocument, regular, deviceSize, resolveQuireSyntheticBoldLineWidth(size) * pixelRatio);
    if (bold === undefined || target === undefined || target.coverage === 0) return undefined;
    needed = Math.abs(bold.advance - target.advance) < 0.01 * pixelRatio
      && bold.coverage < target.coverage * designedBoldInkRatio;
    // A family that is still loading measures its fallback; probe again later.
    if (isFontSettled(probe.ownerDocument, font) && cache.size < cacheLimit) cache.set(key, needed);
  }
  return needed ? { font: regular, lineWidth: resolveQuireSyntheticBoldLineWidth(size) } : undefined;
}

/**
 * @param ownerDocument - Document whose font set is consulted.
 * @param font - CSS font shorthand.
 * @returns Whether the faces are loaded; a shorthand the font set cannot parse counts as settled.
 */
function isFontSettled(ownerDocument: Document | undefined, font: string): boolean {
  try {
    return ownerDocument?.fonts?.check?.(font, probeText) !== false;
  } catch {
    return true;
  }
}

/** What one probe paint covers. */
interface ProbeInk {
  /** Summed pixel coverage. */
  readonly coverage: number;
  /** Advance width of the probe text in device pixels. */
  readonly advance: number;
}

/**
 * @param ownerDocument - Document creating the scratch canvas; an OffscreenCanvas is used without one.
 * @param font - Font shorthand whose size the probe replaces with `size`.
 * @param size - Device font size in pixels.
 * @param outline - Optional same-color outline width in device pixels.
 * @returns Summed coverage and advance width of the probe text, or undefined without pixel access.
 */
function ink(ownerDocument: Document | undefined, font: string, size: number, outline?: number): ProbeInk | undefined {
  if (size > 512) return undefined;
  const width = Math.ceil(size * 4 + 8), height = Math.ceil(size * 1.6);
  const canvas = ownerDocument ? ownerDocument.createElement("canvas")
    : typeof OffscreenCanvas === "function" ? new OffscreenCanvas(width, height) : undefined;
  if (!canvas) return undefined;
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!context) return undefined;
  context.font = font.replace(/[\d.]+px/u, `${size}px`);
  context.fillStyle = "#000";
  context.fillText(probeText, 4, size * 1.2);
  if (outline !== undefined) {
    context.strokeStyle = "#000";
    context.lineWidth = outline;
    context.strokeText(probeText, 4, size * 1.2);
  }
  try {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let coverage = 0;
    for (let index = 3; index < pixels.length; index += 4) coverage += pixels[index]!;
    return { coverage: coverage / 255, advance: context.measureText(probeText).width };
  } catch {
    return undefined;
  } finally {
    canvas.width = 0; canvas.height = 0;
  }
}
