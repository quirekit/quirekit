import type { QuireInlineSourceCapabilitySidecar } from "../../inline/source-capability";
import type { QuireBlockFlowBox, QuireBlockFlowContainer } from "../types";
import type {
  QuireBlockOccurrenceBox, QuireBlockOccurrenceTranslation, QuireInlineOccurrenceReplacementExtent
} from "./types";

/**
 * Reshape the paragraphs affected by measured replacements in a repeated story.
 * @param layout - Canonical block tree measured with the stored values.
 * @param capabilities - Inline sources with the values for this occurrence.
 * @param translate - Projection operations for the consumer's retained geometry.
 * @returns An occurrence in the source coordinate system with downstream blocks shifted.
 */
export function reflowQuireBlockOccurrences<
  Capability extends QuireInlineSourceCapabilitySidecar,
  Box extends QuireBlockOccurrenceBox<Capability>
>(
  layout: Box & QuireBlockFlowContainer<Box>,
  capabilities: readonly Capability[],
  translate: QuireBlockOccurrenceTranslation<Box>
): Box & QuireBlockFlowContainer<Box> {
  const byAnchor = new Map<string, Capability>();
  const replacements = new Map<string, QuireInlineOccurrenceReplacementExtent>();
  for (const capability of capabilities) {
    byAnchor.set(capability.sourceAnchorId, capability);
    if (capability.status === "resolved" && capability.presentation.occurrenceText !== undefined) {
      replacements.set(capability.sourceAnchorId, capability.placement.extent);
    }
  }

  /**
   * Reflow in source order. Apply a child's height delta to later siblings only.
   * @param box - Subtree measured in the story coordinate system.
   * @returns Reshaped subtree preserving the owner's additional products.
   */
  function visit<Source extends Box>(box: Source): Source {
    const direct = reflowDirectText(box, replacements, translate.fragments);
    const sourceCapabilities = box.sourceCapabilities?.map(item => byAnchor.get(item.sourceAnchorId) ?? item);
    const base = { ...box, ...direct, ...(sourceCapabilities === undefined ? {} : { sourceCapabilities }) };
    if (!("children" in box) || !Array.isArray(box.children)) return base;

    let delta = 0;
    const children = box.children.map((child: Box) => {
      const result = visit(child);
      const shifted = delta === 0 ? result : translate.box(result, { dx: 0, dy: delta });
      delta += result.rect.height - child.rect.height;
      return shifted;
    });
    const height = Math.max(0, base.rect.height + delta);
    return { ...base, ...sized(base, height), children };
  }
  return visit(layout);
}

/**
 * @param box - Block before updating its height.
 * @param height - Required block extent including trailing space.
 * @returns Consistent paint and wrapping rectangles.
 */
function sized(box: QuireBlockFlowBox, height: number) {
  return {
    rect: { ...box.rect, height },
    ...(box.inlineLayoutRect === undefined ? {} : { inlineLayoutRect: { ...box.inlineLayoutRect, height } })
  };
}

/**
 * @param box - Candidate textblock layout box.
 * @param replacements - Measured extents keyed by logical source identity.
 * @param project - Moves shaped paragraphs from local into story coordinates.
 * @returns Replaced text and occupied geometry, or the unchanged box.
 */
function reflowDirectText(
  box: QuireBlockOccurrenceBox<QuireInlineSourceCapabilitySidecar>,
  replacements: ReadonlyMap<string, QuireInlineOccurrenceReplacementExtent>,
  project: QuireBlockOccurrenceTranslation<QuireBlockFlowBox>["fragments"]
): QuireBlockFlowBox {
  const reflow = box.textFlowReflow;
  if (!reflow || !box.textRuns?.some(run => run.replacement && replacements.has(run.replacement.sourceAnchorId))) {
    return box;
  }

  // Only the shaped content changes. Preserve the trailing space outside it.
  const result = reflow.reflowInlineReplacements(replacements, { from: box.range.from });
  const oldHeight = resolveTextContentHeight(box.textFragments ?? [], box.rect.y, reflow.lineHeight);
  const height = resolveTextContentHeight(result.textFragments, 0, reflow.lineHeight)
    + Math.max(0, box.rect.height - oldHeight);
  return {
    ...box, ...sized(box, height),
    textRuns: result.textRuns,
    textFragments: project(result.textFragments, { dx: box.rect.x, dy: box.rect.y })
  };
}

/**
 * Resolves the occupied text height relative to one textblock origin.
 *
 * @param fragments - Measured text fragments in local or placed coordinates.
 * @param originY - Textblock origin in the fragments' coordinate space.
 * @param lineHeight - Minimum paragraph strut height.
 * @returns Occupied content height before paragraph trailing spacing.
 */
function resolveTextContentHeight(
  fragments: NonNullable<QuireBlockFlowBox["textFragments"]>,
  originY: number,
  lineHeight: number
): number {
  return Math.max(
    lineHeight,
    ...fragments.map((fragment) => fragment.rect.y + fragment.rect.height - originY)
  );
}
