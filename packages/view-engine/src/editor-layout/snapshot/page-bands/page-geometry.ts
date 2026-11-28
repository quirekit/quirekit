import {
  resolveQuirePageGeometryForIndex,
  type QuirePageGeometry
} from "@quirekit/layout/pagination";
import type { QuireRect } from "@quirekit/renderer";
import type { QuirePageBand, QuirePageSection } from "../../../document-profile/types";
import { quirePageBandPaddingId } from "./source";
import type {
  QuirePageBandStorySourceLayout,
  ResolveQuirePageBandPageGeometryOptions
} from "./types";

/**
 * Resolves effective body frames after measuring the stories selected for page bands.
 *
 * The result remains a clone-safe page geometry value. First, even, and later
 * odd pages can therefore travel through the same page driver, checkpoint key,
 * and worker boundary as ordinary margin-derived geometry.
 *
 * @param options - Page model, base page geometry, and measured stories.
 * @returns Page geometry whose body variants respect measured band boundaries.
 */
export function resolveQuirePageBandPageGeometry(
  options: ResolveQuirePageBandPageGeometryOptions
): QuirePageGeometry {
  const leading = options.pageModel.leadingSection(options.documentNode);
  if (leading === null || options.sources.length === 0) {
    return options.pageGeometry;
  }
  const section = options.section ?? leading;
  if (options.pageModel.sectionPageGeometry(section, options.pageGeometry.pageRect) === undefined) {
    return options.pageGeometry;
  }

  const sources = new Map(options.sources.map((source) => [source.storyId, source]));
  const variant = (pageIndex: number) => resolveEffectiveBodyRect({ options, section, sources, pageIndex });
  return {
    ...options.pageGeometry,
    marginRectVariants: options.pageGeometry.marginRectVariants ?? options.pageGeometry.bodyRectVariants ?? {},
    bodyRectVariants: { first: variant(0), even: variant(1), odd: variant(2) }
  };
}

/** Inputs shared while resolving one representative physical page body. */
interface ResolveEffectiveBodyRectOptions {
  /** Top-level band-aware geometry request. */
  readonly options: ResolveQuirePageBandPageGeometryOptions;
  /** Section owning the page. */
  readonly section: QuirePageSection;
  /** Measured story sources keyed by persisted id. */
  readonly sources: ReadonlyMap<string, QuirePageBandStorySourceLayout>;
  /** Representative zero-based physical page index. */
  readonly pageIndex: number;
}

/**
 * Clamps a representative page body against measured band boundaries.
 *
 * @param input - Page selection, source layouts, and section.
 * @returns Effective body rectangle expressed in first-page coordinates.
 */
function resolveEffectiveBodyRect(input: ResolveEffectiveBodyRectOptions): QuireRect {
  const { pageGeometry, pageModel } = input.options;
  const pageOffset = input.pageIndex * (pageGeometry.pageRect.height + (pageGeometry.pageGap ?? 0));
  const { bodyRect } = resolveQuirePageGeometryForIndex(pageGeometry, input.pageIndex);
  const baseTop = bodyRect.y - pageOffset, baseBottom = baseTop + bodyRect.height;
  const headerBottom = resolveBandBoundary(input, "header");
  const footerTop = resolveBandBoundary(input, "footer");
  const bodyTop = pageModel.bandClampsBody(input.section, "header") && headerBottom !== null ? Math.max(baseTop, headerBottom) : baseTop;
  const bodyBottom = pageModel.bandClampsBody(input.section, "footer") && footerTop !== null ? Math.min(baseBottom, footerTop) : baseBottom;
  return { x: bodyRect.x, y: bodyTop, width: bodyRect.width, height: Math.max(0, bodyBottom - bodyTop) };
}

/**
 * Resolves the measured lower header or upper footer boundary for one page.
 *
 * @param input - Page selection and measured story inputs.
 * @param band - Band boundary to resolve.
 * @returns First-page-coordinate boundary, or `null` when no story is selected.
 */
function resolveBandBoundary(input: ResolveEffectiveBodyRectOptions, band: QuirePageBand): number | null {
  const { pageModel, documentNode, pageGeometry } = input.options;
  const storyId = pageModel.bandStory({ doc: documentNode, section: input.section, band, sectionPageIndex: input.pageIndex });
  const found = storyId === null ? undefined : input.sources.get(storyId);
  const source = found?.kind === band ? found : undefined;
  const padding = input.sources.get(quirePageBandPaddingId(band, source !== undefined));
  const distance = pageModel.bandDistance(input.section, band);
  if ((source ?? padding) === undefined || distance === null) return null;
  // The profile's padding is measured like a story and extends the band past its content.
  const height = (source?.layout.rect.height ?? 0) + (padding?.layout.rect.height ?? 0);
  const pageRect = pageGeometry.pageRect;
  return band === "header" ? pageRect.y + distance + height : pageRect.y + pageRect.height - distance - height;
}
