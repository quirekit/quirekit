import { qkView, type QuirePathSegment, type QuireRect, type QuireViewNode } from "@quirekit/renderer";
import type { QuireDrawingSelectedObjectViewOptions } from "../types";
import {
  buttonIconColor, buttonStrokeColor, controlFillColor, createManipulationEvents, createManipulationPayload, createSelectedDrawingNodeId,
  resolveQuireDrawingRotationButtonCenter, rotationButtonSize
} from "./shared";

/** Side of the rotate icon inside the button. */
const iconSize = 12;
/** Bezier handle length of a quarter circle, as a fraction of its radius. */
const quarter = 0.5523;

/**
 * Creates the rotate button: a round button above the frame holding a clockwise arrow, as presentation and
 * word-processing apps show it, so it reads apart from the resize handles.
 *
 * @param width - Accepted drawing width.
 * @param options - Stable source identity and resize policy.
 * @returns The button and its icon, or none when rotation chrome is disabled.
 */
export function createRotationAffordance(width: number, options: QuireDrawingSelectedObjectViewOptions): readonly QuireViewNode[] {
  const center = options.showRotationHandle === true ? resolveQuireDrawingRotationButtonCenter(width) : undefined;
  if (center === undefined) return [];
  const size = rotationButtonSize;
  return [qkView.positioned({
    id: createSelectedDrawingNodeId(options, "rotation-button-position"), left: center.x - size / 2, top: center.y - size / 2, width: size, height: size,
    child: qkView.overlay({ id: createSelectedDrawingNodeId(options, "rotation-button-target"), width: size, height: size, children: [
      qkView.surface({
        id: createSelectedDrawingNodeId(options, "rotation-button"), role: "rotate-handle", part: "rotate", width: size, height: size,
        events: createManipulationEvents(createManipulationPayload(options, "rotate")),
        interaction: { cursor: "grab", captureCursor: "none" },
        style: { fill: controlFillColor, stroke: { color: buttonStrokeColor, width: 1 }, borderRadius: size / 2 }
      }),
      qkView.customPaint({
        id: createSelectedDrawingNodeId(options, "rotation-icon"), width: size, height: size, interaction: { pointerEvents: "none" },
        paint: (rect, id) => [{ id, kind: "path", rect, segments: rotateIconSegments(rect), strokeStyle: buttonIconColor, lineWidth: 1.25, lineCap: "round", lineJoin: "round" }]
      })
    ] })
  })];
}

/**
 * Draws a clockwise arrow on a 24-unit grid: three quarters of a circle of radius 9 about (12, 12) ending in a
 * short sweep up to the arrow head at the top right, then the head itself.
 *
 * @param rect - Button box in canvas coordinates; the icon is centred in it.
 * @returns Stroke-only path segments.
 */
function rotateIconSegments(rect: QuireRect): readonly QuirePathSegment[] {
  const scale = iconSize / 24, left = rect.x + (rect.width - iconSize) / 2, top = rect.y + (rect.height - iconSize) / 2;
  const p = (x: number, y: number) => ({ x: left + x * scale, y: top + y * scale });
  const k = 9 * quarter;
  return [
    { kind: "move-to", point: p(21, 12) },
    { kind: "bezier-curve-to", control1: p(21, 12 + k), control2: p(12 + k, 21), point: p(12, 21) },
    { kind: "bezier-curve-to", control1: p(12 - k, 21), control2: p(3, 12 + k), point: p(3, 12) },
    { kind: "bezier-curve-to", control1: p(3, 12 - k), control2: p(12 - k, 3), point: p(12, 3) },
    { kind: "bezier-curve-to", control1: p(14.52, 3), control2: p(16.93, 4), point: p(18.74, 5.74) },
    { kind: "line-to", point: p(21, 8) },
    { kind: "move-to", point: p(21, 3) }, { kind: "line-to", point: p(21, 8) }, { kind: "line-to", point: p(16, 8) }
  ];
}
