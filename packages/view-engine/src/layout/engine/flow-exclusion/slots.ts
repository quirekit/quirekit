import { subtractQuireInlineExclusionGeometries } from "@quirekit/layout/inline";
export { createQuireTextLineSlotSignature as createQuireBlockFlowSlotSignature } from "@quirekit/layout/inline";
import type { QuireTextLineSlot } from "@quirekit/renderer";
import type { QuireBlockFlowExclusion } from "../block-types";

/**
 * Resolves one visual row's physical slots through the shared exclusion kernel.
 *
 * @param width - Full flow-scope inline width.
 * @param lineHeight - Nominal visual row height.
 * @param rowIndex - Zero-based row index inside the current textblock.
 * @param exclusions - Textblock-local exclusions intersecting this flow scope.
 * @returns Ordered physical slots allowed by every active geometry and side policy.
 */
export function resolveQuireBlockFlowRowSlots(
  width: number,
  lineHeight: number,
  rowIndex: number,
  exclusions: readonly QuireBlockFlowExclusion[]
): readonly QuireTextLineSlot[] {
  const line = { x: 0, y: rowIndex * lineHeight, width, height: lineHeight };
  // Subtracting distant page origins can leave a rounding sliver on an
  // adjoining row. Only a positive visual overlap should shorten a line.
  const epsilon = 1e-7;
  const active = exclusions.filter((exclusion) =>
    exclusion.rect.y < line.y + line.height - epsilon
    && exclusion.rect.y + exclusion.rect.height > line.y + epsilon
  );
  const { intervals } = subtractQuireInlineExclusionGeometries(line, active.map(item => item.geometry));
  return intervals.map(({ from, to }) => ({ x: from, width: to - from }));
}
