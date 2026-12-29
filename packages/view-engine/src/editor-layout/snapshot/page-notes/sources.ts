import {
  compileQuireStorySourceLayout,
  type CompileQuirePageBandStorySourcesOptions
} from "../page-bands/source";
import type { Node as ProseMirrorNode } from "@quirekit/pm";
import { quireDefaultLayoutBlockHeight } from "../constants";
import type { QuirePageEndnoteSourceLayout, QuirePageFootnoteSourceLayout } from "./types";

/**
 * Measures every footnote body once at the body flow width.
 *
 * @param options - Shared story compilation services; `width` is the body measure width.
 * @returns Footnote sources in body reference order.
 */
export function compileQuirePageFootnoteSources(
  options: CompileQuirePageBandStorySourcesOptions
): readonly QuirePageFootnoteSourceLayout[] {
  const footnotes = options.pageModel.listFootnotes(options.state.doc);
  if (footnotes.length === 0) {
    return [];
  }
  const stories = new Map(options.pageModel.listStories(options.state.doc).map((story) => [story.id, story]));
  const sources: QuirePageFootnoteSourceLayout[] = [];
  const continuationNotice = measureDetached("continuation-notice", options.pageModel.footnoteContinuationNotice?.(options.state.doc), options);
  const separatorHeight = measureSeparatorBand(options);
  for (const footnote of footnotes) {
    const story = stories.get(footnote.storyId);
    if (story === undefined) continue;
    sources.push({
      noteId: footnote.id,
      storyId: footnote.storyId,
      referencePosition: footnote.referencePosition, continuationNotice, separatorHeight,
      ...compileQuireStorySourceLayout(story, "footnote", options)
    });
  }
  return sources;
}

/**
 * Measures every end note body once at the body flow width.
 *
 * @param options - Shared story compilation services; `width` is the body measure width.
 * @returns End note sources in display order.
 */
export function compileQuirePageEndnoteSources(
  options: CompileQuirePageBandStorySourcesOptions
): readonly QuirePageEndnoteSourceLayout[] {
  const endnotes = options.pageModel.listEndnotes(options.state.doc);
  if (endnotes.length === 0) {
    return [];
  }
  const stories = new Map(options.pageModel.listStories(options.state.doc).map((story) => [story.id, story]));
  const separatorHeight = measureSeparatorBand(options);
  return endnotes.flatMap((endnote) => {
    const story = stories.get(endnote.storyId);
    return story === undefined ? [] : [{
      noteId: endnote.id,
      storyId: endnote.storyId,
      referencePosition: endnote.referencePosition, separatorHeight,
      ...compileQuireStorySourceLayout(story, "endnote", options)
    }];
  });
}

/** @param id - Region identity. @param node - Detached container, painted at most, never edited. @param options - Story services. @returns Its layout, measured like a note body. */
function measureDetached(id: string, node: ProseMirrorNode | null | undefined, options: CompileQuirePageBandStorySourcesOptions) {
  return node ? compileQuireStorySourceLayout({ id, kind: "footnote", node, from: 0, to: node.content.size, path: [] }, "footnote", options).layout : undefined;
}

/** @param options - Story services. @returns Height of the band above notes. */
const measureSeparatorBand = (options: CompileQuirePageBandStorySourcesOptions): number =>
  measureDetached("note-separator", options.pageModel.noteSeparatorBand?.(options.state.doc), options)?.rect.height ?? quireDefaultLayoutBlockHeight;
