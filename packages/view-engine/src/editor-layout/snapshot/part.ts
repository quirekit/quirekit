import type { QuireLayoutSnapshotOptions } from "../types";
import type { SectionLayoutContext, SectionLayoutProduct, SectionLayoutSource } from "./sections/types";
import type { QuireLayoutProduct } from "./reuse/types";
import type { QuireRetainedBlockLayoutGraph } from "../../layout/retained-block";
import { projectQuireLayoutDocumentToPages } from "../../layout/engine/pagination/projection";
import { createQuirePageBodyProjections } from "../../layout/engine/pagination/projection/page";
import { attachQuirePageLineNumbers, resolveQuirePageVerticalShifts, type QuireLineNumberPlan, type QuirePageVerticalShift } from "@quirekit/layout/pagination";
import { resolveQuireSectionLineNumbers } from "./line-numbers";
import { captureQuireLayoutProjectionSignature } from "./reuse/inputs";
import { compileQuireInfiniteLayoutDocument } from "./document";
import { traceQuireLayoutStage } from "./trace";
import { resolveQuireDocumentProfile } from "../../document-profile";
import { attachQuirePageBandInstances } from "./page-bands";
import { attachQuireWordDrawingTextInstances, type QuireWordDrawingTextStorySourceLayout } from "./word-drawing-text";
import { attachQuirePageEndnoteInstances, attachQuirePageFootnoteInstances } from "./page-notes";
import { quireDefaultLayoutBlockHeight } from "./constants";
import { normalizeQuirePositiveAreaRects } from "@quirekit/renderer";
import type { QuireStorySourceTable } from "./story-sources";
import { convergeQuirePageWrap } from "./page-wrap/converge";
import { paginateQuireLayoutPart } from "./compilation/paginate";

/** @param options - Complete source state and physical geometry. @param retainedBlockGraph - Optional single-section cache. @param sectionContext - Multi-section identity and field context. @param occurrenceValues - Candidate text before measurement. @param stories - Story sources shared by the build's passes. @returns Paginated source and retained projector. */
export function compileLayoutPart(options: QuireLayoutSnapshotOptions, retainedBlockGraph?: QuireRetainedBlockLayoutGraph, sectionContext?: SectionLayoutContext, occurrenceValues?: ReadonlyMap<string, string>, stories?: QuireStorySourceTable): SectionLayoutProduct {
  return bindLayoutPart(compileLayoutPartSource(options, retainedBlockGraph, sectionContext, occurrenceValues, stories), sectionContext);
}

/** @param options - Complete source state and physical geometry. @param retainedBlockGraph - Optional single-section cache. @param sectionContext - Multi-section identity; only its section, page offset and document end are read. @param occurrenceValues - Candidate text before measurement. @param stories - Story sources shared by the build's passes. @returns Measured and paginated section source, independent of later sections. */
export function compileLayoutPartSource(options: QuireLayoutSnapshotOptions, retainedBlockGraph?: QuireRetainedBlockLayoutGraph, sectionContext?: SectionLayoutContext, occurrenceValues?: ReadonlyMap<string, string>, stories?: QuireStorySourceTable): SectionLayoutSource {
  const { pageModel } = resolveQuireDocumentProfile(options.editor?.extensionManager);
  const leadingSection = pageModel.leadingSection(options.state.doc);
  const pageGeometry = options.pageGeometry
    ?? (leadingSection === null ? undefined : pageModel.sectionPageGeometry(leadingSection, options.viewportRect));
  const resolvedOptions = pageGeometry === undefined || pageGeometry === options.pageGeometry
    ? options
    : { ...options, pageGeometry };
  let source!: SectionLayoutSource;
  compileQuireInfiniteLayoutDocument(resolvedOptions, retainedBlockGraph,
    sectionContext?.section.index, sectionContext?.endsDocument ?? true, occurrenceValues, stories,
    (compilation, reflow) => {
      const baseline = paginateQuireLayoutPart(resolvedOptions, compilation, leadingSection, sectionContext);
      source = convergeQuirePageWrap(baseline, slots => paginateQuireLayoutPart({
        ...resolvedOptions, layoutDirtyRange: undefined, paginationCheckpointStore: undefined
      }, { ...compilation, document: reflow(slots) }, leadingSection, sectionContext));
      return source.compilation;
    });
  return source;
}

/** @param source - Compiled section source. @param sectionContext - Page context of the current compile, read lazily by projection. @returns Retained product whose projector uses this context's whole-document totals. */
export function bindLayoutPart(source: SectionLayoutSource, sectionContext?: SectionLayoutContext): SectionLayoutProduct {
  const { pageModel, drawingModel } = resolveQuireDocumentProfile(source.options.editor?.extensionManager);
  const { options: resolvedOptions, leadingSection, paginationPageGeometry, paginatedDocument } = source;
  const { state } = resolvedOptions;
  const { document, pageBandSources, wordDrawingTextSources, footnoteSources, endnoteSources, textMeasurer, viewGraphOptions } = source.compilation;

  const fieldFrames = new Map(wordDrawingTextSources.filter(frame => frame.sourceCapabilities.some(
    item => item.status === "resolved" && item.presentation.occurrenceText !== undefined
  )).map(frame => [frame.objectId, frame]));

  let pageVerticalShifts: ReadonlyMap<number, QuirePageVerticalShift> | undefined;
  /** @returns Vertical alignment shift per page, resolved once from the complete source pages. */
  const resolvePageVerticalShifts = () => pageVerticalShifts ??= paginationPageGeometry === undefined ? new Map()
    : resolveQuirePageVerticalShifts(paginatedDocument.pages, paginatedDocument.children, paginationPageGeometry, box => box.table !== undefined);
  let lineNumberPlan: QuireLineNumberPlan | undefined;
  /** @returns Line numbers of the section's complete pages, counted once from the previous section's state. */
  const resolveLineNumbers = (): QuireLineNumberPlan => lineNumberPlan ??= resolveQuireSectionLineNumbers(
    paginationPageGeometry === undefined || (sectionContext?.section ?? leadingSection) === null ? null
      : pageModel.lineNumbering?.((sectionContext?.section ?? leadingSection)!, state.doc) ?? null,
    paginatedDocument, () => createQuirePageBodyProjections(paginatedDocument.children, paginatedDocument.pages, document.rect.x, undefined,
      resolvePageVerticalShifts()), resolvedOptions, textMeasurer, sectionContext?.lineNumberCarry?.());
  /**
   * Reprojects complete page facts before attaching page-local Story occurrences.
   *
   * @param projectionOptions - Current window and diagnostics, without new layout authority.
   * @returns Fresh projected document; the retained source is never mutated.
   */
  const projectDocument = (projectionOptions: QuireLayoutSnapshotOptions): QuireLayoutProduct["document"] => {
    const projectedDocument = paginationPageGeometry === undefined ? document : traceQuireLayoutStage(
      projectionOptions.trace, "layout:project", () => projectQuireLayoutDocumentToPages({
        document: paginatedDocument,
        sourceFlowX: document.rect.x,
        projectionClipRects: projectionOptions.snapshotClipRects,
        trace: projectionOptions.trace,
        pageVerticalShifts: resolvePageVerticalShifts()
      }));
    const numberedDocument = attachQuirePageLineNumbers(projectedDocument, resolveLineNumbers());
    const instances = new Map<number, Map<string, QuireWordDrawingTextStorySourceLayout>>();
    const storyDocument = traceQuireLayoutStage(
      projectionOptions.trace,
      "layout:page-band-instances",
      () => attachQuirePageBandInstances({
        documentNode: state.doc,
        layoutDocument: numberedDocument,
        sources: pageBandSources,
        drawingFields: { model: drawingModel, sources: fieldFrames, instances },
        textMeasurer,
        sectionContext,
        pageModel,
        clipRects: normalizeQuirePositiveAreaRects(projectionOptions.snapshotClipRects)
      })
    );
    const noteDocument = traceQuireLayoutStage(
      projectionOptions.trace,
      "layout:footnote-instances",
      () => attachQuirePageFootnoteInstances({
        layoutDocument: storyDocument,
        documentNode: state.doc,
        sources: footnoteSources,
        separatorHeight: quireDefaultLayoutBlockHeight,
        continuationSeparatorHeight: quireDefaultLayoutBlockHeight,
        section: sectionContext?.section,
        pageCount: sectionContext?.pageCount() ?? storyDocument.pages.length,
        textMeasurer,
        pageModel,
        clipRects: normalizeQuirePositiveAreaRects(projectionOptions.snapshotClipRects)
      })
    );
    const endnoteDocument = traceQuireLayoutStage(
      projectionOptions.trace,
      "layout:endnote-instances",
      () => attachQuirePageEndnoteInstances({
        layoutDocument: noteDocument,
        documentNode: state.doc,
        sources: endnoteSources,
        separatorHeight: quireDefaultLayoutBlockHeight,
        continuationSeparatorHeight: quireDefaultLayoutBlockHeight,
        section: sectionContext?.section,
        pageCount: sectionContext?.pageCount() ?? noteDocument.pages.length,
        textMeasurer,
        pageModel,
        clipRects: normalizeQuirePositiveAreaRects(projectionOptions.snapshotClipRects)
      })
    );
    return traceQuireLayoutStage(
      projectionOptions.trace,
      "layout:word-drawing-text-instances",
      () => attachQuireWordDrawingTextInstances({
        layoutDocument: endnoteDocument,
        sources: wordDrawingTextSources, instances
      })
    );
  };
  return {
    document: paginatedDocument, sourceDocument: document,
    paginationTextSources: [{ physicalPageOffset: sectionContext?.pageIndexOffset ?? 0, section: sectionContext?.section ?? leadingSection, sectionNumber: sectionContext?.sectionNumber ?? 1, sourceDocument: document, paginatedDocument }],
    projectionSignature: captureQuireLayoutProjectionSignature(resolvedOptions),
    projectDocument, viewGraphOptions, lineNumberEnd: () => resolveLineNumbers().carry, trailingSpacingAfter: source.compilation.trailingSpacingAfter
  };
}
