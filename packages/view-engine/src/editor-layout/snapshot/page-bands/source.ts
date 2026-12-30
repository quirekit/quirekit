import type { QuireEditorState } from "@quirekit/core";
import type { QuireLayoutRegionRef, QuireLayoutRoot } from "@quirekit/layout/identity";
import { collectQuireProseMirrorContainerBlockInputs, type QuireProseMirrorBlockInputOptions } from "../../prosemirror";
import { layoutQuireBlockContainer } from "../../../layout/engine";
import type { QuireLayoutContainer } from "../../../layout/engine/types";
import { collectQuireInlineSourceLayoutAnchors } from "../../../layout/engine/inline/source-anchor";
import { collectQuireInlineSourceCapabilitySidecars } from "../../../layout/engine/inline/source-capability";
import type { QuireLayoutProviderExecutionLifecycle } from "../../../layout/providers";
import { compileQuireRetainedRegionProductSet } from "../../../layout/region-products";
import {
  createQuireDefaultViewCapabilities,
  createQuireDefaultViewRegion,
  createQuireDefaultViewRoot
} from "../../../layout/view-graph";
import type { QuireAuxiliaryStory, QuirePageModelProfile } from "../../../document-profile/types";
import type { QuirePageBandStorySourceLayout, QuireStorySourceLayout } from "./types";

/**
 * Story-local root indices never identify document body sections.
 * @param options - Shared paragraph and provider services.
 * @returns Story collection options without the body's root filter.
 */
export function storyBlockOptions(options: QuireProseMirrorBlockInputOptions): QuireProseMirrorBlockInputOptions {
  return { ...options, includeTopLevelBlock: undefined };
}

/** Options for compiling page-band stories into canonical layout. */
export interface CompileQuirePageBandStorySourcesOptions {
  /** Editor state containing the shared body and auxiliary-story document. */
  readonly state: QuireEditorState;
  /** Block-input services shared with the body source collection pass. */
  readonly blockInputOptions: QuireProseMirrorBlockInputOptions;
  /** Story inline width in CSS pixels. */
  readonly width: number;
  /** Default leaf block height used by recursive block layout. */
  readonly blockHeight: number;
  /** Vertical gap between story blocks. */
  readonly blockGap: number;
  /** Active provider lifecycle allocated for this snapshot pass. */
  readonly providerExecutionLifecycle: QuireLayoutProviderExecutionLifecycle;
  /** Page semantics listing the document's auxiliary stories. */
  readonly pageModel: QuirePageModelProfile;
}

/**
 * Compiles page-band stories once in story-local coordinates.
 *
 * @param options - Shared source services, geometry, and provider authority.
 * @returns Canonical source layouts keyed by stable persisted story ids.
 */
export function compileQuirePageBandStorySources(
  options: CompileQuirePageBandStorySourcesOptions
): readonly QuirePageBandStorySourceLayout[] {
  const sources: QuirePageBandStorySourceLayout[] = [];

  for (const story of options.pageModel.listStories(options.state.doc)) {
    const { kind: band } = story;
    if (band !== "header" && band !== "footer") continue;
    sources.push({ storyId: story.id, kind: band, ...compileQuireStorySourceLayout(story, band, options) });
  }
  for (const band of ["header", "footer"] as const) for (const hasStory of [true, false]) {
    const node = options.pageModel.bandPadding?.(options.state.doc, band, hasStory);
    const id = quirePageBandPaddingId(band, hasStory);
    if (node) sources.push({ storyId: id, kind: band, ...compileQuireStorySourceLayout({ id, kind: band, node, from: 0, to: node.content.size, path: [] }, band, options) });
  }
  return sources;
}

/** @param band - Page band. @param hasStory - Whether the page shows a story in the band. @returns Source id of the band's measured padding. */
export const quirePageBandPaddingId = (band: string, hasStory: boolean): string => `padding:${band}:${hasStory ? "story" : "empty"}`;

/**
 * Compiles one auxiliary story once in story-local coordinates.
 *
 * @param story - Story listed by the page model.
 * @param kind - View root and region kind of the story.
 * @param options - Shared source services, width, and provider authority.
 * @returns Measured layout with its view products, anchors and capabilities.
 */
export function compileQuireStorySourceLayout(
  story: QuireAuxiliaryStory,
  kind: "header" | "footer" | "footnote" | "endnote",
  options: CompileQuirePageBandStorySourcesOptions
): QuireStorySourceLayout {
  const sourceId = `${options.pageModel.storyNamespace}:${story.id}`;
  const range = { from: story.from, to: story.to };
  const inputs = collectQuireProseMirrorContainerBlockInputs(
    { node: story.node, contentStart: story.from, path: story.path },
    storyBlockOptions(options.blockInputOptions)
  );
  const capabilities = createQuireDefaultViewCapabilities();
  const viewRoot = createQuireDefaultViewRoot({
    rootId: `root:${sourceId}`, kind, sourceId, range, capabilities
  });
  const viewRegion = createQuireDefaultViewRegion({
    rootId: viewRoot.id, regionId: `region:${sourceId}`, kind
  });
  const baseLayout = layoutQuireBlockContainer({
    id: sourceId,
    range,
    rect: { x: 0, y: 0, width: options.width, height: 0 },
    blockHeight: options.blockHeight,
    blockGap: options.blockGap,
    children: inputs,
    viewRoot,
    viewRegion,
    viewCapabilities: capabilities,
    providerExecutionLifecycle: options.providerExecutionLifecycle
  });
  return finalizeQuireStorySourceLayout(baseLayout, viewRoot, viewRegion, "page-band-story-source-layout");
}

/**
 * Gives a measured story one exact ownership record for text and embedded drawings.
 * @param layout - Story-local geometry with document ranges.
 * @param root - Canonical source root used during measurement.
 * @param region - Exact story region.
 * @param producerId - Layout producer recorded in diagnostics.
 * @returns Source layout and its unprojected drawing inputs.
 */
export function finalizeQuireStorySourceLayout(layout: QuireLayoutContainer, root: QuireLayoutRoot,
  region: QuireLayoutRegionRef, producerId: string): QuireStorySourceLayout {
  const { source, capabilities } = root;
  const regionId = region.regionId.value;
  const regionProducts = compileQuireRetainedRegionProductSet([{
    producerId,
    sourceKind: `${region.kind}-story`,
    source,
    root: { rootId: root.id.value, kind: root.kind, source, capabilities },
    regions: [{ regionId, kind: region.kind, source, rect: layout.rect, coordinateSpace: "document", capabilities }],
    selectionPolicies: [{ policyId: `${layout.id}:text`, regionId, kind: "delegate-to-text" }]
  }]);

  const layoutOwner = { region, source, capabilities };
  return {
    layout: { ...layout, regionProducts, layoutOwner },
    anchors: collectQuireInlineSourceLayoutAnchors(layout, layoutOwner),
    sourceCapabilities: collectQuireInlineSourceCapabilitySidecars(layout)
  };
}
