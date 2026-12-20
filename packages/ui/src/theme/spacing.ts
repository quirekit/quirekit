import type { QuireKitBaseSpacingTokens } from "../tokens/types";
import type { QuireKitSemanticSpacingTokens } from "./types";

/** Positioning engines use CSS pixels. Nested surfaces keep the same gutter as their default list inset. */
export const hierarchyPanelGap = 6;

/**
 * Project overlay roles independently of icon gaps and page layout.
 * @param scale - Base lengths for the active theme.
 * @returns Semantic spacing consumed by controls, surfaces and layout utilities.
 */
export function createSpacing(scale: QuireKitBaseSpacingTokens): QuireKitSemanticSpacingTokens {
  return Object.freeze({
    inlineTight: scale[4], inline: scale[6], surfaceCompact: scale[12], surface: scale[16],
    group: scale[24], section: scale[32], page: scale[40], major: scale[48],
    overlayList: scale[4], overlayHierarchy: scale[hierarchyPanelGap], overlayCompact: scale[8],
    overlaySection: scale[12], overlayPanel: scale[16]
  });
}
