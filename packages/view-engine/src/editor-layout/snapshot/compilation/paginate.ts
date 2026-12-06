import type { QuirePageSection } from "../../../document-profile/types";
import type { QuireLayoutSnapshotOptions } from "../../types";
import { prepareQuireLayoutDocumentPagination } from "../../../layout/engine/pagination";
import { resolveQuireDocumentProfile } from "../../../document-profile";
import { resolveQuirePageBandPageGeometry } from "../page-bands";
import { appendQuirePageEndnotes, collectQuireStoryLineBottoms } from "../page-notes";
import { quireDefaultLayoutBlockHeight } from "../constants";
import { traceQuireLayoutStage } from "../trace";
import type { SectionLayoutContext, SectionLayoutSource } from "../sections/types";
import type { QuireInfiniteLayoutCompilation } from "./types";

/**
 * Paginates one measured body without invoking extension source callbacks.
 * @param options - Exact section inputs and pagination invalidation.
 * @param compilation - Body and already measured auxiliary stories.
 * @param leadingSection - Effective section of a single-flow document.
 * @param sectionContext - Multi-section page identity and offset.
 * @returns Complete source pages ready for feedback or final window projection.
 */
export function paginateQuireLayoutPart(options: QuireLayoutSnapshotOptions, compilation: QuireInfiniteLayoutCompilation,
  leadingSection: QuirePageSection | null, sectionContext?: SectionLayoutContext): SectionLayoutSource {
  const { pageModel } = resolveQuireDocumentProfile(options.editor?.extensionManager);
  const { document, pageBandSources, footnoteSources, endnoteSources } = compilation;
  const paginationPageGeometry = options.pageGeometry === undefined ? undefined
    : resolveQuirePageBandPageGeometry({ documentNode: options.state.doc, pageGeometry: options.pageGeometry,
      sources: pageBandSources, section: sectionContext?.section, pageModel });
  let paginatedDocument = traceQuireLayoutStage(options.trace, "layout:paginate", () =>
    paginationPageGeometry === undefined ? document : prepareQuireLayoutDocumentPagination({
      ...options, document, collectSourceFragments: false, pageGeometry: paginationPageGeometry,
      notes: footnoteSources.map(source => ({ id: source.noteId, referencePosition: source.referencePosition,
        height: source.layout.rect.height, lines: collectQuireStoryLineBottoms(source.layout), noticeHeight: source.continuationNotice?.rect.height })),
      noteSeparatorHeight: quireDefaultLayoutBlockHeight,
      noteContinuationSeparatorHeight: quireDefaultLayoutBlockHeight
    }));
  if (paginationPageGeometry !== undefined) paginatedDocument = appendQuirePageEndnotes(paginatedDocument, endnoteSources, paginationPageGeometry);
  if (sectionContext) paginatedDocument = { ...paginatedDocument,
    pages: paginatedDocument.pages.map(page => ({ ...page, pageIndex: page.pageIndex + sectionContext.pageIndexOffset })) };
  return { options, leadingSection, compilation, paginationPageGeometry, paginatedDocument };
}
