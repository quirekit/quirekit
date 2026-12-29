import type { QuireDrawingFrame } from "@quirekit/view-engine";
import type { BlockMediaTarget } from "../../media/types";

/** Source identity and measured bounds in viewport coordinates. */
export interface BlockMediaContext {
  /** Use touch-sized overflow tools in narrow scrollports. */
  compact?: boolean;
  /** Exact canonical node. */
  target: BlockMediaTarget;
  /** Bounds of the rendered image, excluding its caption. */
  frame: QuireDrawingFrame;
  /** Flow column's current width. */
  maximumWidth: number;
}

/** Dialog-bound dimensions must be taken from the same selection as the target. */
export interface BlockMediaTask extends BlockMediaContext {
  /** Explicit user intent. */
  task: string;
  /** Unmodified source used by the non-destructive cropper. */
  src: string;
}
