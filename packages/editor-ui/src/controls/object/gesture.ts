import { resizeDrawingFrame, rotateDrawingFrame, type DrawingFrame, type DrawingResizeHandle } from "@quirekit/drawing-geometry";

export const objectHandles: readonly { readonly value: DrawingResizeHandle; readonly x: number; readonly y: number; readonly angle: number; readonly label: string }[] = [
  { value: "north-west", x: 0, y: 0, angle: 315, label: "左上" }, { value: "north", x: 0.5, y: 0, angle: 0, label: "上侧" },
  { value: "north-east", x: 1, y: 0, angle: 45, label: "右上" }, { value: "east", x: 1, y: 0.5, angle: 90, label: "右侧" },
  { value: "south-east", x: 1, y: 1, angle: 135, label: "右下" }, { value: "south", x: 0.5, y: 1, angle: 180, label: "下侧" },
  { value: "south-west", x: 0, y: 1, angle: 225, label: "左下" }, { value: "west", x: 0, y: 0.5, angle: 270, label: "左侧" }
];

/** @param angle - Direction of the handle from the frame centre, clockwise from up. @param rotation - Current object rotation. @returns Resize cursor turned with the frame. */
export function objectCursor(angle: number, rotation: number): string {
  const step = ((Math.round((angle + rotation) / 45) % 4) + 4) % 4;
  return ["ns-resize", "nesw-resize", "ew-resize", "nwse-resize"][step]!;
}

/**
 * @param gesture - Frame and handle captured at pointer down.
 * @param event - Current pointer in the original viewport.
 * @param maximumWidth - Space available to the document object.
 * @param lockAspectRatio - Default aspect policy, inverted by Shift.
 * @returns Constrained preview without committing to the document.
 */
export function previewDrawingGesture(
  gesture: { frame: DrawingFrame; point: { x: number; y: number }; handle: DrawingResizeHandle | "rotate" },
  event: Pick<PointerEvent, "clientX" | "clientY" | "shiftKey">, maximumWidth: number, lockAspectRatio = true
): DrawingFrame {
 const rotating = gesture.handle === "rotate";
 const point = { x: event.clientX, y: event.clientY }, minimumExtent = { width: 32, height: 24 };
 let frame = rotating ? rotateDrawingFrame(gesture.frame, gesture.point, point)
  : resizeDrawingFrame(gesture.frame, gesture.point, point, gesture.handle as DrawingResizeHandle,
   event.shiftKey ? lockAspectRatio === false : lockAspectRatio !== false, minimumExtent,
   { minimumExtent, maximumExtent: { width: maximumWidth, height: 4000 }, preserveOrigin: true, extentStep: 1 });
 // Shift snaps rotation to 15° steps.
 if (rotating && event.shiftKey) frame = { ...frame, rotation: Math.round(frame.rotation / 15) * 15 % 360 };
 return frame;
}
