import type { DrawingFrame, DrawingResizeHandle } from "@quirekit/drawing-geometry";
/** Explicit DOM adapter input for the common drawing resize controller. */
export interface EditorUIObjectFrameProps {
  /** Language of the built-in labels. Defaults to Chinese. */ readonly locale?: string | undefined;
 /** Optional document overlay host for continuous-flow products. */ readonly portalTarget?: HTMLElement | undefined;
 /** Current client-space frame before rotation. */ readonly frame: DrawingFrame;
 /** Immutable semantic target; changing it cancels a drag. */ readonly identity: unknown;
 /** Available inline content width in CSS pixels. */ readonly maximumWidth: number;
 /** Whether source geometry is aspect locked; Shift inverts it during a drag. Defaults to true. */ readonly lockAspectRatio?: boolean;
 /** Gesture clipping and lifecycle owner. */ readonly viewport: HTMLElement;
 /** Shows a rotation handle above the frame; a release emits `rotate`. Defaults to false. */ readonly rotatable?: boolean;
 /** Object name used in control labels, such as 图片 or 形状. Defaults to 图片. */ readonly objectLabel?: string;
}
/** One fixed control around the common selection frame. */
export interface EditorUIObjectHandle {
 /** Canonical drawing controller handle. */ readonly value: DrawingResizeHandle;
 /** Horizontal ratio. */ readonly x: number;
 /** Vertical ratio. */ readonly y: number;
 /** Native cursor for the unrotated control. */ readonly cursor: string;
 /** Accessible Chinese description. */ readonly label: string;
}

/** Presentation of the shared object selection: frame, resize handles and rotate button over its parent box. */
export interface EditorUIObjectSelectionProps {
  /** Language of the built-in labels. Defaults to Chinese. */ readonly locale?: string | undefined;
 /** Shows the eight resize handles. Defaults to true. */ readonly resizable?: boolean;
 /** Shows the rotate button above the frame. Defaults to false. */ readonly rotatable?: boolean;
 /** Clockwise rotation of the parent box in degrees, which turns the resize cursors with it. Defaults to 0. */ readonly rotation?: number;
 /** Draws the frame dashed, for an object selected inside a group. */ readonly dashed?: boolean;
 /** Object name used in control labels, such as 图片 or 形状. Defaults to 对象. */ readonly objectLabel?: string;
}
