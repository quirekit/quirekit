import { doesQuireRectIntersectAny } from "@quirekit/renderer";
import type { QuireLayoutDocument } from "../../../layout/engine/types";
import { instantiateBandDrawings } from "../word-drawing-text/page-fields";
import { appendQuireStoryDrawingProducts } from "./drawings";
import { createQuirePageBandStoryInstance } from "./occurrence";
import type { AttachQuirePageBandInstancesOptions, QuirePageBandStoryInstanceResult } from "./types";
import { omitPageBandRanges } from "./omit";

/**
 * Attaches repeated page-local header/footer story layout occurrences.
 *
 * @param options - Persisted source document, body pages, and canonical stories.
 * @returns Layout document with story occurrences appended after body content.
 */
export function attachQuirePageBandInstances(
  options: AttachQuirePageBandInstancesOptions
): QuireLayoutDocument {
  const { pageModel } = options;
  const leading = pageModel.leadingSection(options.documentNode);
  if (
    leading === null
    || options.layoutDocument.pages.length === 0
    || options.sources.length === 0
  ) {
    return options.layoutDocument;
  }

  const section = options.sectionContext?.section ?? leading;
  const sources = new Map(options.sources.map((source) => [source.storyId, source]));
  const occurrences: QuirePageBandStoryInstanceResult[] = [];
  const paginationTextDiagnostics = [...options.layoutDocument.paginationTextDiagnostics ?? []];

  for (const page of options.layoutDocument.pages) {
    if (options.sectionContext?.sharesFirstPage === true && page.pageIndex === options.sectionContext.pageIndexOffset) {
      continue;
    }
    // Like body projection, occurrences exist only for windowed pages; a window
    // change reprojects and instantiates the newly visible pages.
    if (options.clipRects !== undefined && !doesQuireRectIntersectAny(page.pageRect, options.clipRects)) {
      continue;
    }
    const pageIndex = page.pageIndex - (options.sectionContext?.pageIndexOffset ?? 0);
    for (const kind of ["header", "footer"] as const) {
      const storyId = pageModel.bandStory({
        doc: options.documentNode,
        section,
        band: kind,
        sectionPageIndex: pageIndex
      });
      const source = storyId === null
        ? undefined
        : sources.get(storyId);
      if (source === undefined || source.kind !== kind) {
        continue;
      }

      const distance = pageModel.bandDistance(section, kind);
      if (distance === null) {
        continue;
      }

      // The band and the drawings it owns share one numbering context, even
      // after a section restart or a change to the visible page window.
      const facts = {
        pageIndex,
        physicalPageIndex: page.pageIndex,
        pageCount: options.sectionContext?.pageCount() ?? options.layoutDocument.pages.length,
        sectionNumber: options.sectionContext?.sectionNumber ?? 1,
        sectionPageCount: options.sectionContext?.sectionPageCount?.() ?? options.layoutDocument.pages.length,
        documentNode: options.documentNode,
        bodyRanges: options.sectionContext?.pageBodyRanges?.(page.pageIndex) ?? [page.range]
      };
      const band = omitPageBandRanges(source, options.sectionContext?.omittedBandRanges);
      const result = createQuirePageBandStoryInstance(
        instantiateBandDrawings(band, facts, section, options, paginationTextDiagnostics),
        kind,
        {
          position: options.sectionContext?.section.position ?? 0,
          nodeType: section.nodeType,
          ...(section.stableId === null ? {} : { stableId: section.stableId })
        },
        page,
        distance,
        section,
        facts.pageCount,
        options.textMeasurer,
        pageModel,
        pageIndex,
        undefined,
        facts
      );
      occurrences.push(result);
      paginationTextDiagnostics.push(...result.paginationTextDiagnostics ?? []);
    }
  }

  return occurrences.length === 0
    ? options.layoutDocument
    : appendQuireStoryDrawingProducts({
        ...options.layoutDocument,
        children: [...options.layoutDocument.children, ...occurrences.map(result => result.instance)],
        ...(paginationTextDiagnostics.length === 0 ? {} : { paginationTextDiagnostics })
      }, occurrences);
}
