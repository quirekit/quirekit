import {
  collectQuireProseMirrorBlockInputs,
  createQuireMarkStyleResolver,
  createQuireNodeTextStyleResolver,
  readQuireDocumentFontTheme,
  readQuireDocumentFontTable,
  resolveQuireDocumentFont,
  type QuireProseMirrorBlockInputOptions
} from "../prosemirror";
import { layoutQuireBlockDocument } from "../../layout/engine";
import { resolveQuireBodyFlowRange } from "@quirekit/layout/pagination";
import { collapseQuireLeadingSpacing } from "@quirekit/layout/block-flow";
import { applyQuirePageWrapSlots } from "./page-wrap/apply";
import type { QuirePageWrapFeedback } from "./page-wrap/types";
import type { QuireInfiniteLayoutCompilation, QuireInfiniteLayoutBodyRefiner } from "./compilation/types";
export type { QuireInfiniteLayoutCompilation } from "./compilation/types";
import type { QuireLayoutSnapshotOptions } from "../types";
import type { DrawingExtent } from "@quirekit/drawing-geometry";
import type { QuireLayoutDocument } from "../../layout/engine/types";
import { createQuireSnapshotLayoutProviderRegistry } from "../providers/registry";
import {
  createQuireInlineSourceCapabilityRegistry,
  createQuireDrawingObjectSourceCapabilityResolver
} from "../../layout/engine/inline/source-capability";
import { resolveQuireDocumentProfile } from "../../document-profile";
import {
  createQuireRetainedBlockLayoutGraph,
  type QuireRetainedBlockLayoutGraph
} from "../../layout/retained-block";
import { allocateQuireLayoutSnapshotViewGraphOptions } from "./authority";
import {
  blockGap,
  quireDefaultLayoutBlockHeight,
  quireDefaultLayoutFont,
  defaultLayoutTextMeasurer,
  quireDefaultLayoutLineBreakMode,
  quireDefaultLayoutTextBaselineOffset
} from "./constants";
import { traceQuireLayoutStage } from "./trace";
import { createQuireBodyFlowCallbacks } from "./sections/source-filter";
import {
  compileQuirePageBandStorySources
} from "./page-bands";
import {
  compileQuireWordDrawingTextStorySources
} from "./word-drawing-text";
import {
  compileQuirePageEndnoteSources,
  compileQuirePageFootnoteSources
} from "./page-notes";
import { doStoriesHoldTables, type QuireStorySourceBatch, type QuireStorySourceTable } from "./story-sources";

/**
 * Compiles editor state into the canonical infinite-flow block document.
 *
 * This is the only phase allowed to execute live extension/provider callbacks.
 * Background pagination consumes its measured clone-safe output, never editor
 * state or retained graph objects.
 *
 * @param options - State, provider, shaping, and flow geometry inputs.
 * @param retainedBlockGraph - Optional retained graph owned by a mounted view.
 * @param sectionIndex - Optional original root index limiting this pass to one section.
 * @param endsDocument - Whether this flow ends the document and therefore carries the end notes.
 * @param occurrenceValues - Candidate source text for pagination convergence before shaping.
 * @param stories - Story sources shared with the other passes of the same build.
 * @param refineBody - Optional synchronous pagination feedback inside this compile epoch.
 * @returns Infinite document and its view-graph authority.
 */
export function compileQuireInfiniteLayoutDocument(
  options: QuireLayoutSnapshotOptions,
  retainedBlockGraph?: QuireRetainedBlockLayoutGraph,
  sectionIndex?: number,
  endsDocument = true,
  occurrenceValues?: ReadonlyMap<string, string>,
  stories?: QuireStorySourceTable,
  refineBody?: QuireInfiniteLayoutBodyRefiner
): QuireInfiniteLayoutCompilation {
  const { state, viewportRect } = options;
  const bodyRect = options.pageGeometry?.bodyRect ?? viewportRect;
  // Multi-column body text is measured once at the column width; page-band
  // stories keep the full body width.
  const columnWidth = options.pageGeometry?.columns?.measureWidth;
  const flowRect = columnWidth === undefined ? bodyRect : { ...bodyRect, width: columnWidth };
  const applyDocumentTheme = options.font === undefined;
  const documentFontTheme = applyDocumentTheme
    ? readQuireDocumentFontTheme(state.doc) ?? undefined
    : undefined;
  const documentFontTable = applyDocumentTheme
    ? readQuireDocumentFontTable(state.doc) ?? undefined
    : undefined;
  const font = options.font ?? resolveQuireDocumentFont(
    state.doc,
    quireDefaultLayoutFont,
    "body"
  );
  const textBaselineOffset = options.textBaselineOffset ?? quireDefaultLayoutTextBaselineOffset;
  const textMeasurer = options.textMeasurer ?? defaultLayoutTextMeasurer;
  const lineBreakMode = options.lineBreakMode ?? quireDefaultLayoutLineBreakMode;
  const viewGraphOptions = allocateQuireLayoutSnapshotViewGraphOptions();
  const activeRetainedBlockGraph =
    retainedBlockGraph ?? createQuireRetainedBlockLayoutGraph();
  activeRetainedBlockGraph.providerExecutionLifecycle.beginSnapshot(
    viewGraphOptions.version
  );
  try {
    options.blockShapeCache?.prepare({
      measurer: textMeasurer,
      font,
      lineHeight: quireDefaultLayoutBlockHeight,
      textBaselineOffset,
      lineBreakMode,
      lineBreakerName: options.lineBreaker?.name
    });
    activeRetainedBlockGraph.tableProductCache.prepare({
      textMeasurer,
      textMeasurerVersion: textMeasurer.version,
      font,
      lineHeight: quireDefaultLayoutBlockHeight,
      textBaselineOffset,
      lineBreakMode,
      lineBreakerName: options.lineBreaker?.name
    });
    const documentProfile = resolveQuireDocumentProfile(options.editor?.extensionManager);
    const tableStyleContext = documentProfile.tableModel.styleContext(state.doc);
    const layoutProviderRegistry = createQuireSnapshotLayoutProviderRegistry(
      options.editor?.extensionManager,
      documentProfile.tableModel,
      tableStyleContext,
      activeRetainedBlockGraph.tableProductCache,
      columnWidth !== undefined
    );
    const { pageModel, drawingModel } = documentProfile;
    const storyRangesById = new Map(
      pageModel.listStories(state.doc).map((story) => [story.id, { from: story.from, to: story.to }])
    );
    const frameExtentsById = new Map<string, DrawingExtent>();
    const sourceCapabilityResolvers = [
      ...documentProfile.inlineSources({
        state,
        textMeasurer,
        font,
        lineHeight: quireDefaultLayoutBlockHeight,
        baselineOffset: textBaselineOffset
      }),
      ...(drawingModel.anchorNodeType === null
        ? []
        : [createQuireDrawingObjectSourceCapabilityResolver(drawingModel.anchorNodeType, drawingModel, {
          storyRangesById, frameExtentsById, document: state.doc
        })])
    ];
    const sourceCapabilityRegistry = createQuireInlineSourceCapabilityRegistry(sourceCapabilityResolvers, occurrenceValues);
    const blockInputOptions: QuireProseMirrorBlockInputOptions = {
      ...options,
      ...createQuireBodyFlowCallbacks(pageModel, sectionIndex, state.doc),
      paragraphModel: documentProfile.paragraphModel,
      tableModel: documentProfile.tableModel,
      tableStyleContext,
      snapshotVersion: viewGraphOptions.version,
      layoutProviderRegistry,
      sourceCapabilityRegistry,
      resolveMarkQuireStyle: createQuireMarkStyleResolver(state),
      resolveNodeQuireTextStyle: createQuireNodeTextStyleResolver(
        state,
        font,
        applyDocumentTheme
      ),
      width: flowRect.width,
      font,
      ...(documentFontTheme === undefined ? {} : { documentFontTheme }),
      ...(documentFontTable === undefined ? {} : { documentFontTable }),
      lineHeight: quireDefaultLayoutBlockHeight,
      textBaselineOffset,
      textMeasurer,
      lineBreakMode,
      hiddenTextViewMode: options.hiddenTextViewMode ?? "normal"
    };
    const storyOptions = {
      state,
      blockInputOptions: columnWidth === undefined ? blockInputOptions : { ...blockInputOptions, width: bodyRect.width },
      width: bodyRect.width,
      blockHeight: quireDefaultLayoutBlockHeight, blockGap,
      providerExecutionLifecycle: activeRetainedBlockGraph.providerExecutionLifecycle,
      pageModel, drawingModel
    };
    // Stories are measured in story-local coordinates; only the measure width
    // and the table-fit flag tie a batch to the requesting section.
    const fitTables = columnWidth !== undefined && doStoriesHoldTables(state.doc, pageModel, documentProfile.tableModel);
    const noteOptions = { ...storyOptions, blockInputOptions, width: flowRect.width };
    /**
     * Compiles one story batch, or takes it from an earlier pass of the build.
     *
     * @param batch - Story family.
     * @param stage - Trace stage recorded only by a real compile.
     * @param batchOptions - Story services at the batch measure.
     * @param compile - Batch compiler.
     * @param frameExtentSignature - Measured drawing dimensions available to the batch.
     * @returns Story sources valid for this pass.
     */
    const readStories = <Result>(batch: QuireStorySourceBatch, stage: string, batchOptions: typeof storyOptions,
      compile: (compileOptions: typeof storyOptions) => Result, frameExtentSignature?: string): Result => {
      if (stories === undefined) return traceQuireLayoutStage(options.trace, stage, () => compile(batchOptions));
      return stories.read(batch, batchOptions.width, fitTables, occurrenceValues, batchOptions.providerExecutionLifecycle,
        (values, lifecycle) => traceQuireLayoutStage(options.trace, stage, () => compile({
          ...batchOptions,
          providerExecutionLifecycle: lifecycle,
          // A story-owned registry records which candidate text the batch read.
          blockInputOptions: { ...batchOptions.blockInputOptions,
            sourceCapabilityRegistry: createQuireInlineSourceCapabilityRegistry(sourceCapabilityResolvers, values) }
        })), frameExtentSignature);
    };
    // Resolve drawing-local dimensions before collecting any owning flow.
    // Story measurement itself starts with authored frames to avoid recursive sizing.
    const wordDrawingTextSources = readStories("drawing-text", "layout:word-drawing-text-sources", storyOptions, compileQuireWordDrawingTextStorySources);
    for (const source of wordDrawingTextSources) if (source.frameExtent !== undefined) frameExtentsById.set(source.objectId, source.frameExtent);
    activeRetainedBlockGraph.tableProductCache.prepare({ frameSizes: JSON.stringify(wordDrawingTextSources.flatMap(source => source.inTable && source.frameExtent ? [source.objectId, source.frameExtent] : [])) });
    const frameExtentSignature = frameExtentsById.size === 0 ? "" : JSON.stringify([...frameExtentsById]);
    const collected = traceQuireLayoutStage(options.trace, "layout:collect", () =>
      collapseQuireLeadingSpacing(collectQuireProseMirrorBlockInputs(blockInputOptions), options.pageGeometry?.precedingSpacingAfter ?? 0));
    /** @param slots - Page-derived slots and bands, absent for the ordinary baseline. @returns Body placed from this epoch's immutable inputs. */
    function layoutBody(slots?: QuirePageWrapFeedback): QuireLayoutDocument {
      const inputs = applyQuirePageWrapSlots(collected, slots);
      return traceQuireLayoutStage(options.trace, slots === undefined ? "layout:block-layout" : "layout:page-wrap:block-layout", () =>
        layoutQuireBlockDocument({
          id: "doc",
          range: resolveQuireBodyFlowRange(inputs),
          rect: flowRect,
          blockHeight: quireDefaultLayoutBlockHeight,
          blockGap,
          ...(options.pageGeometry === undefined
            ? {}
            : { fragmentBlockSize: options.pageGeometry.bodyRect.height }),
          children: inputs,
          retainedBlockGraph: activeRetainedBlockGraph,
          ...(slots !== undefined || options.layoutDirtyRange === undefined || options.layoutDirtyRange === null
            ? {}
            : {
                dirtyRange: options.layoutDirtyRange.changedRange,
                layoutDirtyRange: options.layoutDirtyRange
              })
        }));
    }
    const document = layoutBody();
    const pageBandSources = readStories("page-bands", "layout:page-band-sources", storyOptions, compileQuirePageBandStorySources, frameExtentSignature);
    // Footnotes sit in the page or column holding their reference, so they are
    // measured at the body flow width rather than the full body width.
    const footnoteSources = options.pageGeometry === undefined ? []
      : readStories("footnotes", "layout:footnote-sources", noteOptions, compileQuirePageFootnoteSources, frameExtentSignature);
    // End notes measure once for the document; a section-end flow keeps those referenced from its own body.
    const sectionEnd = pageModel.endnotesAtSectionEnd?.(state.doc) === true, flowRange = document.range;
    const endnoteSources = options.pageGeometry === undefined || !(endsDocument || sectionEnd) ? []
      : readStories("endnotes", "layout:endnote-sources", noteOptions, compileQuirePageEndnoteSources, frameExtentSignature)
        .filter(note => !sectionEnd || (note.referencePosition === undefined ? endsDocument
          : note.referencePosition >= flowRange.from && note.referencePosition < flowRange.to));
    const compilation: QuireInfiniteLayoutCompilation = {
      document, pageBandSources, wordDrawingTextSources, footnoteSources,
      endnoteSources, textMeasurer, viewGraphOptions, trailingSpacingAfter: collected.at(-1)?.spacingAfter ?? 0
    };
    // Feedback may reshape body paragraphs, but providers and auxiliary stories
    // remain inside the original source epoch and are committed only once.
    const accepted = refineBody?.(compilation, slots => layoutBody(slots)) ?? compilation;
    activeRetainedBlockGraph.providerExecutionLifecycle.endSnapshot(viewGraphOptions.version);
    return accepted;
  } catch (error) {
    activeRetainedBlockGraph.providerExecutionLifecycle.abortSnapshot(
      viewGraphOptions.version
    );
    throw error;
  }
}

