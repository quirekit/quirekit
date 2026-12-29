import { parseQuireFontPixelSize } from "../../core/font/size";
import type { BrowserFontLineMetrics, BrowserNormalLineHeightReader, QuireBrowserFontFaceMetrics } from "./types";

/** Size a font box is read at: a browser rounds the box to whole pixels, which is a thousandth of an em here. */
const faceReferenceSize = 1000;

const normalLineHeightSample = "Hg";
const hanLineHeightSample = "田";
const kanaLineHeightSample = "あ";
const hangulLineHeightSample = "한";

/**
 * Creates a bounded browser-normal line-height reader.
 *
 * @param ownerDocument - Document that owns temporary probes.
 * @param maxEntries - Maximum font entries retained by the cache.
 * @param context - Canvas context reading font boxes; its font is left changed.
 * @returns Cached reader with an explicit invalidation lifecycle.
 */
export function createBrowserNormalLineHeightReader(
  ownerDocument: Document,
  maxEntries: number,
  context: Pick<CanvasRenderingContext2D, "font" | "measureText">
): BrowserNormalLineHeightReader {
  const cache = new Map<string, BrowserFontLineMetrics>();
  const faces = new Map<string, QuireBrowserFontFaceMetrics | undefined>();

  /**
   * @param font - CSS font shorthand. @param sample - Glyph sample of the script.
   * @returns Unrounded font box at the font's size, or undefined when the browser reports none.
   */
  const measureFace = (font: string, sample: string): QuireBrowserFontFaceMetrics | undefined => {
    const size = parseQuireFontPixelSize(font);
    if (size === null) return undefined;
    const reference = font.replace(/\d*\.?\d+px(?:\/\S+)?/u, `${faceReferenceSize}px`);
    const key = `${reference}\u0000${sample}`;
    if (!faces.has(key)) {
      context.font = reference;
      const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = context.measureText(sample);
      const lineHeight = measureBrowserNormalLineHeight(ownerDocument, reference, sample);
      writeCachedEntry(faces, key, typeof ascent === "number" && typeof descent === "number" && lineHeight !== undefined
        ? { ascent, descent, lineHeight } : undefined, maxEntries);
    }
    const face = faces.get(key);
    const scale = size / faceReferenceSize;
    return face && { ascent: face.ascent * scale, descent: face.descent * scale, lineHeight: face.lineHeight * scale };
  };

  return {
    measure(font, text) {
      const sample = resolveBrowserNormalLineHeightSample(text);
      const key = `${font}\u0000${sample}`;
      const cached = cache.get(key);
      if (cached !== undefined) {
        cache.delete(key);
        cache.set(key, cached);
        return cached;
      }

      const lineHeight = measureBrowserNormalLineHeight(
        ownerDocument,
        font,
        sample
      );
      const face = measureFace(font, sample);
      const metrics = { ...(lineHeight === undefined ? {} : { lineHeight }), ...(face === undefined ? {} : { face }) };
      writeCachedEntry(cache, key, metrics, maxEntries);
      return metrics;
    },
    clear() {
      faces.clear();
      cache.clear();
    }
  };
}

/**
 * Measures the browser-used `line-height: normal` for one CSS font token.
 *
 * Canvas text metrics expose glyph boxes but not the font line gap. A detached
 * DOM probe supplies that missing host capability without leaking browser
 * globals into consumer-neutral layout packages.
 *
 * @param ownerDocument - Document that owns the temporary probe.
 * @param font - CSS font shorthand used by layout and paint.
 * @param sample - Script-specific glyph sample selecting the painted fallback face.
 * @returns Positive browser line height, or undefined when unavailable.
 */
export function measureBrowserNormalLineHeight(
  ownerDocument: Document,
  font: string,
  sample = normalLineHeightSample
): number | undefined {
  let probe: HTMLElement | undefined;

  try {
    const host = ownerDocument.body ?? ownerDocument.documentElement;
    if (host === null) {
      return undefined;
    }

    probe = ownerDocument.createElement("span");
    probe.textContent = sample;
    probe.style.position = "absolute";
    probe.style.left = "-10000px";
    probe.style.top = "-10000px";
    probe.style.visibility = "hidden";
    probe.style.pointerEvents = "none";
    probe.style.whiteSpace = "nowrap";
    probe.style.font = font;
    probe.style.lineHeight = "normal";
    host.appendChild(probe);

    const lineHeight = probe.getBoundingClientRect().height;
    return Number.isFinite(lineHeight) && lineHeight > 0
      ? lineHeight
      : undefined;
  } catch {
    return undefined;
  } finally {
    if (typeof probe?.remove === "function") {
      probe.remove();
    }
  }
}

/**
 * Lists the glyph samples that measuring the given text probes for normal line heights.
 *
 * Hosts that preload web fonts before layout add these characters, so the probes do not
 * start further face downloads after the faces for the text itself are ready.
 *
 * @param text - Text a document will measure.
 * @returns Distinct samples, one per script present in the text.
 */
export function readQuireNormalLineHeightSamples(text: string): string {
  let samples = "";
  if (/\p{Script=Han}/u.test(text)) samples += hanLineHeightSample;
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) samples += kanaLineHeightSample;
  if (/\p{Script=Hangul}/u.test(text)) samples += hangulLineHeightSample;
  if (/[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text)) samples += normalLineHeightSample;
  return samples;
}

/**
 * Selects one bounded script sample for the browser-normal line-height cache.
 *
 * The same CSS stack can resolve Latin and East Asian glyphs to different
 * faces. Cache identity therefore includes the script sample while equivalent
 * characters in one script share a stable representative.
 *
 * @param text - Text whose painted fallback face must supply the line strut.
 * @returns Stable representative for the first vertical-metric script in text.
 */
function resolveBrowserNormalLineHeightSample(text: string): string {
  if (/\p{Script=Han}/u.test(text)) return hanLineHeightSample;
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) {
    return kanaLineHeightSample;
  }
  if (/\p{Script=Hangul}/u.test(text)) return hangulLineHeightSample;
  return normalLineHeightSample;
}

/**
 * Stores one font's metrics and evicts oldest entries beyond the limit.
 *
 * @param cache - Cache keyed by CSS font.
 * @param font - CSS font key to write.
 * @param value - Measured metrics, including unsupported results.
 * @param maxEntries - Maximum entries retained by the cache.
 */
function writeCachedEntry<Value>(
  cache: Map<string, Value>,
  font: string,
  value: Value,
  maxEntries: number
): void {
  if (maxEntries <= 0) {
    return;
  }

  cache.set(font, value);
  while (cache.size > maxEntries) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) {
      break;
    }
    cache.delete(oldest);
  }
}
