import { defaultQuireTextMeasurer, type QuireTextMeasurer } from "@quirekit/layout/text";
import { parseQuireFontPixelSize, QuireBrowserTextMetricsCache, tryCreateQuireBrowserTextMeasurer } from "@quirekit/renderer";
import {
  createBrowserFontMeasurementRevision
} from "../shared/text-measurement";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/** Text made only of U+FFFC, which stands for inline objects that draw themselves. */
const objectPlaceholders = /^\uFFFC+$/u;

/** Default number of browser text width reads retained, matching the Canvas metrics cache. */
const DEFAULT_SVG_BROWSER_TEXT_WIDTH_CACHE_SIZE = 32_768;

/** Browser-backed text measurer owned by an SVG mounted view. */
export interface SvgBrowserTextMeasurer extends QuireTextMeasurer {
  /** Explicitly clears measurements after already-loaded faces are registered. */
  /** @param relayout - Whether to schedule a relayout; defaults to true. */
  invalidate(relayout?: boolean): void;
  /** Clears measurements only when the loaded font faces changed since the last clear. */
  /** @param relayout - Whether to schedule a relayout; defaults to true. */
  invalidateIfFontSetChanged(relayout?: boolean): void;
  /** Removes the hidden SVG probe surface from the document. */
  destroy(): void;
}

/** Options used to create an SVG browser text measurer. */
export interface CreateSvgBrowserTextMeasurerOptions {
  /** Document that owns the hidden SVG probe surface. */
  readonly ownerDocument: Document;
  /** Fallback measurer used only when browser metrics are unavailable. */
  readonly fallbackMeasurer?: QuireTextMeasurer | undefined;
  /** Maximum browser width reads to cache; pass 0 to disable caching. */
  readonly widthCacheSize?: number | undefined;
  /** Requests fresh mounted layout after browser font metrics change. */
  readonly onFontSetChange?: (() => void) | undefined;
}

/**
 * Creates a browser-backed text measurer from a hidden SVG text probe.
 *
 * The returned measurer is intentionally narrow: browser reads replace the
 * inline width used by wrapping, while the shared browser reader supplies font
 * boxes and normal line height. The fallback `shapeRun()` is not exposed because shaped
 * advances would otherwise take precedence over browser widths during wrapping.
 *
 * @param options - Owner document and optional fallback measurer.
 * @returns Browser-backed SVG text measurer.
 */
export function createSvgBrowserTextMeasurer(
  options: CreateSvgBrowserTextMeasurerOptions
): SvgBrowserTextMeasurer {
  const fallbackMeasurer = options.fallbackMeasurer ?? defaultQuireTextMeasurer;
  const verticalMetricsReader = tryCreateQuireBrowserTextMeasurer({
    ownerDocument: options.ownerDocument
  });
  const probe = createSvgBrowserTextProbe(options.ownerDocument);
  // Every layout pass reads each run again; a cache smaller than the document turns those reads into DOM work.
  const widthCache = new QuireBrowserTextMetricsCache<number>(options.widthCacheSize
    ?? DEFAULT_SVG_BROWSER_TEXT_WIDTH_CACHE_SIZE);
  const fontRevision = createBrowserFontMeasurementRevision(
    options.ownerDocument,
    (relayout) => {
      widthCache.clear();
      verticalMetricsReader?.clear();
      if (relayout) options.onFontSetChange?.();
    }
  );

  const measurer: SvgBrowserTextMeasurer = {
    get version(): number {
      return (fallbackMeasurer.version ?? 0) + fontRevision.version;
    },
    measureText(text, font) {
      fontRevision.noteMeasuredFont(font);
      const fallbackMetrics = verticalMetricsReader?.measureText(text, font)
        ?? fallbackMeasurer.measureText(text, font);
      // Object placeholders paint no glyph; a DOM read would only start a face download and a relayout.
      if (objectPlaceholders.test(text)) return fallbackMetrics;
      const cachedWidth = widthCache.get(font, text);
      const measuredWidth = cachedWidth ?? measureSvgBrowserTextWidth(probe.text, text, font);
      if (measuredWidth !== null && cachedWidth === undefined) widthCache.set(font, text, measuredWidth);

      return {
        ...fallbackMetrics,
        width: measuredWidth ?? fallbackMetrics.width
      };
    },
    invalidate(relayout) {
      fontRevision.invalidate(relayout);
    },
    invalidateIfFontSetChanged(relayout) {
      fontRevision.invalidateIfChanged(relayout);
    },
    destroy() {
      fontRevision.destroy();
      widthCache.clear();
      verticalMetricsReader?.clear();
      probe.svg.remove();
    }
  };

  return measurer;
}

/** Hidden SVG probe surface used for text measurement. */
interface SvgBrowserTextProbe {
  /** Hidden SVG root appended to the owner document. */
  readonly svg: SVGSVGElement;
  /** Text node measured by browser-native SVG text APIs. */
  readonly text: SVGTextContentElement;
}

/**
 * Creates and attaches the hidden SVG text measurement probe.
 *
 * @param ownerDocument - Document that should own the hidden probe.
 * @returns Hidden SVG probe elements.
 */
function createSvgBrowserTextProbe(ownerDocument: Document): SvgBrowserTextProbe {
  const svg = ownerDocument.createElementNS(SVG_NAMESPACE, "svg");
  const text = ownerDocument.createElementNS(
    SVG_NAMESPACE,
    "text"
  ) as SVGTextContentElement;

  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.style.position = "absolute";
  svg.style.left = "-10000px";
  svg.style.top = "-10000px";
  svg.style.width = "1px";
  svg.style.height = "1px";
  svg.style.overflow = "hidden";
  svg.style.visibility = "hidden";
  svg.style.pointerEvents = "none";
  text.style.whiteSpace = "pre";
  svg.appendChild(text);
  (ownerDocument.body ?? ownerDocument.documentElement).appendChild(svg);

  return { svg, text };
}

/**
 * Reads browser-native width for one text/font pair.
 *
 * @param textElement - Hidden SVG text element used for measurement.
 * @param text - Text content to measure.
 * @param font - CSS font shorthand used for measurement.
 * @returns Browser-measured text width, or null when the read fails.
 */
function measureSvgBrowserTextWidth(
  textElement: SVGTextContentElement,
  text: string,
  font: string
): number | null {
  try {
    textElement.textContent = text;
    textElement.style.font = font;
    // A larger probe transform reduces device-space rounding while preserving
    // the source font and its optical sizing. SVG returns local coordinates,
    // so the measured width already excludes this scale. Bound the effective
    // font size to avoid browser limits for unusually large document fonts.
    const fontSize = parseQuireFontPixelSize(font);
    const scale = fontSize !== null && fontSize > 0
      ? Math.max(1, Math.min(128, 4_096 / fontSize))
      : 1;
    textElement.setAttribute("transform", `scale(${scale})`);

    const width = textElement.getComputedTextLength();

    return Number.isFinite(width) ? width : null;
  } catch {
    return null;
  }
}
