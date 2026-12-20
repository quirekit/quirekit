import { resolveQuireDrawingTextSize } from "@quirekit/layout/block-flow";
import { createQuireDrawingObjectSourceCapabilityResolver } from "../../../layout/engine/inline/source-capability";
import { collectQuireInlineSourceLayoutAnchors } from "../../../layout/engine/inline/source-anchor";
import type { QuirePaginationTextDiagnostic } from "../../../layout/engine/types";
import { instantiateQuirePageBandFields } from "../page-bands/fields";
import { reflowQuirePageBandOccurrence } from "../page-bands/reflow";
import type { QuirePaginationTextFacts } from "../occurrence-text/types";
import type { AttachQuirePageBandInstancesOptions, QuirePageBandStorySourceLayout } from "../page-bands/types";
import type { QuirePageSection } from "../../../document-profile/types";
import type { QuireWordDrawingTextStorySourceLayout } from "./types";

/**
 * Evaluate a repeated frame before its anchor is placed. Keep the measured
 * occurrence for the subsequent drawing pass, separate from the shared story.
 * @param source - Header or footer selected by the page model.
 * @param facts - Physical sheet and section-local numbering for this band.
 * @param section - Governing section with its page numbering.
 * @param options - Projection-local services and drawing instances.
 * @param diagnostics - Field recipes that cannot be evaluated on this page.
 * @returns A band with occurrence-specific frame extents.
 */
export function instantiateBandDrawings(
  source: QuirePageBandStorySourceLayout,
  facts: QuirePaginationTextFacts & { readonly physicalPageIndex: number },
  section: QuirePageSection,
  options: AttachQuirePageBandInstancesOptions,
  diagnostics: QuirePaginationTextDiagnostic[]
): QuirePageBandStorySourceLayout {
  const frames = options.drawingFields;
  if (!frames?.sources.size || !source.sourceCapabilities.length) return source;
  const { documentNode, pageModel, textMeasurer } = options;
  const sourceCapabilities = source.sourceCapabilities.map(capability => {
    if (capability.status !== "resolved") return capability;
    const id = capability.placement.objectId;
    const frame = frames.sources.get(id);
    if (!frame) return capability;
    const values = instantiateQuirePageBandFields(
      frame.sourceCapabilities, section, facts.pageIndex, facts.pageCount, textMeasurer, pageModel, facts, diagnostics
    );
    if (values.every((value, index) => value === frame.sourceCapabilities[index])) return capability;
    const layout = reflowQuirePageBandOccurrence(frame.layout, values);
    const anchors = layout.layoutOwner ? collectQuireInlineSourceLayoutAnchors(layout, layout.layoutOwner) : frame.anchors;
    const occurrence = { ...frame, layout, anchors, sourceCapabilities: values };
    const instances = frames.instances.get(facts.physicalPageIndex) ?? new Map<string, QuireWordDrawingTextStorySourceLayout>();
    frames.instances.set(facts.physicalPageIndex, instances);
    instances.set(id, occurrence);

    // A field can change line count as well as width. Place and hit the same
    // measured frame, leaving the shared drawing and its saved extent intact.
    if (!frame.autoFit) return capability;
    const size = resolveQuireDrawingTextSize(layout, frame.insets, frame.autoFit === "width-and-height");
    if (size.width === frame.width && size.height === frame.height) return capability;
    const anchor = source.anchors.find(item => item.sourceAnchorId === capability.sourceAnchorId);
    const node = anchor && documentNode.nodeAt(anchor.position.pos);
    if (!node || node.type.name !== frames.model.anchorNodeType) return capability;
    const resolver = createQuireDrawingObjectSourceCapabilityResolver(node.type.name, frames.model, {
      document: documentNode, frameExtentsById: new Map([[id, size.frameExtent]]), storyRangesById: new Map([[frame.storyId, layout.range]])
    });
    const result = resolver.resolve({ nodeType: node.type.name, attrs: node.attrs });
    if (result.status !== "resolved") return capability;
    instances.set(id, { ...occurrence, ...size, layout: { ...layout, rect: { ...layout.rect, width: size.width } } });
    return { ...capability, ...result };
  });
  return { ...source, sourceCapabilities };
}
