import { reflowQuireBlockOccurrences } from "@quirekit/layout/block-flow";
import type { QuireInlineSourceCapabilitySidecar } from "../../../layout/engine/inline/source-capability";
import type { QuireLayoutBox, QuireLayoutContainer } from "../../../layout/engine/types";
import { translateQuireLayoutBox, translateQuireTextFragments } from "../../../layout/engine/pagination/projection/translate";

/**
 * Reflows evaluated page fields through their owning header/footer paragraphs.
 *
 * @param layout - Canonical story layout measured from cached field values.
 * @param capabilities - Occurrence capabilities carrying evaluated field extents.
 * @returns Story layout whose wrapping and alignment use the actual page values.
 */
export function reflowQuirePageBandOccurrence(
  layout: QuireLayoutContainer,
  capabilities: readonly QuireInlineSourceCapabilitySidecar[]
): QuireLayoutContainer {
  return reflowQuireBlockOccurrences<QuireInlineSourceCapabilitySidecar, QuireLayoutBox>(layout, capabilities, {
    box: translateQuireLayoutBox, fragments: translateQuireTextFragments
  });
}
