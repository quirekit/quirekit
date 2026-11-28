import { qkView, type QuireViewNode } from "@quirekit/renderer";
import type { QuireDrawingSelectedObjectViewOptions } from "../types";
import { selectionColor, controlFillColor, handleSize, handleHitSize, handleStrokeWidth, selectionHandleRadius, selectionHandleHitRadius, createSelectedDrawingNodeId, createManipulationEvents, createManipulationPayload, resolveResizeCursor } from "./shared";
import type { QuireDrawingResizeHandle } from "../../types";
/** Stable resize-handle locations in clockwise order. */
export const selectionHandles = [
  { handle: "north-west", inline: 0, block: 0 },
  { handle: "north", inline: 0.5, block: 0 },
  { handle: "north-east", inline: 1, block: 0 },
  { handle: "east", inline: 1, block: 0.5 },
  { handle: "south-east", inline: 1, block: 1 },
  { handle: "south", inline: 0.5, block: 1 },
  { handle: "south-west", inline: 0, block: 1 },
  { handle: "west", inline: 0, block: 0.5 }
] as const satisfies readonly {
  /** Resize handle identity. */
  readonly handle: QuireDrawingResizeHandle;
  /** Normalized inline location. */
  readonly inline: number;
  /** Normalized block location. */
  readonly block: number;
}[];

/**
 * Creates one captured resize handle centered on the accepted frame: a 16px target around an 8px white ring.
 *
 * @param width - Accepted drawing width.
 * @param height - Accepted drawing height.
 * @param descriptor - Handle identity and normalized location.
 * @param options - Stable source identity and resize policy.
 * @returns Positioned interactive handle product.
 */
export function createSelectionHandle(
  width: number,
  height: number,
  descriptor: typeof selectionHandles[number],
  options: QuireDrawingSelectedObjectViewOptions
): QuireViewNode {
  const id = (part: string) => createSelectedDrawingNodeId(options, `resize-${descriptor.handle}-${part}`);
  const inset = selectionHandleHitRadius - selectionHandleRadius;
  return qkView.positioned({
    id: id("position"), width: handleHitSize, height: handleHitSize,
    left: descriptor.inline * width - selectionHandleHitRadius, top: descriptor.block * height - selectionHandleHitRadius,
    child: qkView.overlay({ id: id("target"), width: handleHitSize, height: handleHitSize, children: [
      qkView.surface({
        id: id("hit"), role: "resize-handle", part: `resize-${descriptor.handle}`, width: handleHitSize, height: handleHitSize,
        events: createManipulationEvents(createManipulationPayload(options, "resize", descriptor.handle)),
        interaction: { cursor: resolveResizeCursor(descriptor.handle), captureCursor: "none" }
      }),
      qkView.positioned({ id: id("visual-position"), left: inset, top: inset, child: qkView.surface({
        id: id("visual"), width: handleSize, height: handleSize, interaction: { pointerEvents: "none" },
        style: { fill: controlFillColor, stroke: { color: selectionColor, width: handleStrokeWidth }, borderRadius: handleSize / 2 }
      }) })
    ] })
  });
}
