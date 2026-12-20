import { fitQuireDrawingTextFlow, layoutQuireDrawingText, resolveQuireDrawingTextFlows, resolveQuireDrawingTextSize } from "@quirekit/layout/block-flow";
import type { QuireAuxiliaryStory } from "../../../document-profile/types";
import { collectDrawingTextCandidates } from "./candidates";
import { collectQuireProseMirrorContainerBlockInputs, type QuireProseMirrorBlockContainerSource } from "../../prosemirror";
import { layoutQuireBlockContainer } from "../../../layout/engine";
import { finalizeQuireStorySourceLayout } from "../page-bands/source";
import { createQuireDefaultViewCapabilities, createQuireDefaultViewRegion, createQuireDefaultViewRoot } from "../../../layout/view-graph";
import type { CompileQuireWordDrawingTextStorySourcesOptions, QuireWordDrawingTextCandidate, QuireWordDrawingTextStorySourceLayout } from "./types";

/**
 * Compiles every valid drawing text story in story-local coordinates.
 *
 * Missing, wrong-kind, and non-text drawing references remain capability gaps:
 * this compiler deliberately emits no inferred anchor text or DOM fallback.
 *
 * @param options - Shared source services and provider authority.
 * @returns Canonical source layouts keyed by stable object and story ids.
 */
export function compileQuireWordDrawingTextStorySources(
  options: CompileQuireWordDrawingTextStorySourcesOptions
): readonly QuireWordDrawingTextStorySourceLayout[] {
  const stories = new Map(options.pageModel.listStories(options.state.doc).map((story) => [story.id, story]));
  const candidates = collectDrawingTextCandidates(options.state, options.drawingModel);
  const sources: QuireWordDrawingTextStorySourceLayout[] = [];

  for (const { storyId, frames } of resolveQuireDrawingTextFlows(candidates)) {
    const story = stories.get(storyId);
    if (story?.kind !== "textBox") continue;

    const linked = frames.length > 1 && story.node.content.size * frames.length <= 128_000
      && story.node.children.every(block => block.isTextblock && block.children.every(child => child.isText));
    let cursor = story.from;
    for (const candidate of linked ? frames : frames.slice(0, 1)) {
      const product = compileFrame(candidate, story, linked ? cursor : undefined, options);
      if (!linked || product.layout.range.to > cursor) sources.push(product);
      cursor = Math.max(cursor, product.layout.range.to);
      if (cursor >= story.to) break;
    }
  }
  return sources;
}

/**
 * Cuts a virtual paragraph tail while keeping canonical positions and paths.
 * A synthetic opening token uses the slot before the retained characters.
 * @param story - The single persisted source.
 * @param from - First unconsumed document position.
 * @returns Temporary measurement input referencing the original source.
 */
function sliceStory(story: QuireAuxiliaryStory, from: number): QuireProseMirrorBlockContainerSource {
  const source = { node: story.node, contentStart: story.from, path: story.path };
  if (from <= story.from) return source;
  const offset = from - story.from;
  const start = story.node.resolve(offset);
  return { ...source, node: story.node.cut(offset), contentStart: start.depth === 0 ? from : from - 1,
    firstChildIndex: start.index(0) };
}

/** @param candidate - One receiving frame. @param author - Persisted source. @param cursor - First unconsumed position when frames share the story. @param options - Shared measurement services. @returns The frame and represented source range. */
function compileFrame(
  candidate: QuireWordDrawingTextCandidate, author: QuireAuxiliaryStory, cursor: number | undefined,
  options: CompileQuireWordDrawingTextStorySourcesOptions
): QuireWordDrawingTextStorySourceLayout {
  const story = sliceStory(author, cursor ?? author.from);
  const { position, extent, textFrameGrowth, defaultColor, textFlow, floating, ...sourceFields } = candidate;
  const growth = resolveFrameGrowth(textFrameGrowth, position, options);
  const autoFit = floating && !textFlow ? growth : undefined;
  const source = {
    sourceId: `${options.pageModel.storyNamespace}:${author.id}`,
    range: { from: story.contentStart, to: author.to }
  };
  const capabilities = createQuireDefaultViewCapabilities();
  const viewRoot = createQuireDefaultViewRoot({
    rootId: `root:word-drawing-text:${candidate.objectId}`,
    kind: "drawing-text",
    sourceId: source.sourceId,
    range: source.range,
    capabilities
  });
  const viewRegion = createQuireDefaultViewRegion({
    rootId: viewRoot.id,
    regionId: `region:word-drawing-text:${candidate.objectId}`,
    kind: "drawing-text"
  });
  const measurement = {
    width: candidate.width,
    height: candidate.height,
    allowHeightShrink: autoFit !== undefined,
    preserveInlineExtent: candidate.preserveInlineExtent,
    sizing: candidate.fitFrame ? "fit-frame" : growth ?? "fixed-frame",
    maxWidth: Math.max(1, options.blockInputOptions.width - candidate.insets.left - candidate.insets.right),
    /**
     * @param width - Story-local measure in CSS pixels.
     * @param unwrapped - Whether to keep only explicit line breaks.
     * @returns Complete measured story at this width.
     */
    measure(width: number, unwrapped: boolean) {
      return layoutQuireBlockContainer({
        id: `word-drawing-text:${candidate.objectId}`,
        range: source.range,
        rect: { x: 0, y: 0, width, height: 0 },
        blockHeight: options.blockHeight,
        blockGap: options.blockGap,
        children: collectQuireProseMirrorContainerBlockInputs(
          story,
          { ...options.blockInputOptions, width, containerTextColor: defaultColor,
            ...(unwrapped ? { lineBreakMode: "none" as const } : {}) }
        ),
        viewRoot, viewRegion, viewCapabilities: capabilities,
        providerExecutionLifecycle: options.providerExecutionLifecycle
      });
    }
  } as const;
  const layout = cursor === undefined ? layoutQuireDrawingText(measurement)
    : fitQuireDrawingTextFlow(measurement.measure(candidate.width, false), candidate.height, cursor);
  const size = growth && resolveQuireDrawingTextSize(layout, candidate.insets);
  const visibleRoot = cursor === undefined ? viewRoot : { ...viewRoot, source: { ...source, range: layout.range } };
  return {
    ...sourceFields, storyId: author.id,
    ...(autoFit ? { autoFit } : {}),
    ...(size && (size.frameExtent.width !== extent.width || size.frameExtent.height !== extent.height) ? size : {}),
    ...finalizeQuireStorySourceLayout({ ...layout, viewRoot: visibleRoot }, visibleRoot, viewRegion, "word-drawing-text-source-layout")
  };
}

/**
 * Preserves the existing table-owned layout until text-frame growth can negotiate cell sizing.
 *
 * @param growth - Growth axes provided by the drawing model.
 * @param anchorPosition - Document position of the anchor.
 * @param options - Story compile inputs describing the table facet.
 * @returns Frame growth allowed for this anchor.
 */
function resolveFrameGrowth(
  growth: QuireWordDrawingTextCandidate["textFrameGrowth"],
  anchorPosition: number,
  options: CompileQuireWordDrawingTextStorySourcesOptions
) {
  const tableType = options.blockInputOptions.tableModel?.tableNodeType;
  if (growth === undefined || tableType == null) return growth;
  const position = options.state.doc.resolve(anchorPosition);
  for (let depth = position.depth; depth > 0; depth -= 1) {
    if (position.node(depth).type.name === tableType) return undefined;
  }
  return growth;
}
