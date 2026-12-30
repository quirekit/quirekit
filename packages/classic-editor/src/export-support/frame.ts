import { resolveQuirePageWritingModeFrame } from "@quirekit/layout/pagination";
import {
  createQuireEditorDecorationSourceView,
  resolveQuireDocumentProfile,
  createQuireViewEngineRuntime
} from "@quirekit/view-engine";
import { ClassicEditorFixedLayoutFrameError } from "./error";
import { expandClassicEditorSmallCaps } from "./small-caps";
import type {
  BuildClassicEditorFixedLayoutFrameOptions,
  ClassicEditorFixedLayoutFrame
} from "./types";

/**
 * Compiles one targetless, full-document frame for a fixed-layout adapter.
 *
 * This is the sole transitional Classic entry into the View-owned frame
 * pipeline. DR-08 may move that pipeline into View Engine without reopening
 * PDF/OFD adapter ownership.
 *
 * @param options - Editor, geometry, and measurement authorities.
 * @returns Ordered immutable content pages and their measurement authority.
 */
export function buildClassicEditorFixedLayoutFrame(
  options: BuildClassicEditorFixedLayoutFrameOptions
): ClassicEditorFixedLayoutFrame {
  // Compile the complete persistent document without mounted viewport limits or
  // presentation overlays; page-local content chunks are the export boundary.
  const result = createQuireViewEngineRuntime({
    editor: options.editor
  }).buildFrame({
    viewportRect: options.geometry.viewportRect,
    ...(options.geometry.pageGeometry === undefined
      ? {}
      : { pageGeometry: options.geometry.pageGeometry }),
    textMeasurer: options.textMeasurer,
    ...(options.wordArtOutline && { surfaceConfig: { createWordArtOutline: () => options.wordArtOutline! } }),
    decorationSourceView: createQuireEditorDecorationSourceView(options.editor),
    decorationScope: "persistent-content",
    requirePageDisplayListChunks: true,
    omitCaretCommands: true
  });
  const chunks = result.pageDisplayListChunks?.chunks;
  if (chunks === undefined || chunks.length === 0) {
    throw new ClassicEditorFixedLayoutFrameError(
      "physical-pages-unavailable",
      "Classic fixed-layout compilation did not produce physical page chunks."
    );
  }

  // Content commands already carry the page turn. Its body box must refer to the same
  // physical paper, even though layout measured the lines in logical coordinates.
  const sheets = result.layoutSnapshot.pages ?? [];
  // Keep the profile's omission ranges only on the sheet where layout applied them.
  const terminal = sheets.at(-1)?.terminalPlacement;
  const excluded = terminal?.precededByPadding
    ? resolveQuireDocumentProfile(options.editor.extensionManager).pageModel
        .listSections(options.editor.state.doc)
        .find(section => section.position === terminal.sectionPosition)
        ?.terminalRegion?.omitBandRangesAfterPadding
    : undefined;
  const bodyRects = new Map(sheets.map((page, index) => [page.pageIndex, {
    bodyRect: resolveQuirePageWritingModeFrame(page)?.physical ?? page.bodyRect,
    terminalSectionPosition: page.terminalPlacement?.fits ? page.terminalPlacement.sectionPosition : undefined,
    omittedBandRanges: index === sheets.length - 1 ? excluded : undefined,
    emptyContinuation: page.range.from === page.range.to && sheets[index - 1]?.range.to === page.range.from
  }]));
  const pages = [...chunks]
    .sort((left, right) => left.pageIndex - right.pageIndex)
    .map((chunk) => {
      const sheet = bodyRects.get(chunk.pageIndex);
      const bodyRect = sheet?.bodyRect;
      return Object.freeze({
        pageIndex: chunk.pageIndex,
        ...(sheet?.terminalSectionPosition !== undefined ? { terminalSectionPosition: sheet.terminalSectionPosition } : {}),
        ...(sheet?.omittedBandRanges?.length ? {
          omittedBandRanges: Object.freeze(sheet.omittedBandRanges.map(range => Object.freeze({ ...range })))
        } : {}),
        ...(sheet?.emptyContinuation ? { emptyContinuation: true as const } : {}),
        pageRect: Object.freeze({ ...chunk.pageRect }),
        ...(bodyRect ? { bodyRect: Object.freeze({ ...bodyRect }) } : {}),
        contentDisplayList: expandClassicEditorSmallCaps(chunk.contentDisplayList, options.textMeasurer)
      });
    });

  return Object.freeze({
    pages: Object.freeze(pages),
    textMeasurer: options.textMeasurer,
    layoutRoot: result.layoutSnapshot.root
  });
}
