/** Point in the document space of a drawing gesture. */
export interface DrawingFramePoint {
  /** Horizontal coordinate. */ readonly x: number;
  /** Vertical coordinate. */ readonly y: number;
}

/** Axis-aligned extent and position before rotation. */
export interface DrawingFrameRect extends DrawingFramePoint {
  /** Horizontal extent. */ readonly width: number;
  /** Vertical extent. */ readonly height: number;
}

/** Accepted or preview drawing geometry in document coordinates. */
export interface DrawingFrame {
  /** Axis-aligned extent before the drawing rotation is applied. */ readonly rect: DrawingFrameRect;
  /** Clockwise rotation in degrees normalized to `[0, 360)`. */ readonly rotation: number;
}

/** Stable resize handles arranged around one selected drawing frame. */
export type DrawingResizeHandle = "north-west" | "north" | "north-east" | "east" | "south-east" | "south" | "south-west" | "west";
