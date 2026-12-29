import type { EditorUIObjectFrameProps, EditorUIObjectSelectionProps } from "@quirekit/editor-ui/controls";
import type { DrawingFrame, DrawingResizeHandle } from "@quirekit/drawing-geometry";
import type { PointerEvent } from "react";

/** Handle or separate rotation control. */
export type ObjectHandle = DrawingResizeHandle | "rotate";
/** Ownership of a hit on a resize control. */
export type SelectionProps = EditorUIObjectSelectionProps & {
  onPress: (handle:ObjectHandle, event:PointerEvent<HTMLButtonElement>)=>void;
};
/** Live feedback and separate, atomic commits. */
export type FrameProps = EditorUIObjectFrameProps & {
  onPreview?:(frame:DrawingFrame|null)=>void;
  onResize:(frame:DrawingFrame)=>void;
  onRotate?:(frame:DrawingFrame)=>void;
};
