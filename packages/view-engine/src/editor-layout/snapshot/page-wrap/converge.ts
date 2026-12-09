import { createQuirePageFeedbackCycle, mergeQuireTextLineSlotPasses } from "@quirekit/layout/inline";
import { hasQuireUnequalColumns } from "@quirekit/layout/pagination";
import { containsQuireFloatingTable } from "../../../layout/engine/pagination/projection/translate/floating-table";
import type { SectionLayoutSource } from "../sections/types";
import type { QuirePageWrapFeedback } from "./types";
import { deriveQuirePageWrapFeedback, isQuireAnchoredExclusion } from "./derive";

/**
 * Resolves page-relative wrap and paragraph shaping as one bounded fixed point.
 * @param baseline - Ordinary measured source, retained as the failure fallback.
 * @param compile - Body reflow and pagination with candidate feedback from this source epoch.
 * @returns Self-consistent source, or the baseline with explicit convergence gaps.
 */
export function convergeQuirePageWrap(baseline: SectionLayoutSource, compile: (feedback: QuirePageWrapFeedback) => SectionLayoutSource): SectionLayoutSource {
  const sources = baseline.compilation.document.sourceCapabilities?.filter(item => item.status === "resolved" && isQuireAnchoredExclusion(item.placement)) ?? [];
  if (!sources.length && !hasQuireUnequalColumns(baseline.paginationPageGeometry?.columns)
    && !baseline.compilation.document.children.some(containsQuireFloatingTable) || !baseline.paginationPageGeometry) return baseline;
  let current = baseline, previous = "";
  const cycle = createQuirePageFeedbackCycle<QuirePageWrapFeedback>();
  // Reserve one pass for restoring the ordinary retained graph if feedback
  // cycles. Rejected candidate geometry must not become next input's cache.
  for (let pass = 0; pass < 7; pass++) {
    const next = deriveQuirePageWrapFeedback(current);
    const signature = [...[...next.slots].map(([position, slots]) => `${position}:${slots.signature}`),
      ...[...next.bands].map(([id, band]) => `${id}@${band.start}:${band.end}`)].join("|");
    if (signature === previous) return current;
    // Objects swinging with their own wrap are held where the latest pass put
    // them; text in a repeat that holding cannot break avoids every state's objects.
    const repeat = cycle.observe(signature, next.placements ?? new Map(), next), pins = cycle.pins;
    if (repeat) return compile({ ...repeat.at(-1)!, slots: mergeQuireTextLineSlotPasses(repeat.map(item => item.slots)), ...pins ? { pins } : {} });
    previous = signature;
    current = compile({ ...next, ...pins ? { pins } : {} });
  }
  if (!sources.length) return current;
  const gaps = sources.map(item => ({ code: "flow-exclusion-non-convergence" as const,
    sourceAnchorId: item.sourceAnchorId, objectId: item.status === "resolved" ? item.placement.objectId : "",
    message: "Page-relative flow exclusions did not converge; original measured geometry is retained." }));
  const fallback = compile({ slots: new Map(), bands: new Map() });
  return { ...fallback, paginatedDocument: { ...fallback.paginatedDocument,
    flowExclusionGaps: [...fallback.paginatedDocument.flowExclusionGaps ?? [], ...gaps],
    anchorPlacementGaps: [...fallback.paginatedDocument.anchorPlacementGaps, ...gaps] } };
}

